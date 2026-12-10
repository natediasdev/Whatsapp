"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { LeadStage } from "@/lib/types/database";

const updateStageSchema = z.object({
  leadId: z.string().uuid("Lead inválido"),
  stage: z.enum([
    "novo_lead",
    "qualificado",
    "proposta",
    "fechado",
    "perdido",
  ]),
});

export type UpdateLeadStageInput = z.infer<typeof updateStageSchema>;

/**
 * Move um lead entre as colunas do Kanban, registrando a mudança em
 * `audit_events` (mesmo evento usado pela tool `update_lead_stage` da IA).
 */
export async function updateLeadStageAction(input: UpdateLeadStageInput) {
  const parsed = updateStageSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Sessão expirada. Entre novamente." };
  }

  const { leadId, stage } = parsed.data;

  // O RLS garante que o lead pertence à empresa do usuário.
  const { data: lead } = await supabase
    .from("leads")
    .select("id, company_id, stage, estimated_value")
    .eq("id", leadId)
    .maybeSingle();

  if (!lead) {
    return { ok: false as const, error: "Lead não encontrado." };
  }

  if (lead.stage === stage) {
    return { ok: true as const };
  }

  const previousStage = lead.stage as LeadStage;

  const { error } = await supabase
    .from("leads")
    .update({ stage, updated_at: new Date().toISOString() })
    .eq("id", leadId);

  if (error) {
    console.error("[updateLeadStageAction]", error);
    return {
      ok: false as const,
      error: "Não foi possível mover o lead. Tente novamente.",
    };
  }

  await supabase.from("audit_events").insert({
    company_id: lead.company_id,
    conversation_id: null,
    actor_type: "human",
    actor_user_id: user.id,
    event_type: "stage_changed",
    reason: `Estágio alterado no CRM: ${previousStage} → ${stage}`,
    metadata: {
      previous_stage: previousStage,
      new_stage: stage,
      estimated_value: lead.estimated_value,
      source: "crm_kanban",
    },
  });

  revalidatePath("/dashboard/crm");
  revalidatePath("/dashboard");

  return { ok: true as const };
}
