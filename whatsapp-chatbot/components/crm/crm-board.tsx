"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  GripVertical,
  Loader2,
  MessageSquare,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { RelativeTime } from "@/components/ui/client-time";
import { cn } from "@/lib/utils";
import { updateLeadStageAction } from "@/app/dashboard/crm/actions";
import {
  LEAD_STAGE_LABELS,
  type LeadStage,
  type LeadWithContact,
} from "@/lib/types/database";

const REFRESH_MS = 20000;

const LEAD_QUERY = `
  id,
  company_id,
  contact_id,
  stage,
  estimated_value,
  position,
  created_at,
  updated_at,
  contact:contacts(id, name, phone, tags)
` as const;

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const compactCurrencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

interface StageConfig {
  id: LeadStage;
  hint: string;
  topBorder: string;
  dot: string;
}

const STAGES: StageConfig[] = [
  {
    id: "novo_lead",
    hint: "Entraram em contato",
    topBorder: "border-t-sky-500/60",
    dot: "bg-sky-400",
  },
  {
    id: "qualificado",
    hint: "Com interesse confirmado",
    topBorder: "border-t-violet-500/60",
    dot: "bg-violet-400",
  },
  {
    id: "proposta",
    hint: "Proposta enviada",
    topBorder: "border-t-amber-500/60",
    dot: "bg-amber-400",
  },
  {
    id: "fechado",
    hint: "Negócio ganho",
    topBorder: "border-t-emerald-500/60",
    dot: "bg-emerald-400",
  },
  {
    id: "perdido",
    hint: "Sem avanço",
    topBorder: "border-t-red-500/60",
    dot: "bg-red-400",
  },
];

const OPEN_STAGES = new Set<LeadStage>(["novo_lead", "qualificado", "proposta"]);

interface RawLeadRow {
  id: string;
  company_id: string;
  contact_id: string;
  stage: LeadStage;
  estimated_value: number | string | null;
  position: number;
  created_at: string;
  updated_at: string;
  contact:
    | LeadWithContact["contact"]
    | LeadWithContact["contact"][];
}

function hydrateLead(row: unknown): LeadWithContact {
  const raw = row as RawLeadRow;
  const contact = Array.isArray(raw.contact) ? raw.contact[0] ?? null : raw.contact;

  return {
    id: raw.id,
    company_id: raw.company_id,
    contact_id: raw.contact_id,
    stage: raw.stage,
    estimated_value:
      raw.estimated_value === null ? null : Number(raw.estimated_value),
    position: raw.position,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
    contact,
  };
}

function formatValue(value: number | null, compact = false): string | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return null;
  return compact
    ? compactCurrencyFormatter.format(value)
    : currencyFormatter.format(value);
}

interface CrmBoardProps {
  initialLeads: LeadWithContact[];
}

export function CrmBoard({ initialLeads }: CrmBoardProps) {
  const [leads, setLeads] = useState<LeadWithContact[]>(initialLeads);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  const refreshLeads = useCallback(async () => {
    if (pendingRef.current) return;

    const supabase = createClient();
    const { data, error: queryError } = await supabase
      .from("leads")
      .select(LEAD_QUERY)
      .order("updated_at", { ascending: false })
      .limit(500);

    if (queryError) {
      console.error("Falha ao atualizar o CRM:", queryError);
      return;
    }

    setLeads(((data ?? []) as unknown[]).map(hydrateLead));
  }, []);

  useEffect(() => {
    function refreshNow() {
      if (document.visibilityState !== "visible") return;
      void refreshLeads();
    }

    const interval = window.setInterval(refreshNow, REFRESH_MS);
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", refreshNow);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", refreshNow);
    };
  }, [refreshLeads]);

  async function moveLead(leadId: string, stage: LeadStage) {
    const current = leads.find((lead) => lead.id === leadId);

    if (!current || current.stage === stage || pendingRef.current) return;

    const previousStage = current.stage;
    pendingRef.current = true;
    setPendingId(leadId);
    setError(null);

    // Atualização otimista: o card muda de coluna antes da confirmação.
    setLeads((prev) =>
      prev.map((lead) =>
        lead.id === leadId
          ? { ...lead, stage, updated_at: new Date().toISOString() }
          : lead
      )
    );

    try {
      const result = await updateLeadStageAction({ leadId, stage });

      if (!result.ok) {
        setLeads((prev) =>
          prev.map((lead) =>
            lead.id === leadId ? { ...lead, stage: previousStage } : lead
          )
        );
        setError(result.error);
      }
    } catch (moveError) {
      console.error("[CrmBoard] Falha ao mover lead", moveError);
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === leadId ? { ...lead, stage: previousStage } : lead
        )
      );
      setError("Não foi possível mover o lead. Tente novamente.");
    } finally {
      pendingRef.current = false;
      setPendingId(null);
    }
  }

  function handleDragStart(
    event: React.DragEvent<HTMLElement>,
    leadId: string
  ) {
    event.dataTransfer.setData("text/plain", leadId);
    event.dataTransfer.effectAllowed = "move";
    setDraggingId(leadId);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>, stage: LeadStage) {
    event.preventDefault();
    const leadId =
      event.dataTransfer.getData("text/plain") || draggingId || null;

    setDragOverStage(null);
    setDraggingId(null);

    if (leadId) {
      void moveLead(leadId, stage);
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<LeadStage, LeadWithContact[]>();
    for (const stage of STAGES) {
      map.set(stage.id, []);
    }
    for (const lead of leads) {
      map.get(lead.stage)?.push(lead);
    }
    return map;
  }, [leads]);

  const stats = useMemo(() => {
    let pipeline = 0;
    let won = 0;

    for (const lead of leads) {
      const value = lead.estimated_value ?? 0;
      if (OPEN_STAGES.has(lead.stage)) pipeline += value;
      if (lead.stage === "fechado") won += value;
    }

    return { pipeline, won };
  }, [leads]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="shrink-0 space-y-3 p-4 pb-3 md:p-6 md:pb-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">CRM Kanban</h1>
            <p className="text-xs text-muted-foreground">
              Arraste os cards entre os estágios. A IA também move leads quando
              identifica qualificação, proposta ou fechamento.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card/60 px-2.5 py-1.5 text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {leads.length} leads
            </span>
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card/60 px-2.5 py-1.5 text-muted-foreground">
              <Wallet className="h-3.5 w-3.5 text-amber-400" />
              {compactCurrencyFormatter.format(stats.pipeline)} em aberto
            </span>
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card/60 px-2.5 py-1.5 text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              {compactCurrencyFormatter.format(stats.won)} fechado
            </span>
          </div>
        </div>

        {error && (
          <p className="rounded-md border border-destructive/30 bg-destructive/15 px-3 py-2 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-x-auto px-4 pb-6 md:px-6">
        <div className="flex h-full min-w-max gap-3">
          {STAGES.map((stage) => {
            const stageLeads = grouped.get(stage.id) ?? [];

            return (
              <div
                key={stage.id}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragOverStage(stage.id);
                }}
                onDrop={(event) => handleDrop(event, stage.id)}
                className={cn(
                  "flex h-full w-72 shrink-0 flex-col rounded-xl border border-t-2 border-border bg-card/40 transition-colors",
                  stage.topBorder,
                  dragOverStage === stage.id &&
                    "border-primary/50 bg-accent/30 ring-2 ring-primary/30"
                )}
              >
                <header className="shrink-0 border-b border-border/60 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={cn("h-2 w-2 rounded-full", stage.dot)} />
                      <h2 className="text-xs font-semibold uppercase tracking-wide">
                        {LEAD_STAGE_LABELS[stage.id]}
                      </h2>
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {stageLeads.length}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {stage.hint}
                  </p>
                </header>

                <div className="flex-1 space-y-2 overflow-y-auto p-2">
                  {stageLeads.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border/60 px-3 py-6 text-center text-[11px] text-muted-foreground">
                      Nenhum lead neste estágio
                    </div>
                  ) : (
                    stageLeads.map((lead) => {
                      const displayName =
                        lead.contact?.name ||
                        lead.contact?.phone ||
                        "Contato sem nome";
                      const value = formatValue(lead.estimated_value);
                      const tags = lead.contact?.tags?.slice(0, 2) ?? [];
                      const extraTags = Math.max(
                        0,
                        (lead.contact?.tags?.length ?? 0) - tags.length
                      );

                      return (
                        <article
                          key={lead.id}
                          draggable
                          onDragStart={(event) =>
                            handleDragStart(event, lead.id)
                          }
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverStage(null);
                          }}
                          className={cn(
                            "group space-y-2.5 rounded-lg border border-border bg-background/80 p-3 shadow-sm transition-all md:cursor-grab md:active:cursor-grabbing",
                            draggingId === lead.id && "opacity-50",
                            pendingId === lead.id && "opacity-70"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {displayName}
                              </p>
                              {lead.contact?.phone && (
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {lead.contact.phone}
                                </p>
                              )}
                            </div>
                            {pendingId === lead.id ? (
                              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                            ) : (
                              <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
                            )}
                          </div>

                          {tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-border bg-secondary/70 px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                >
                                  {tag}
                                </span>
                              ))}
                              {extraTags > 0 && (
                                <span className="rounded-full border border-border bg-secondary/70 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                  +{extraTags}
                                </span>
                              )}
                            </div>
                          )}

                          <p
                            className={cn(
                              value
                                ? "text-sm font-semibold"
                                : "text-[11px] text-muted-foreground"
                            )}
                          >
                            {value ?? "Sem valor estimado"}
                          </p>

                          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                            <span className="text-[10px] text-muted-foreground">
                              <RelativeTime date={lead.updated_at} /> no estágio
                            </span>

                            <div className="flex items-center gap-1.5">
                              <select
                                value={lead.stage}
                                onChange={(event) =>
                                  void moveLead(
                                    lead.id,
                                    event.target.value as LeadStage
                                  )
                                }
                                disabled={pendingId === lead.id}
                                aria-label={`Mover ${displayName} para outro estágio`}
                                className="max-w-[8.5rem] rounded-md border border-input bg-background px-1.5 py-1 text-[10px] text-foreground md:hidden"
                              >
                                {STAGES.map((option) => (
                                  <option key={option.id} value={option.id}>
                                    {LEAD_STAGE_LABELS[option.id]}
                                  </option>
                                ))}
                              </select>

                              <Link
                                href={`/dashboard/conversations?contact=${lead.contact_id}`}
                                draggable={false}
                                onClick={(event) => event.stopPropagation()}
                                title="Abrir conversa no Inbox"
                                aria-label={`Abrir conversa de ${displayName} no Inbox`}
                                className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                              >
                                <MessageSquare className="h-3 w-3" />
                                <span className="hidden sm:inline">
                                  Conversa
                                </span>
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
