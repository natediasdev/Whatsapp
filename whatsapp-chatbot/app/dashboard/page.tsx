import Link from "next/link";
import { AlertTriangle, Bot, Clock, Hand, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ConversationAnalyticsSummary } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: summary } = await supabase
    .from("conversation_analytics_summary")
    .select("*")
    .maybeSingle<ConversationAnalyticsSummary>();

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
      title: "Tempo Médio de Resposta",
      value: `${summary?.global_avg_response_seconds ?? 0}s`,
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
            Métricas em tempo real da operação WhatsApp (Fase 1 + 1.5).
          </p>
        </div>
        <Link href="/dashboard/conversations">
          <Button size="sm">Abrir Caixa de Entrada</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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
                <div className={`text-2xl font-bold ${m.accent}`}>
                  {m.value}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
