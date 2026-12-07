export const dynamic = "force-dynamic";

export default function WhatsAppConnectionPlaceholderPage() {
  return (
    <div className="flex-1 p-6">
      <h1 className="text-lg font-semibold">Conexão WhatsApp (Evolution API)</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Webhook ativo em <code>/api/webhooks/evolution</code>. Painel de QR Code
        será expandido nas próximas fases.
      </p>
    </div>
  );
}
