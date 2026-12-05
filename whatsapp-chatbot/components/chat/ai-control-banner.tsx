"use client";

import { useTransition } from "react";
import { AlertTriangle, Bot, CheckCircle2, Hand, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  resolveUrgencyAction,
  toggleAiControlAction,
} from "@/app/dashboard/conversations/actions";

interface AiControlBannerProps {
  conversationId: string;
  agentEnabled: boolean;
  isUrgent: boolean;
  escalationReason: string | null;
  onOptimisticToggle: (nextAgentEnabled: boolean) => void;
  onOptimisticResolveUrgency: () => void;
}

export function AiControlBanner({
  conversationId,
  agentEnabled,
  isUrgent,
  escalationReason,
  onOptimisticToggle,
  onOptimisticResolveUrgency,
}: AiControlBannerProps) {
  const [isPending, startTransition] = useTransition();

  function handleToggle(nextEnabled: boolean) {
    onOptimisticToggle(nextEnabled);
    startTransition(async () => {
      await toggleAiControlAction(conversationId, nextEnabled);
    });
  }

  function handleResolveUrgency() {
    onOptimisticResolveUrgency();
    startTransition(async () => {
      await resolveUrgencyAction(conversationId);
    });
  }

  return (
    <div className="shrink-0 border-b border-border">
      {/* Barra de Controle Principal: IA vs Humano */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors",
          agentEnabled
            ? "bg-emerald-500/10 border-b border-emerald-500/20"
            : "bg-amber-500/15 border-b border-amber-500/30"
        )}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full",
              agentEnabled
                ? "bg-emerald-500/20 text-emerald-400"
                : "bg-amber-500/25 text-amber-300"
            )}
          >
            {agentEnabled ? (
              <Bot className="h-4 w-4" />
            ) : (
              <Hand className="h-4 w-4" />
            )}
          </div>
          <div>
            <p
              className={cn(
                "text-xs font-semibold",
                agentEnabled ? "text-emerald-300" : "text-amber-300"
              )}
            >
              {agentEnabled
                ? "IA ATIVA — Respondendo automaticamente"
                : "CONTROLE HUMANO — IA pausada imediatamente"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {agentEnabled
                ? "Clique para assumir o atendimento a qualquer momento."
                : "A IA não enviará mensagens até você devolver o controle."}
            </p>
          </div>
        </div>

        {agentEnabled ? (
          <Button
            type="button"
            variant="warning"
            size="sm"
            disabled={isPending}
            onClick={() => handleToggle(false)}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Hand className="h-3.5 w-3.5" />
            )}
            Assumir conversa
          </Button>
        ) : (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isPending}
            onClick={() => handleToggle(true)}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Bot className="h-3.5 w-3.5" />
            )}
            Devolver para IA
          </Button>
        )}
      </div>

      {/* Banner de Escalação Crítica (Tool: notify_human) */}
      {isUrgent && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-red-500/15 px-4 py-2 border-b border-red-500/30">
          <div className="flex items-center gap-2 text-xs text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>
              <strong className="font-semibold">URGENTE (notify_human):</strong>{" "}
              {escalationReason || "Intervenção humana solicitada pela IA."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 border-red-500/40 text-red-300 hover:bg-red-500/20"
            disabled={isPending}
            onClick={handleResolveUrgency}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Marcar resolvida
          </Button>
        </div>
      )}
    </div>
  );
}
