import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  Send,
  User,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * Fragmentos do produto em HTML vivo.
 *
 * Cada bloco é uma janela do painel: superfície escura opaca, tipografia
 * herdada de `text-foreground` e nada de captura de tela. Os dados são de uma
 * empresa fictícia (Clínica Aurora) para não expor conversas reais.
 */

const shell =
  "overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-[0_36px_90px_-42px_rgba(20,22,19,0.55)]";

const conversations = [
  {
    initials: "MA",
    name: "Marina Alves",
    preview: "Prefiro falar com alguém.",
    time: "agora",
    tag: "IA",
    active: true,
  },
  {
    initials: "RS",
    name: "Rafael Souza",
    preview: "Quanto custa a avaliação?",
    time: "2 min",
    tag: "Humano",
  },
  {
    initials: "JP",
    name: "Juliana Prado",
    preview: "Obrigada, até quinta!",
    time: "18 min",
    tag: "IA",
  },
  {
    initials: "BL",
    name: "Bruno Lima",
    preview: "Preciso remarcar o retorno.",
    time: "1 h",
    tag: "Urgente",
  },
];

const tagStyles: Record<string, string> = {
  IA: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
  Humano: "border-amber-500/30 bg-amber-500/15 text-amber-200",
  Urgente: "border-red-500/30 bg-red-500/15 text-red-300",
};

function WindowBar({ title, company }: { title: string; company: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2.5">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
          w
        </span>
        <span className="text-[12px] font-semibold tracking-tight">
          workfork
        </span>
      </div>
      <span className="text-[12px] text-muted-foreground">/</span>
      <span className="text-[12px] text-muted-foreground">{title}</span>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <span className="hidden text-[10.5px] text-muted-foreground sm:inline">
          {company}
        </span>
        <span className="hidden rounded-full border border-border px-2 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground sm:inline">
          demonstração
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[9.5px] font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          IA ligada
        </span>
      </div>
    </div>
  );
}

function ConversationList() {
  return (
    <div className="flex h-full flex-col gap-0.5 overflow-hidden p-2">
      <div className="flex items-center justify-between px-1.5 pb-1.5 pt-0.5">
        <span className="text-[10.5px] font-medium text-muted-foreground">
          Conversas
        </span>
        <span className="text-[10px] text-muted-foreground">4</span>
      </div>
      {conversations.map((item) => (
        <div
          key={item.name}
          className={cn(
            "flex items-center gap-2 rounded-lg px-1.5 py-2",
            item.active ? "bg-accent" : "bg-transparent"
          )}
        >
          <Avatar className="h-8 w-8 text-[10px]">{item.initials}</Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="truncate text-[12px] font-medium">
                {item.name}
              </span>
              <span className="shrink-0 text-[9.5px] text-muted-foreground">
                {item.time}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1">
              <span
                className={cn(
                  "shrink-0 rounded-full border px-1.5 py-px text-[8.5px] font-medium leading-tight",
                  tagStyles[item.tag]
                )}
              >
                {item.tag}
              </span>
              <span className="truncate text-[10px] text-muted-foreground">
                {item.preview}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Bubble({
  tone = "in",
  label,
  children,
}: {
  tone?: "in" | "ai" | "human" | "system";
  label?: string;
  children: ReactNode;
}) {
  if (tone === "system") {
    return (
      <p className="flex items-center justify-center gap-1.5 py-1 text-center text-[9.5px] text-muted-foreground">
        <Check className="h-3 w-3 text-emerald-400" />
        {children}
      </p>
    );
  }

  const toneClass =
    tone === "in"
      ? "self-start rounded-lg rounded-bl-sm border border-border bg-secondary text-foreground"
      : tone === "ai"
        ? "self-end rounded-lg rounded-br-sm border border-primary/25 bg-primary/15 text-foreground"
        : "self-end rounded-lg rounded-br-sm border border-amber-500/25 bg-amber-500/10 text-foreground";

  return (
    <div
      className={cn(
        "max-w-[88%] px-2.5 py-2 text-[11.5px] leading-relaxed",
        toneClass
      )}
    >
      {label && (
        <span
          className={cn(
            "mb-1 block text-[8.5px] font-semibold uppercase tracking-wider",
            tone === "ai" ? "text-emerald-300" : "text-amber-300"
          )}
        >
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

function AppointmentCard({ time = "15h30" }: { time?: string }) {
  return (
    <div className="rounded-lg border border-primary/25 bg-primary/10 p-2.5">
      <p className="flex items-center gap-1.5 text-[9.5px] font-medium text-emerald-300">
        <CalendarDays className="h-3 w-3" />
        Compromisso confirmado
      </p>
      <p className="mt-1 text-[11.5px] font-medium">Limpeza de pele</p>
      <p className="text-[10.5px] text-muted-foreground">
        Qui, 12 dez · {time} · 50 min · Dra. Helena
      </p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[9.5px] text-muted-foreground">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Google Calendar
      </p>
    </div>
  );
}

interface ThreadPanelProps {
  className?: string;
  takenOver?: boolean;
  actions?: ReactNode;
  variant?: "hero" | "product";
}

function ThreadPanel({
  className,
  takenOver = false,
  actions,
  variant = "hero",
}: ThreadPanelProps) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col bg-background", className)}>
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Avatar className="h-8 w-8 text-[10px]">MA</Avatar>
        <div className="min-w-0">
          <p className="truncate text-[12px] font-medium leading-tight">
            Marina Alves
          </p>
          <p className="text-[9.5px] text-muted-foreground">+55 21 9••••-4821</p>
        </div>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[9px] text-muted-foreground">
          {takenOver ? (
            <>
              <User className="h-2.5 w-2.5" />
              Você
            </>
          ) : (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              IA ativa
            </>
          )}
        </span>
      </div>

      <div className="flex min-h-[260px] flex-1 flex-col gap-2 px-3 py-3">
        <Bubble>Oi! Vocês têm horário para limpeza de pele esta semana?</Bubble>
        {variant === "hero" ? (
          <Bubble tone="ai" label="IA">
            Temos quinta às 15h30 e sexta às 10h com a Dra. Helena. Quer que eu
            reserve quinta?
          </Bubble>
        ) : (
          <Bubble tone="ai" label="IA">
            Fazemos sim. A avaliação é gratuita e dura 20 minutos. Você prefere
            manhã ou tarde?
          </Bubble>
        )}
        <Bubble>{variant === "hero" ? "Pode ser quinta." : "Manhã. Tenho a pele sensível."}</Bubble>
        {variant === "product" ? (
          <Bubble tone="ai" label="IA">
            Anotei: manhã e pele sensível. Quinta às 9h com a Dra. Helena serve?
          </Bubble>
        ) : null}
        <AppointmentCard time={variant === "product" ? "09h" : "15h30"} />
        {variant === "hero" ? (
          <Bubble>Na verdade, prefiro falar com uma pessoa.</Bubble>
        ) : (
          <Bubble>Perfeito, obrigada!</Bubble>
        )}
        {takenOver && (
          <>
            <Bubble tone="system">Você assumiu a conversa · IA em pausa</Bubble>
            <Bubble tone="human" label="Camila">
              Oi, Marina! Sou a Camila, da Clínica Aurora. Pode me contar o que
              você precisa?
            </Bubble>
          </>
        )}
      </div>

      {!takenOver && (
        <div className="border-t border-amber-500/25 bg-amber-500/10 px-3 py-2">
          <p className="flex items-center gap-1.5 text-[10px] font-medium text-amber-200">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            Cliente pediu atendimento humano
          </p>
          <div className="mt-2">
            {actions ?? (
              <span className="inline-flex h-7 items-center rounded-md bg-primary px-2.5 text-[10px] font-semibold text-primary-foreground">
                Assumir conversa
              </span>
            )}
          </div>
        </div>
      )}

      {takenOver && actions ? (
        <div className="border-t border-border bg-card px-3 py-2">{actions}</div>
      ) : null}

      <div className="flex items-center gap-2 border-t border-border px-3 py-2">
        <span className="flex-1 truncate text-[10px] text-muted-foreground">
          {takenOver
            ? "Escreva como equipe..."
            : "Assuma a conversa para responder"}
        </span>
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary text-muted-foreground">
          <Send className="h-3 w-3" />
        </span>
      </div>
    </div>
  );
}

export function InboxPreview() {
  return (
    <div className={shell}>
      <WindowBar title="Inbox" company="Clínica Aurora" />
      <div className="flex">
        <aside className="hidden w-56 shrink-0 border-r border-border bg-card/40 sm:block lg:w-60">
          <ConversationList />
        </aside>
        <ThreadPanel />
      </div>
    </div>
  );
}

export function AiThreadPreview() {
  return (
    <div className={shell}>
      <WindowBar title="Conversa" company="Clínica Aurora" />
      <ThreadPanel variant="product" />
    </div>
  );
}

export function TakeoverFrame({
  takenOver,
  actions,
}: {
  takenOver: boolean;
  actions?: ReactNode;
}) {
  return (
    <div className={shell}>
      <WindowBar title="Inbox" company="Clínica Aurora" />
      <ThreadPanel takenOver={takenOver} actions={actions} />
    </div>
  );
}

const agendaItems = [
  {
    time: "09:00",
    initials: "JP",
    name: "Juliana Prado",
    service: "Avaliação gratuita",
    origin: "Humano",
  },
  {
    time: "10:30",
    initials: "BL",
    name: "Bruno Lima",
    service: "Retorno · 30 dias",
    origin: "IA",
  },
  {
    time: "15:30",
    initials: "MA",
    name: "Marina Alves",
    service: "Limpeza de pele",
    origin: "IA",
    calendar: true,
  },
];

export function AgendaPreview() {
  return (
    <div className={shell}>
      <WindowBar title="Agenda" company="Clínica Aurora" />
      <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2.5">
        <div>
          <p className="text-[12px] font-medium leading-tight">
            Quinta, 12 de dezembro
          </p>
          <p className="mt-0.5 text-[9.5px] text-muted-foreground">
            3 compromissos
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-medium text-emerald-300">
          <CalendarDays className="h-2.5 w-2.5" />
          Google conectado
        </span>
      </div>
      <div className="divide-y divide-border">
        {agendaItems.map((item) => (
          <div key={item.time} className="flex items-center gap-3 px-3 py-3">
            <span className="w-9 shrink-0 font-mono text-[10.5px] text-muted-foreground">
              {item.time}
            </span>
            <Avatar className="h-7 w-7 text-[9px]">{item.initials}</Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium">{item.name}</p>
              <p className="truncate text-[10px] text-muted-foreground">
                {item.service}
              </p>
            </div>
            {item.calendar && (
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                "shrink-0 rounded-full border px-1.5 py-0.5 text-[8.5px] font-medium",
                tagStyles[item.origin]
              )}
            >
              {item.origin}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 border-t border-border px-3 py-2 text-[9.5px] text-muted-foreground">
        <Clock className="h-3 w-3" />
        Horários no fuso de São Paulo
      </div>
    </div>
  );
}

const kanbanColumns = [
  {
    title: "Novo",
    cards: [
      { name: "Camila Rocha", detail: "Avaliação", tag: "hoje" },
      { name: "Diego Matos", detail: "Limpeza de pele", tag: "indicação" },
    ],
  },
  {
    title: "Qualificado",
    cards: [
      { name: "Marina Alves", detail: "Limpeza de pele", tag: "manhã" },
      { name: "Rafael Souza", detail: "Avaliação", tag: "indicação" },
    ],
  },
  {
    title: "Proposta",
    cards: [{ name: "Juliana Prado", detail: "Pacote 3 sessões", tag: "retorno" }],
  },
  {
    title: "Fechado",
    cards: [{ name: "Bruno Lima", detail: "Retorno · 30 dias", tag: "confirmado" }],
  },
];

export function CrmPreview() {
  return (
    <div className={shell}>
      <WindowBar title="CRM" company="Clínica Aurora" />
      <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-4">
        {kanbanColumns.map((column) => (
          <div
            key={column.title}
            className="rounded-lg border border-border bg-card p-2"
          >
            <div className="mb-2 flex items-center justify-between px-0.5">
              <span className="text-[9.5px] font-medium text-muted-foreground">
                {column.title}
              </span>
              <span className="text-[9px] text-muted-foreground">
                {column.cards.length}
              </span>
            </div>
            <div className="space-y-2">
              {column.cards.map((card) => (
                <div
                  key={card.name}
                  className="rounded-md border border-border bg-background p-2"
                >
                  <p className="truncate text-[11px] font-medium">{card.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {card.detail}
                  </p>
                  <span className="mt-1.5 inline-block rounded-full bg-secondary px-1.5 py-0.5 text-[8.5px] text-muted-foreground">
                    {card.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[9px] text-muted-foreground">
        <span>Atualiza sozinho a cada 20s</span>
        <span>5 estágios</span>
      </div>
    </div>
  );
}

export function CalendarSettingsCard() {
  return (
    <div className="rounded-xl border border-border bg-background p-3.5 text-foreground shadow-[0_24px_60px_-40px_rgba(20,22,19,0.55)]">
      <p className="text-[9.5px] font-medium uppercase tracking-wider text-muted-foreground">
        Google Calendar
      </p>
      <div className="mt-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11.5px] font-medium">Agenda principal</p>
          <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
            primary · eventos e horários livres
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Conectado
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
        <span className="rounded-md border border-border px-1.5 py-0.5 text-[9px] text-muted-foreground">
          Proprietário
        </span>
        <span className="text-[9.5px] leading-relaxed text-muted-foreground">
          Só owner e admin trocam o calendário.
        </span>
      </div>
    </div>
  );
}

export function MemoryCard() {
  return (
    <div className="rounded-xl border border-border bg-background p-3.5 text-foreground shadow-[0_24px_60px_-40px_rgba(20,22,19,0.55)]">
      <p className="flex items-center gap-1.5 text-[9.5px] font-medium uppercase tracking-wider text-muted-foreground">
        <User className="h-3 w-3" />
        Memória do cliente
      </p>
      <ul className="mt-2.5 space-y-2 text-[11px] leading-relaxed">
        <li className="flex gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
          Prefere manhã, nunca depois das 17h.
        </li>
        <li className="flex gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
          Pele sensível: evitar ácidos fortes.
        </li>
        <li className="flex gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
          Retorno sugerido em 30 dias.
        </li>
      </ul>
      <p className="mt-2.5 border-t border-border pt-2.5 text-[9.5px] leading-relaxed text-muted-foreground">
        Gravada pela IA na conversa, visível para a equipe.
      </p>
    </div>
  );
}
