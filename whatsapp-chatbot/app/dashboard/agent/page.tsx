import { createClient } from "@/lib/supabase/server";
import { AiSettingsForm } from "@/components/settings/ai-settings-form";

export const dynamic = "force-dynamic";

export default async function AgentSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("users")
        .select("company_id, companies(name)")
        .eq("id", user.id)
        .single()
    : { data: null };

  const companyData = Array.isArray(profile?.companies)
    ? profile?.companies[0]
    : profile?.companies;

  const { data: settings } = profile?.company_id
    ? await supabase
        .from("ai_settings")
        .select("*")
        .eq("company_id", profile.company_id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Configuração da IA
        </h1>
        <p className="text-xs text-muted-foreground">
          Defina o contexto de negócio, tom de voz e regras de escalação da sua
          colaboradora digital no WhatsApp.
        </p>
      </div>

      <AiSettingsForm
        initialSettings={settings ?? {}}
        companyFallbackName={companyData?.name ?? "Minha Empresa"}
      />
    </div>
  );
}
