"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { generateDraftReply } from "@/lib/gemini/draft";
import type { LeadStage } from "@/lib/types/database";

const DRAFT_ERROR_MESSAGES: Record<string, string> = {
  gemini_not_configured: "A IA não está configurada no servidor.",
  ai_settings_not_configured:
    "Configure a IA da empresa antes de gerar um rascunho.",
  empty_history: "Ainda não há histórico suficiente para gerar um rascunho.",
  empty_response: "A IA não retornou texto. Tente novamente.",
  gemini_generation_failed:
    "A IA não conseguiu gerar agora. Aguarde alguns segundos e tente novamente.",
  context_not_found: "Não foi possível carregar os dados desta conversa.",
  conversation_not_found: "Conversa não encontrada.",
  conversation_load_failed: "Não foi possível carregar a conversa.",
};

/**
 * Gera um rascunho de resposta para o atendente revisar no composer.
 * Nunca envia nem salva nada — é uma ação humana explícita.
 */
export async function generateAiDraftAction(conversationId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Sessão expirada. Entre novamente." };
  }

  // A consulta passa pelo RLS: garante que a conversa é da empresa do usuário.
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation) {
    return { ok: false as const, error: "Conversa não encontrada." };
  }

  const result = await generateDraftReply({ supabase, conversationId });

  if (!result.ok) {
    console.error("[generateAiDraftAction]", result.reason);
    return {
      ok: false as const,
      error:
        DRAFT_ERROR_MESSAGES[result.reason] ??
        "Não foi possível gerar o rascunho agora.",
    };
  }

  return { ok: true as const, text: result.text };
}

export async function toggleAiControlAction(
  conversationId: string,
  enableAi: boolean
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Não autenticado");
  }

  const { data: current } = await supabase
    .from("conversations")
    .select("company_id, handoff_count")
    .eq("id", conversationId)
    .single();

  if (!current) {
    throw new Error("Conversa não encontrada");
  }

  const { error } = await supabase
    .from("conversations")
    .update({
      agent_enabled: enableAi,
      status: enableAi ? "open" : "waiting_human",
      assigned_user_id: enableAi ? null : user.id,
      handoff_count: (current.handoff_count ?? 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId);

  if (error) throw error;

  // Registra mensagem de sistema no chat + evento de auditoria
  await Promise.all([
    supabase.from("messages").insert({
      company_id: current.company_id,
      conversation_id: conversationId,
      sender_type: "system",
      sender_user_id: user.id,
      content: enableAi
        ? "Controle devolvido para a IA."
        : "Atendente humano assumiu a conversa. IA pausada.",
    }),
    supabase.from("audit_events").insert({
      company_id: current.company_id,
      conversation_id: conversationId,
      actor_type: "human",
      actor_user_id: user.id,
      event_type: enableAi ? "handoff_to_ai" : "handoff_to_human",
      reason: enableAi ? "Retorno manual para IA" : "Assumida pelo operador",
    }),
  ]);

  revalidatePath("/dashboard/conversations");
}

export async function resolveUrgencyAction(conversationId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Não autenticado");

  const { data: current } = await supabase
    .from("conversations")
    .select("company_id")
    .eq("id", conversationId)
    .single();

  if (!current) throw new Error("Conversa não encontrada");

  const { error } = await supabase
    .from("conversations")
    .update({
      is_urgent: false,
      escalation_reason: null,
      escalated_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId);

  if (error) throw error;

  await supabase.from("audit_events").insert({
    company_id: current.company_id,
    conversation_id: conversationId,
    actor_type: "human",
    actor_user_id: user.id,
    event_type: "urgency_resolved",
    reason: "Urgência marcada como resolvida pelo atendente",
  });

  revalidatePath("/dashboard/conversations");
}

export async function updateContactProfileAction(params: {
  contactId: string;
  name?: string;
  notes?: string;
  tags?: string[];
  stage?: LeadStage;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Não autenticado");

  const { contactId, name, notes, tags, stage } = params;

  const contactUpdates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (name !== undefined) contactUpdates.name = name;
  if (notes !== undefined) contactUpdates.notes = notes;
  if (tags !== undefined) contactUpdates.tags = tags;

  const { error: contactError } = await supabase
    .from("contacts")
    .update(contactUpdates)
    .eq("id", contactId);

  if (contactError) throw contactError;

  if (stage) {
    const { error: leadError } = await supabase
      .from("leads")
      .update({ stage, updated_at: new Date().toISOString() })
      .eq("contact_id", contactId);

    if (leadError) throw leadError;
  }

  revalidatePath("/dashboard/conversations");
}
