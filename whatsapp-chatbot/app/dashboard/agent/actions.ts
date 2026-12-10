"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const aiSettingsSchema = z.object({
  company_display_name: z.string().min(1, "Nome da empresa é obrigatório").max(120),
  company_description: z.string().max(2000).default(""),
  tone_of_voice: z.string().min(1).max(120).default("Acolhedor e profissional"),
  services_catalog: z.string().max(4000).default(""),
  business_hours: z.string().max(500).default(""),
  system_instructions: z.string().max(4000).default(""),
  auto_pause_on_urgent: z.boolean().default(true),
  is_enabled: z.boolean().default(false),
});

export type SaveAiSettingsInput = z.infer<typeof aiSettingsSchema>;

export async function saveAiSettingsAction(input: SaveAiSettingsInput) {
  const parsed = aiSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Não autenticado" };
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    return { ok: false, error: "Empresa não encontrada para o usuário" };
  }

  const { error } = await supabase.from("ai_settings").upsert(
    {
      company_id: profile.company_id,
      ...parsed.data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "company_id" }
  );

  if (error) {
    console.error("[saveAiSettingsAction]", error);
    return { ok: false, error: "Erro ao salvar configurações da IA" };
  }

  revalidatePath("/dashboard/agent");
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

/**
 * Liga/desliga a IA de toda a empresa (kill switch global). Usado pelo toggle
 * rápido da sidebar; a tela de configuração salva o mesmo campo junto do resto.
 */
export async function setCompanyAiEnabledAction(enabled: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Não autenticado" };
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id, companies(name)")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    return { ok: false, error: "Empresa não encontrada para o usuário" };
  }

  const { data: existing } = await supabase
    .from("ai_settings")
    .select("id")
    .eq("company_id", profile.company_id)
    .maybeSingle();

  const companyData = Array.isArray(profile.companies)
    ? profile.companies[0]
    : profile.companies;

  const { error } = existing
    ? await supabase
        .from("ai_settings")
        .update({ is_enabled: enabled, updated_at: new Date().toISOString() })
        .eq("company_id", profile.company_id)
    : await supabase.from("ai_settings").insert({
        company_id: profile.company_id,
        company_display_name: companyData?.name ?? "Minha Empresa",
        is_enabled: enabled,
      });

  if (error) {
    console.error("[setCompanyAiEnabledAction]", error);
    return { ok: false, error: "Erro ao atualizar o controle da IA" };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/agent");
  return { ok: true };
}
