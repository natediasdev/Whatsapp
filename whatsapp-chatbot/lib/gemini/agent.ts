import {
  createPartFromFunctionCall,
  createPartFromFunctionResponse,
  type Content,
  type GenerateContentConfig,
} from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEvolutionTextMessage } from "@/lib/evolution/client";
import {
  buildContents,
  loadConversation,
  loadConversationContext,
} from "@/lib/gemini/context";
import {
  createGeminiClient,
  generateWithRetry,
  getGeminiModel,
} from "@/lib/gemini/generation";
import { buildSystemPrompt } from "@/lib/gemini/prompt";
import { isGoogleCalendarConfigured } from "@/lib/google/calendar";
import {
  executeToolCall,
  GEMINI_TOOL_DECLARATIONS,
} from "@/lib/gemini/tools";

const MAX_TOOL_ROUNDS = 4;
const MAX_REPLY_LENGTH = 4000;

export type AgentRunResult =
  | { status: "replied"; messageId: string | null }
  | { status: "skipped"; reason: string }
  | { status: "discarded"; reason: string }
  | { status: "failed"; reason: string };

interface RunAgentParams {
  conversationId: string;
  /** ID da mensagem de entrada que disparou a execução. */
  triggerMessageId?: string;
}

async function isAgentEnabled(
  supabase: SupabaseClient,
  conversationId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("conversations")
    .select("agent_enabled")
    .eq("id", conversationId)
    .maybeSingle();

  return Boolean(data?.agent_enabled);
}

/**
 * Kill switch global da empresa (`ai_settings.is_enabled`). Sem ele, nenhuma
 * resposta automática é enviada, mesmo com a conversa em `agent_enabled`.
 */
async function isCompanyAgentEnabled(
  supabase: SupabaseClient,
  companyId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("ai_settings")
    .select("is_enabled")
    .eq("company_id", companyId)
    .maybeSingle();

  return data?.is_enabled === true;
}

async function isLatestContactMessage(
  supabase: SupabaseClient,
  conversationId: string,
  triggerMessageId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("sender_type", "contact")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.id === triggerMessageId;
}

/**
 * Orquestrador da Colaboradora Digital.
 *
 * Executa o Gemini com o contexto completo da empresa e do cliente, respeita o
 * kill-switch `agent_enabled` antes de gerar e antes de enviar, persiste a
 * resposta em `messages` e envia pelo WhatsApp via Evolution API.
 */
export async function runGeminiAgent({
  conversationId,
  triggerMessageId,
}: RunAgentParams): Promise<AgentRunResult> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error("[Gemini Agent] GEMINI_API_KEY não configurada.");
    return { status: "skipped", reason: "gemini_not_configured" };
  }

  const supabase = createAdminClient();

  const loaded = await loadConversation(supabase, conversationId);

  if (!loaded.ok) {
    if (loaded.reason === "conversation_load_failed") {
      return { status: "failed", reason: loaded.reason };
    }
    return { status: "skipped", reason: loaded.reason };
  }

  const conversation = loaded.conversation;

  if (!conversation.agent_enabled) {
    return { status: "skipped", reason: "agent_disabled" };
  }

  if (conversation.status === "closed") {
    return { status: "skipped", reason: "conversation_closed" };
  }

  const contextLoaded = await loadConversationContext(supabase, conversation);

  if (!contextLoaded.ok) {
    return { status: "skipped", reason: contextLoaded.reason };
  }

  const { contact, company, settings, lead, history } = contextLoaded.context;

  if (!settings) {
    return { status: "skipped", reason: "ai_settings_not_configured" };
  }

  if (!settings.is_enabled) {
    return { status: "skipped", reason: "company_agent_disabled" };
  }

  const contents = buildContents(history);

  if (contents.length === 0) {
    return { status: "skipped", reason: "empty_history" };
  }

  const systemInstruction = buildSystemPrompt({
    companyName: company.name,
    settings,
    contact: {
      name: contact.name,
      phone: contact.phone,
      tags: contact.tags ?? [],
      notes: contact.notes ?? "",
      long_term_memory: contact.long_term_memory ?? "",
    },
    lead,
    calendarConnected:
      Boolean(company.google_refresh_token && company.google_calendar_id) &&
      isGoogleCalendarConfigured(),
  });

  const config: GenerateContentConfig = {
    systemInstruction,
    temperature: 0.4,
    maxOutputTokens: 1024,
    tools: [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }],
  };

  const ai = createGeminiClient(apiKey);
  const model = getGeminiModel();

  let response;
  try {
    response = await generateWithRetry(ai, {
      model,
      contents,
      config,
    });
  } catch (error) {
    console.error("[Gemini Agent] Falha na geração", error);
    return { status: "failed", reason: "gemini_generation_failed" };
  }

  let finalText = "";
  let selfPaused = false;
  let toolRounds = 0;

  while (true) {
    const calls = response.functionCalls ?? [];

    if (calls.length === 0) {
      finalText = (response.text ?? "").trim();
      break;
    }

    if (toolRounds >= MAX_TOOL_ROUNDS) {
      console.warn("[Gemini Agent] Limite de rounds de tools atingido.");
      break;
    }

    toolRounds += 1;

    // Um humano pode ter assumido enquanto o modelo decidia chamar tools.
    if (!selfPaused && !(await isAgentEnabled(supabase, conversationId))) {
      return { status: "discarded", reason: "human_takeover" };
    }

    if (
      !selfPaused &&
      !(await isCompanyAgentEnabled(supabase, conversation.company_id))
    ) {
      return { status: "discarded", reason: "company_agent_disabled" };
    }

    const modelContent: Content = response.candidates?.[0]?.content ?? {
      role: "model",
      parts: calls.map((call) =>
        createPartFromFunctionCall(call.name ?? "", call.args ?? {})
      ),
    };

    contents.push(modelContent);

    const responseParts = [];

    for (const call of calls) {
      const outcome = await executeToolCall(
        {
          supabase,
          companyId: conversation.company_id,
          conversationId: conversation.id,
          contactId: conversation.contact_id,
          autoPauseOnUrgent: settings.auto_pause_on_urgent ?? true,
        },
        call
      );

      if (outcome.pausedAgent) {
        selfPaused = true;
      }

      responseParts.push(
        createPartFromFunctionResponse(
          call.id ?? "",
          call.name ?? "",
          outcome.result
        )
      );
    }

    contents.push({ role: "user", parts: responseParts });

    try {
      response = await generateWithRetry(ai, {
        model,
        contents,
        config,
      });
    } catch (error) {
      console.error("[Gemini Agent] Falha após function calling", error);
      return { status: "failed", reason: "gemini_generation_failed" };
    }
  }

  const text = finalText.slice(0, MAX_REPLY_LENGTH).trim();

  if (!text) {
    return { status: "skipped", reason: "empty_response" };
  }

  // Trava dupla: humano assumiu durante a geração (e não foi a própria IA que
  // pausou por notify_human/handoff_to_human) → descarta a resposta.
  if (!selfPaused && !(await isAgentEnabled(supabase, conversationId))) {
    return { status: "discarded", reason: "human_takeover" };
  }

  if (
    !selfPaused &&
    !(await isCompanyAgentEnabled(supabase, conversation.company_id))
  ) {
    return { status: "discarded", reason: "company_agent_disabled" };
  }

  if (
    triggerMessageId &&
    !(await isLatestContactMessage(
      supabase,
      conversationId,
      triggerMessageId
    ))
  ) {
    return { status: "discarded", reason: "newer_message_received" };
  }

  if (!company.evolution_instance_name) {
    console.error("[Gemini Agent] Empresa sem instância Evolution configurada.");
    return { status: "failed", reason: "evolution_instance_missing" };
  }

  let externalMessageId: string | null = null;

  try {
    const sent = await sendEvolutionTextMessage({
      instanceName: company.evolution_instance_name,
      apiKey: company.evolution_instance_token,
      phone: contact.phone,
      text,
    });
    externalMessageId = sent.externalMessageId;
  } catch (error) {
    console.error("[Gemini Agent] Falha ao enviar via Evolution", error);
    return { status: "failed", reason: "evolution_send_failed" };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("messages")
    .insert({
      company_id: conversation.company_id,
      conversation_id: conversation.id,
      sender_type: "ai",
      content: text,
      external_message_id: externalMessageId,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error(
      "[Gemini Agent] Resposta enviada, mas falhou ao persistir",
      insertError
    );
    return { status: "replied", messageId: null };
  }

  return { status: "replied", messageId: inserted?.id ?? null };
}
