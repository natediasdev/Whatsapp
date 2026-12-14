"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Smartphone,
  Unplug,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EvolutionConnectionState } from "@/lib/evolution/client";
import {
  disconnectWhatsAppAction,
  generateWhatsAppQrAction,
  refreshWhatsAppStatusAction,
} from "@/app/dashboard/whatsapp/actions";

const STATUS_LABELS: Record<EvolutionConnectionState, string> = {
  open: "Conectado",
  connecting: "Aguardando leitura",
  close: "Desconectado",
  unknown: "Indefinido",
};

const POLL_MS = 6000;

interface WhatsAppConnectionPanelProps {
  instanceName: string | null;
  whatsappConnected: boolean;
}

function normalizeQrSrc(base64: string): string {
  return base64.startsWith("data:") ? base64 : `data:image/png;base64,${base64}`;
}

export function WhatsAppConnectionPanel({
  instanceName,
  whatsappConnected,
}: WhatsAppConnectionPanelProps) {
  const router = useRouter();
  const [state, setState] = useState<EvolutionConnectionState>("unknown");
  const [qrBase64, setQrBase64] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const applyState = useCallback(
    (next: EvolutionConnectionState) => {
      setState(next);

      if (next === "open") {
        setQrBase64(null);
        setPairingCode(null);
        router.refresh();
      }
    },
    [router]
  );

  const refreshStatus = useCallback(async () => {
    const result = await refreshWhatsAppStatusAction();

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError(null);
    setLastChecked(new Date().toLocaleTimeString("pt-BR"));
    applyState(result.state);
  }, [applyState]);

  useEffect(() => {
    if (!instanceName) return;

    // Deferido para não disparar setState de forma síncrona no efeito.
    const timeout = window.setTimeout(() => {
      void refreshStatus();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [instanceName, refreshStatus]);

  useEffect(() => {
    if (!qrBase64) return;

    const interval = window.setInterval(() => {
      void refreshStatus();
    }, POLL_MS);

    return () => window.clearInterval(interval);
  }, [qrBase64, refreshStatus]);

  async function handleRefresh() {
    if (pending) return;
    setPending(true);

    try {
      await refreshStatus();
    } finally {
      setPending(false);
    }
  }

  async function handleGenerateQr() {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const result = await generateWhatsAppQrAction();

      if (!result.ok) {
        setError(result.error);
        return;
      }

      applyState(result.state);

      if (result.qrBase64) {
        setQrBase64(result.qrBase64);
        setPairingCode(result.pairingCode);
        setLastChecked(new Date().toLocaleTimeString("pt-BR"));
      }
    } catch (generateError) {
      console.error("[WhatsAppConnectionPanel]", generateError);
      setError("Não foi possível gerar o QR Code agora.");
    } finally {
      setPending(false);
    }
  }

  async function handleDisconnect() {
    if (pending) return;
    if (!window.confirm("Desconectar o WhatsApp desta instância?")) return;

    setPending(true);
    setError(null);

    try {
      const result = await disconnectWhatsAppAction();

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setQrBase64(null);
      setPairingCode(null);
      setState("close");
      router.refresh();
    } catch (disconnectError) {
      console.error("[WhatsAppConnectionPanel]", disconnectError);
      setError("Não foi possível desconectar o WhatsApp agora.");
    } finally {
      setPending(false);
    }
  }

  const connected = state === "open" || (state === "unknown" && whatsappConnected);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card/40">
      <header className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
          <Smartphone className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Instância da Evolution API</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {instanceName ?? "Nenhuma instância configurada"}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
            connected
              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
              : state === "connecting"
                ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                : "border-border bg-secondary text-muted-foreground"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              connected
                ? "bg-emerald-400"
                : state === "connecting"
                  ? "bg-amber-400"
                  : "bg-zinc-500"
            )}
          />
          {STATUS_LABELS[state]}
        </span>
      </header>

      <div className="space-y-4 p-4">
        <p className="text-xs text-muted-foreground">
          Gere o QR Code e leia no WhatsApp em{" "}
          <span className="text-foreground">
            Aparelhos conectados → Conectar aparelho
          </span>
          . A conexão é confirmada automaticamente assim que o celular parear.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/15 px-3 py-2 text-xs text-red-400"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {qrBase64 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-background/60 p-4">
            <div className="rounded-lg bg-white p-3">
              <Image
                src={normalizeQrSrc(qrBase64)}
                alt="QR Code para conectar o WhatsApp"
                width={240}
                height={240}
                unoptimized
                className="h-60 w-60"
              />
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Aguardando leitura do QR Code…
            </p>

            {pairingCode && (
              <p className="text-xs text-muted-foreground">
                Código de pareamento:{" "}
                <span className="font-mono text-foreground">{pairingCode}</span>
              </p>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateQr}
            disabled={pending || !instanceName || connected}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Smartphone className="h-4 w-4" />
            )}
            {qrBase64 ? "Gerar novo QR Code" : "Gerar QR Code"}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={pending || !instanceName}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} />
            Verificar conexão
          </button>

          {connected && (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={pending}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-destructive/40 px-3 text-xs font-medium text-red-400 transition-colors hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-50"
            >
              <Unplug className="h-4 w-4" />
              Desconectar
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
          <span>
            {lastChecked
              ? `Última verificação às ${lastChecked}`
              : "Ainda não verificado nesta sessão"}
          </span>
          {connected && (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Webhook ativo
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
