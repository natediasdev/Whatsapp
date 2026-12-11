import { AlertTriangle, Webhook } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { WhatsAppConnectionPanel } from "@/components/whatsapp/whatsapp-connection-panel";

export const dynamic = "force-dynamic";

export default async function WhatsAppPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("users")
        .select("company_id")
        .eq("id", user.id)
        .single()
    : { data: null };

  const { data: company } = profile?.company_id
    ? await supabase
        .from("companies")
        .select(
          "id, name, evolution_instance_name, whatsapp_connected"
        )
        .eq("id", profile.company_id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Conexão WhatsApp
        </h1>
        <p className="text-xs text-muted-foreground">
          Leia o QR Code com o celular para conectar o número da empresa à
          Evolution API. O webhook já recebe as mensagens neste ambiente.
        </p>
      </div>

      {!company?.evolution_instance_name && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Nenhuma instância está configurada em{" "}
            <code>companies.evolution_instance_name</code>. Cadastre-a no banco
            antes de gerar o QR Code.
          </span>
        </div>
      )}

      <WhatsAppConnectionPanel
        instanceName={company?.evolution_instance_name ?? null}
        whatsappConnected={Boolean(company?.whatsapp_connected)}
      />

      <section className="rounded-xl border border-border bg-card/40 p-4">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-medium">Webhook da Evolution API</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure na instância o evento <code>MESSAGES_UPSERT</code> apontando
          para:
        </p>
        <code className="mt-2 block overflow-x-auto rounded-md border border-border bg-background/60 px-3 py-2 text-[11px] text-foreground">
          /api/webhooks/evolution
        </code>
        <p className="mt-2 text-[11px] text-muted-foreground">
          O segredo do header <code>x-webhook-secret</code> deve ser o mesmo de{" "}
          <code>EVOLUTION_WEBHOOK_SECRET</code>.
        </p>
      </section>
    </div>
  );
}
