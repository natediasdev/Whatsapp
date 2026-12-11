import { CalendarDays, Clock, User } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/utils";
import type { AppointmentWithContact } from "@/lib/types/database";

const TIME_ZONE = "America/Sao_Paulo";

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dayLabelFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "2-digit",
  month: "long",
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

function formatDayLabel(date: Date): string {
  const label = dayLabelFormatter.format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

interface AgendaListProps {
  appointments: AppointmentWithContact[];
}

export function AgendaList({ appointments }: AgendaListProps) {
  if (appointments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/30 px-6 py-14 text-center">
        <CalendarDays className="h-8 w-8 text-muted-foreground/40" />
        <p className="text-sm font-medium">Nenhum compromisso futuro</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          Quando a IA ou a equipe agendar um atendimento, ele aparece aqui e é
          criado automaticamente no Google Calendar.
        </p>
      </div>
    );
  }

  const groups = new Map<string, AppointmentWithContact[]>();

  for (const appointment of appointments) {
    const key = dayKeyFormatter.format(new Date(appointment.start_time));
    const current = groups.get(key);
    if (current) {
      current.push(appointment);
    } else {
      groups.set(key, [appointment]);
    }
  }

  return (
    <div className="space-y-4">
      {Array.from(groups.entries()).map(([key, items]) => (
        <section
          key={key}
          className="overflow-hidden rounded-xl border border-border bg-card/40"
        >
          <header className="flex items-center gap-2 border-b border-border/60 px-4 py-2.5">
            <CalendarDays className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wide">
              {formatDayLabel(new Date(items[0].start_time))}
            </h2>
            <span className="ml-auto text-[11px] text-muted-foreground">
              {items.length} {items.length === 1 ? "compromisso" : "compromissos"}
            </span>
          </header>

          <ul className="divide-y divide-border/60">
            {items.map((appointment) => {
              const contactName =
                appointment.contact?.name ||
                appointment.contact?.phone ||
                "Contato";
              const cancelled = appointment.status === "cancelled";

              return (
                <li
                  key={appointment.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Avatar className="h-8 w-8 shrink-0 text-[10px]">
                    {getInitials(contactName)}
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {appointment.title}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {contactName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {timeFormatter.format(new Date(appointment.start_time))}
                        {" – "}
                        {timeFormatter.format(new Date(appointment.end_time))}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {appointment.created_by === "ai" && (
                      <Badge variant="ai">IA</Badge>
                    )}
                    {cancelled ? (
                      <Badge variant="destructive">Cancelado</Badge>
                    ) : appointment.status === "completed" ? (
                      <Badge variant="secondary">Concluído</Badge>
                    ) : (
                      <Badge variant="ai">Confirmado</Badge>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
