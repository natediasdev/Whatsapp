"use client";

import { useEffect, useState, useTransition } from "react";
import { Brain, Check, Loader2, Phone, Plus, Tag, X } from "lucide-react";
import { Avatar, Separator } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getInitials } from "@/lib/utils";
import {
  LEAD_STAGE_LABELS,
  type ConversationWithRelations,
  type LeadStage,
} from "@/lib/types/database";
import { updateContactProfileAction } from "@/app/dashboard/conversations/actions";

interface CustomerProfileSidebarProps {
  conversation: ConversationWithRelations;
  onCloseMobile?: () => void;
}

const stages: LeadStage[] = [
  "novo_lead",
  "qualificado",
  "proposta",
  "fechado",
  "perdido",
];

export function CustomerProfileSidebar({
  conversation,
  onCloseMobile,
}: CustomerProfileSidebarProps) {
  const { contact, lead } = conversation;

  const [name, setName] = useState(contact.name ?? "");
  const [notes, setNotes] = useState(contact.notes ?? "");
  const [tags, setTags] = useState<string[]>(contact.tags ?? []);
  const [newTag, setNewTag] = useState("");
  const [stage, setStage] = useState<LeadStage>(lead?.stage ?? "novo_lead");
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Sincroniza o formulário quando o contato/lead selecionado muda. É uma
  // sincronização intencional com dados vindos do servidor (polling/Realtime).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(contact.name ?? "");
    setNotes(contact.notes ?? "");
    setTags(contact.tags ?? []);
    setStage(lead?.stage ?? "novo_lead");
  }, [contact.id, contact.name, contact.notes, contact.tags, lead?.stage]);

  function handleSaveProfile() {
    startTransition(async () => {
      await updateContactProfileAction({
        contactId: contact.id,
        name,
        notes,
        tags,
        stage,
      });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    });
  }

  function handleAddTag() {
    const clean = newTag.trim();
    if (!clean || tags.includes(clean)) return;
    const next = [...tags, clean];
    setTags(next);
    setNewTag("");
    startTransition(async () => {
      await updateContactProfileAction({
        contactId: contact.id,
        tags: next,
      });
    });
  }

  function handleRemoveTag(tagToRemove: string) {
    const next = tags.filter((t) => t !== tagToRemove);
    setTags(next);
    startTransition(async () => {
      await updateContactProfileAction({
        contactId: contact.id,
        tags: next,
      });
    });
  }

  function handleStageChange(nextStage: LeadStage) {
    setStage(nextStage);
    startTransition(async () => {
      await updateContactProfileAction({
        contactId: contact.id,
        stage: nextStage,
      });
    });
  }

  return (
    <aside className="flex h-full flex-col border-l border-border bg-card/40 overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border p-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Perfil do Cliente
        </span>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar perfil do cliente"
            className="lg:hidden rounded-md p-1 text-muted-foreground hover:bg-accent"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Cabeçalho Contato */}
        <div className="flex items-center gap-3">
          <Avatar className="h-11 w-11 text-sm">
            {getInitials(name || contact.name, "#")}
          </Avatar>
          <div className="min-w-0 flex-1">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do cliente"
              aria-label="Nome do cliente"
              className="h-8 text-sm font-semibold"
            />
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" />
              {contact.phone}
            </p>
          </div>
        </div>

        {/* Estágio do Funil */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Estágio do Funil (CRM)
          </label>
          <select
            value={stage}
            onChange={(e) => handleStageChange(e.target.value as LeadStage)}
            aria-label="Estágio do funil no CRM"
            className="h-9 w-full cursor-pointer rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {stages.map((s) => (
              <option key={s} value={s}>
                {LEAD_STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Tag className="h-3.5 w-3.5" />
            Tags
          </label>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="gap-1 pr-1">
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="rounded-full p-0.5 hover:bg-accent cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-1.5">
            <Input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTag()}
              placeholder="Nova tag..."
              aria-label="Nova tag"
              className="h-8 text-xs"
            />
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="h-8 w-8 shrink-0"
              onClick={handleAddTag}
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Observações */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Observações internas
          </label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anotações da equipe sobre o atendimento..."
            aria-label="Observações internas do cliente"
            className="min-h-[84px] text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="w-full"
            disabled={isPending}
            onClick={handleSaveProfile}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : savedFeedback ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : null}
            {savedFeedback ? "Salvo" : "Salvar perfil"}
          </Button>
        </div>

        <Separator />

        {/* Memória de Longo Prazo da IA */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <Brain className="h-3.5 w-3.5" />
            Memória de Longo Prazo (IA)
          </label>
          <div className="rounded-lg border border-border bg-background/60 p-2.5 text-xs text-muted-foreground whitespace-pre-wrap">
            {contact.long_term_memory ||
              "Nenhum fato consolidado pela IA ainda."}
          </div>
        </div>

        <Separator />

        {/* Fase 1.5: Conversations Analytics (Métricas da Conversa) */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">
            Analytics da Conversa
          </span>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-border bg-background/50 p-2">
              <p className="text-[10px] text-muted-foreground">Mensagens</p>
              <p className="font-semibold">{conversation.message_count}</p>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2">
              <p className="text-[10px] text-muted-foreground">Tempo médio</p>
              <p className="font-semibold">
                {conversation.avg_response_time_seconds}s
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2">
              <p className="text-[10px] text-muted-foreground">Handoffs</p>
              <p className="font-semibold">{conversation.handoff_count}</p>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2">
              <p className="text-[10px] text-muted-foreground">Estado</p>
              <p className="font-semibold truncate">
                {conversation.waiting_state === "awaiting_reply"
                  ? "Aguard. resposta"
                  : conversation.waiting_state === "awaiting_customer"
                    ? "Aguard. cliente"
                    : "Inativo"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
