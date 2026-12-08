import {
  GoogleGenAI,
  createPartFromFunctionCall,
  createPartFromFunctionResponse,
  type Content,
  type GenerateContentConfig,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEvolutionTextMessage } from "@/lib/evolution/client";
import { buildSystemPrompt } from "@/lib/gemini/prompt";
import {
  executeToolCall,
  GEMINI_TOOL_DECLARATIONS,
} from "@/lib/gemini/tools";

const HISTORY_LIMIT = 20;
const MAX_TOOL_ROUNDS = 4;
const MAX_REPLY_LENGTH = 4000;
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_GENERATION_ATTEMPTS = 2;

interface AgentConversation {
  id: string;
  company_id: string;
  contact_id: string;
  agent_enabled: boolean;
  status: string;
}

interface AgentMessage {
  id: string;
  sender_type: "contact" | "ai" | "human" | "system";
  content: string;
  created_at: string;
}

interface AgentCompany {
  id: string;
  name: string;
  evolution_instance_name: string | null;
  evolution_instance_token: string | null;
}

interface AgentContact {
  id: string;
  phone: string;
  name: string | null;
  tags: string[] | null;
  notes: string | null;
  long_term_memory: string | null;
}

interface AgentSettings {
  company_display_name: string;
  company_description: string;
  tone_of_voice: string;
  services_catalog: string;
  business_hours: string;
  system_instructions: string;
  auto_pause_on_urgent: boolean;
  is_enabled: boolean;
}

interface AgentLead {
  id: string;
  stage: "novo_lead" | "qualificado" | "proposta" | "fechado" | "perdido";
}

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
 * Agrupa mensagens consecutivas do mesmo papel para manter o histórico
 * compatível com o formato esperado pelo Gemini.
 */
function buildContents(messages: AgentMessage[]): Content[] {
  const contents: Content[] = [];

  for (const message of messages) {
    if (message.sender_type === "system") continue;

    const text = message.content?.trim();
    if (!text) continue;

    const role = message.sender_type === "contact" ? "user" : "model";
    const last = contents.at(-1);

    if (last?.role === role && last.parts) {
      last.parts.push({ text });
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  return contents;
}

function isRetryableGenerationError(error: unknown): boolean {
  const status = (error as { status?: unknown }).status;
  return (
    typeof status === "number" && [429, 500, 502, 503, 504].includes(status)
  );
}

/**
 * Retry curto para indisponibilidade/limite do Gemini, comum em picos.
 */
async function generateWithRetry(
  ai: GoogleGenAI,
  params: GenerateContentParameters
): Promise<GenerateContentResponse> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      lastError = error;

      if (
        attempt === MAX_GENERATION_ATTEMPTS ||
        !isRetryableGenerationError(error)
      ) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }

  throw lastError;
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

  const { data: conversationData, error: conversationError } = await supabase
    .from("conversations")
    .select("id, company_id, contact_id, agent_enabled, status")
    .eq("id", conversationId)
    .maybeSingle();

  if (conversationError) {
    console.error("[Gemini Agent] Falha ao carregar conversa", conversationError);
    return { status: "failed", reason: "conversation_load_failed" };
  }

  const conversation = conversationData as AgentConversation | null;

  if (!conversation) {
    return { status: "skipped", reason: "conversation_not_found" };
  }

  if (!conversation.agent_enabled) {
    return { status: "skipped", reason: "agent_disabled" };
  }

  if (conversation.status === "closed") {
    return { status: "skipped", reason: "conversation_closed" };
  }

  const [
    { data: contactData },
    { data: companyData },
    { data: settingsData },
    { data: leadData },
    { data: historyData },
  ] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, phone, name, tags, notes, long_term_memory")
      .eq("id", conversation.contact_id)
      .maybeSingle(),
    supabase
      .from("companies")
      .select(
        "id, name, evolution_instance_name, evolution_instance_token"
      )
      .eq("id", conversation.company_id)
      .maybeSingle(),
    supabase
      .from("ai_settings")
      .select(
        "company_display_name, company_description, tone_of_voice, services_catalog, business_hours, system_instructions, auto_pause_on_urgent, is_enabled"
      )
      .eq("company_id", conversation.company_id)
      .maybeSingle(),
    supabase
      .from("leads")
      .select("id, stage")
      .eq("company_id", conversation.company_id)
      .eq("contact_id", conversation.contact_id)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, sender_type, content, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);

  const contact = contactData as AgentContact | null;
  const company = companyData as AgentCompany | null;
  const settings = settingsData as AgentSettings | null;
  const lead = leadData as AgentLead | null;

  if (!contact || !company) {
    return { status: "skipped", reason: "context_not_found" };
  }

  if (!settings) {
    return { status: "skipped", reason: "ai_settings_not_configured" };
  }

  if (!settings.is_enabled) {
    return { status: "skipped", reason: "company_agent_disabled" };
  }

  const history = ((historyData ?? []) as AgentMessage[]).slice().reverse();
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
  });

  const config: GenerateContentConfig = {
    systemInstruction,
    temperature: 0.4,
    maxOutputTokens: 1024,
    tools: [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }],
  };

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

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
