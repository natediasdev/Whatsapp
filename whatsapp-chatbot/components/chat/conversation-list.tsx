"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Bot, Hand, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { cn, getInitials } from "@/lib/utils";
import { RelativeTime } from "@/components/ui/client-time";
import type { ConversationWithRelations } from "@/lib/types/database";

export type ConversationFilter =
  | "all"
  | "ai"
  | "human"
  | "urgent"
  | "awaiting_reply";

interface ConversationListProps {
  conversations: ConversationWithRelations[];
  selectedId: string | null;
  onSelect: (conversationId: string) => void;
}

const filters: Array<{ id: ConversationFilter; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "urgent", label: "Urgentes" },
  { id: "awaiting_reply", label: "Aguardando" },
  { id: "ai", label: "IA" },
  { id: "human", label: "Humano" },
];

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ConversationFilter>("all");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (activeFilter === "ai" && !conv.agent_enabled) return false;
      if (activeFilter === "human" && conv.agent_enabled) return false;
      if (activeFilter === "urgent" && !conv.is_urgent) return false;
      if (
        activeFilter === "awaiting_reply" &&
        conv.waiting_state !== "awaiting_reply"
      ) {
        return false;
      }

      if (!term) return true;
      const name = conv.contact?.name?.toLowerCase() ?? "";
      const phone = conv.contact?.phone?.toLowerCase() ?? "";
      const preview = conv.last_message_preview?.toLowerCase() ?? "";
      return (
        name.includes(term) || phone.includes(term) || preview.includes(term)
      );
    });
  }, [conversations, search, activeFilter]);

  return (
    <div className="flex h-full flex-col border-r border-border bg-card/30">
      <div className="space-y-2.5 border-b border-border p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Conversas</h2>
          <span className="text-xs text-muted-foreground">
            {filtered.length}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome ou telefone..."
            className="pl-8 h-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFilter(f.id)}
              aria-pressed={activeFilter === f.id}
              className={cn(
                "rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                activeFilter === f.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-border/60">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            Nenhuma conversa encontrada.
          </div>
        ) : (
          filtered.map((conv) => {
            const isSelected = conv.id === selectedId;
            const displayName =
              conv.contact?.name || conv.contact?.phone || "Sem nome";

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                aria-current={isSelected ? "true" : undefined}
                className={cn(
                  "w-full text-left px-3 py-3 transition-colors flex items-start gap-2.5 cursor-pointer",
                  isSelected
                    ? "bg-accent/80"
                    : "hover:bg-accent/40",
                  conv.is_urgent && "border-l-2 border-l-red-500 bg-red-500/5"
                )}
              >
                <Avatar className="h-9 w-9 mt-0.5">
                  {getInitials(conv.contact?.name, "#")}
                </Avatar>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {displayName}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      <RelativeTime date={conv.last_message_at} />
                    </span>
                  </div>

                  <p className="truncate text-[11px] text-muted-foreground">
                    {conv.contact?.phone}
                  </p>

                  <p className="truncate text-xs text-muted-foreground">
                    {conv.last_message_preview || "Sem mensagens ainda"}
                  </p>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="flex items-center gap-1">
                      {conv.is_urgent && (
                        <Badge variant="urgent">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Urgente
                        </Badge>
                      )}
                      {conv.agent_enabled ? (
                        <Badge variant="ai">
                          <Bot className="h-2.5 w-2.5" />
                          IA
                        </Badge>
                      ) : (
                        <Badge variant="human">
                          <Hand className="h-2.5 w-2.5" />
                          Humano
                        </Badge>
                      )}
                    </div>

                    {conv.unread_count > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
