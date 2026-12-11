import type { GenerateContentConfig } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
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

const DRAFT_MAX_LENGTH = 2000;
const DRAFT_MAX_OUTPUT_TOKENS = 512;

export type DraftResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

interface GenerateDraftParams {
  supabase: SupabaseClient;
  conversationId: string;
}

/**
 * Gera um rascunho de resposta para revisão humana.
 *
 * Não envia nada pelo WhatsApp, não grava em `messages` e não usa tools. Também
 * ignora o kill switch da empresa: é uma ação humana explícita de apoio, não
 * uma resposta automática.
 */
export async function generateDraftReply({
  supabase,
  conversationId,
}: GenerateDraftParams): Promise<DraftResult> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error("[Gemini Draft] GEMINI_API_KEY não configurada.");
    return { ok: false, reason: "gemini_not_configured" };
  }

  const loaded = await loadConversation(supabase, conversationId);

  if (!loaded.ok) {
    return { ok: false, reason: loaded.reason };
  }

  const contextLoaded = await loadConversationContext(
    supabase,
    loaded.conversation
  );

  if (!contextLoaded.ok) {
    return { ok: false, reason: contextLoaded.reason };
  }

  const { contact, company, settings, lead, history } = contextLoaded.context;

  if (!settings) {
    return { ok: false, reason: "ai_settings_not_configured" };
  }

  const contents = buildContents(history);

  if (contents.length === 0) {
    return { ok: false, reason: "empty_history" };
  }

  // O Gemini espera o histórico terminando com uma mensagem do cliente. Se a
  // última mensagem foi da empresa, pedimos explicitamente a próxima resposta.
  const last = contents.at(-1);
  if (!last || last.role !== "user") {
    contents.push({
      role: "user",
      parts: [
        {
          text: "Escreva agora a próxima mensagem para o cliente, em nome da empresa.",
        },
      ],
    });
  }

  const basePrompt = buildSystemPrompt({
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

  const systemInstruction = `${basePrompt}

## Modo rascunho
Você está escrevendo um rascunho que um atendente humano vai revisar antes de enviar. Escreva apenas a mensagem final para o cliente, pronta para envio, sem comentários, sem aspas e sem explicar o que fez. Neste modo você não executa ferramentas: não confirme horários nem diga que agendou; se o cliente pedir agendamento, diga que a equipe vai confirmar a disponibilidade.`;

  const config: GenerateContentConfig = {
    systemInstruction,
    temperature: 0.5,
    maxOutputTokens: DRAFT_MAX_OUTPUT_TOKENS,
  };

  try {
    const ai = createGeminiClient(apiKey);
    const response = await generateWithRetry(ai, {
      model: getGeminiModel(),
      contents,
      config,
    });

    const text = (response.text ?? "").trim().slice(0, DRAFT_MAX_LENGTH);

    if (!text) {
      return { ok: false, reason: "empty_response" };
    }

    return { ok: true, text };
  } catch (error) {
    console.error("[Gemini Draft] Falha na geração", error);
    return { ok: false, reason: "gemini_generation_failed" };
  }
}
