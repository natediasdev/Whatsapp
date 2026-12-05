"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { LeadStage } from "@/lib/types/database";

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
