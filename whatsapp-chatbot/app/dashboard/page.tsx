import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Hand,
  Handshake,
  MessageSquare,
  MessageSquareDashed,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RelativeTime } from "@/components/ui/client-time";
import type { ConversationAnalyticsSummary } from "@/lib/types/database";

export const dynamic = "force-dynamic";

interface AttentionContact {
  name: string | null;
  phone: string;
}

interface AttentionRow {
  id: string;
  is_urgent: boolean;
  waiting_state: string | null;
  escalation_reason: string | null;
  last_message_at: string | null;
  contact: AttentionContact | AttentionContact[] | null;
}

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds}s`;

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${rest}s`;
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const [{ data: summary }, { data: attentionData }] = await Promise.all([
    supabase
      .from("conversation_analytics_summary")
      .select("*")
      .maybeSingle<ConversationAnalyticsSummary>(),
    supabase
      .from("conversations")
      .select(
        "id, is_urgent, waiting_state, escalation_reason, last_message_at, contact:contacts(name, phone)"
      )
      .neq("status", "closed")
      .or("is_urgent.eq.true,waiting_state.eq.awaiting_reply")
      .order("is_urgent", { ascending: false })
      .order("last_message_at", { ascending: false })
      .limit(5),
  ]);

  const attention = ((attentionData ?? []) as AttentionRow[]).map((row) => ({
    ...row,
    contact: Array.isArray(row.contact) ? row.contact[0] ?? null : row.contact,
  }));

  const metrics = [
    {
      title: "Total de Conversas",
      value: summary?.total_conversations ?? 0,
      icon: MessageSquare,
      accent: "text-foreground",
    },
    {
      title: "Atendimentos por IA",
      value: summary?.ai_conversations ?? 0,
      icon: Bot,
      accent: "text-emerald-400",
    },
    {
      title: "Atendimentos Humanos",
      value: summary?.human_conversations ?? 0,
      icon: Hand,
      accent: "text-amber-400",
    },
    {
      title: "Conversas Urgentes",
      value: summary?.urgent_conversations ?? 0,
      icon: AlertTriangle,
      accent: "text-red-400",
    },
    {
      title: "Aguardando Resposta",
      value: summary?.awaiting_reply_count ?? 0,
      icon: MessageSquareDashed,
      accent: "text-sky-400",
    },
    {
      title: "Aguardando Cliente",
      value: summary?.awaiting_customer_count ?? 0,
      icon: UserCheck,
      accent: "text-violet-400",
    },
    {
      title: "Handoffs IA ↔ Humano",
      value: summary?.total_handoffs ?? 0,
      icon: Handshake,
      accent: "text-cyan-400",
    },
    {
      title: "Tempo Médio de Resposta",
      value: formatDuration(summary?.global_avg_response_seconds ?? 0),
      icon: Clock,
      accent: "text-sky-400",
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Visão Operacional
          </h1>
          <p className="text-xs text-muted-foreground">
            Métricas em tempo real da operação no WhatsApp.
          </p>
        </div>
        <Link
          href="/dashboard/conversations"
          className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Abrir Caixa de Entrada
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {m.title}
                </CardTitle>
                <Icon className={`h-4 w-4 ${m.accent}`} />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${m.accent}`}>{m.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Fila de atenção</CardTitle>
            <p className="text-xs text-muted-foreground">
              Conversas urgentes ou aguardando resposta da equipe.
            </p>
          </div>
          <Link
            href="/dashboard/conversations"
            className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-transparent px-3 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Ver inbox
          </Link>
        </CardHeader>
        <CardContent>
          {attention.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border bg-background/40 px-4 py-5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-sm font-medium">
                  Nenhuma conversa aguardando atenção
                </p>
                <p className="text-xs text-muted-foreground">
                  A fila está limpa. Novas urgências aparecem aqui em tempo real.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {attention.map((item) => (
                <li key={item.id}>
                  <Link
                    href="/dashboard/conversations"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-foreground"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.contact?.name ||
                          item.contact?.phone ||
                          "Contato sem nome"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.is_urgent
                          ? item.escalation_reason ||
                            "Escalado pela IA para atendimento humano"
                          : "Aguardando resposta da equipe"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.is_urgent && (
                        <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-red-400">
                          Urgente
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        <RelativeTime date={item.last_message_at} />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
