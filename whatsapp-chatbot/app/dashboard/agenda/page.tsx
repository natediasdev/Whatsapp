import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Link2,
  RefreshCw,
  Settings2,
  Unlink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AgendaList } from "@/components/agenda/agenda-list";
import {
  isGoogleCalendarConfigured,
  listGoogleCalendars,
  refreshGoogleAccessToken,
  type GoogleCalendarEntry,
} from "@/lib/google/calendar";
import { canManageCompanyIntegrations } from "@/lib/auth/access";
import type { AppointmentWithContact } from "@/lib/types/database";
import {
  disconnectGoogleCalendarAction,
  selectGoogleCalendarAction,
  testGoogleCalendarConnectionAction,
} from "./actions";

export const dynamic = "force-dynamic";

interface GoogleFeedback {
  text: string;
  tone: "success" | "error";
}

const GOOGLE_FEEDBACK: Record<string, GoogleFeedback> = {
  connected: {
    text: "Google Calendar conectado. A IA já pode consultar a agenda e criar compromissos.",
    tone: "success",
  },
  disconnected: {
    text: "Conexão com o Google Calendar removida. Os eventos já criados permanecem na agenda.",
    tone: "success",
  },
  denied: {
    text: "Você não autorizou o acesso à agenda do Google.",
    tone: "error",
  },
  invalid_state: {
    text: "A sessão de conexão expirou. Tente conectar novamente.",
    tone: "error",
  },
  exchange_failed: {
    text: "O Google recusou a troca do código de autorização. Verifique as credenciais OAuth.",
    tone: "error",
  },
  save_failed: {
    text: "A autorização funcionou, mas não foi possível salvar a conexão.",
    tone: "error",
  },
  company_not_found: {
    text: "Não foi possível identificar a empresa do usuário.",
    tone: "error",
  },
  disconnect_failed: {
    text: "Não foi possível remover a conexão. Tente novamente.",
    tone: "error",
  },
  not_configured: {
    text: "As credenciais do Google (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET) não estão configuradas no servidor.",
    tone: "error",
  },
  forbidden: {
    text: "Somente o dono ou um administrador da empresa pode alterar a conexão com o Google Calendar.",
    tone: "error",
  },
  not_connected: {
    text: "O Google Calendar ainda não está conectado.",
    tone: "error",
  },
  test_ok: {
    text: "Conexão validada: o Google respondeu e o calendário está acessível.",
    tone: "success",
  },
  test_expired: {
    text: "A conexão expirou (token revogado ou app OAuth em modo Testing). Desconecte e conecte novamente.",
    tone: "error",
  },
  test_calendar_failed: {
    text: "O token está válido, mas o calendário configurado não está acessível. Reconecte ou escolha outro calendário.",
    tone: "error",
  },
  calendar_saved: {
    text: "Calendário atualizado. A IA passará a usar essa agenda.",
    tone: "success",
  },
  calendar_invalid: {
    text: "O calendário escolhido não permite criar eventos com a conta conectada.",
    tone: "error",
  },
  calendar_list_failed: {
    text: "Não foi possível listar os calendários agora. Tente novamente.",
    tone: "error",
  },
  calendar_save_failed: {
    text: "Não foi possível salvar o calendário escolhido.",
    tone: "error",
  },
};

interface RawAppointmentRow extends Omit<AppointmentWithContact, "contact"> {
  contact:
    | AppointmentWithContact["contact"]
    | AppointmentWithContact["contact"][];
}

function hydrateAppointment(row: unknown): AppointmentWithContact {
  const raw = row as RawAppointmentRow;
  return {
    ...raw,
    contact: Array.isArray(raw.contact) ? raw.contact[0] ?? null : raw.contact,
  };
}

/**
 * Carrega compromissos a partir de uma hora atrás. Fica fora do componente
 * para manter a leitura do relógio em uma função de servidor explícita.
 */
function loadUpcomingAppointments(supabase: SupabaseClient) {
  const timeMin = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  return supabase
    .from("appointments")
    .select("*, contact:contacts(id, name, phone)")
    .neq("status", "cancelled")
    .gte("start_time", timeMin)
    .order("start_time", { ascending: true })
    .limit(100);
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const feedbackKey =
    typeof params.google === "string" ? params.google : null;
  const feedback = feedbackKey ? GOOGLE_FEEDBACK[feedbackKey] : null;
  const wantsCalendarPicker = params.calendars === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("users")
        .select("company_id, role")
        .eq("id", user.id)
        .single()
    : { data: null };

  const { data: company } = profile?.company_id
    ? await supabase
        .from("companies")
        .select("id, name, google_refresh_token, google_calendar_id")
        .eq("id", profile.company_id)
        .maybeSingle()
    : { data: null };

  const configured = isGoogleCalendarConfigured();
  const connected = Boolean(
    company?.google_refresh_token && company?.google_calendar_id
  );
  const canManage = canManageCompanyIntegrations(profile?.role);
  const showCalendarPicker = wantsCalendarPicker && connected && canManage;

  const connectionIssue =
    feedbackKey === "test_expired"
      ? "expired"
      : feedbackKey === "test_calendar_failed"
        ? "calendar_error"
        : null;

  let calendars: GoogleCalendarEntry[] = [];
  let calendarListFailed = false;

  if (showCalendarPicker && company?.google_refresh_token) {
    try {
      const accessToken = await refreshGoogleAccessToken(
        company.google_refresh_token
      );
      calendars = await listGoogleCalendars(accessToken);
    } catch (error) {
      console.error("Falha ao listar calendários do Google:", error);
      calendarListFailed = true;
    }
  }

  const { data: appointmentRows, error: appointmentsError } =
    profile?.company_id
      ? await loadUpcomingAppointments(supabase)
      : { data: [], error: null };

  if (appointmentsError) {
    console.error("Falha ao carregar a agenda:", appointmentsError);
  }

  const appointments = ((appointmentRows ?? []) as unknown[]).map(
    hydrateAppointment
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-xs text-muted-foreground">
            Compromissos confirmados pela equipe ou pela IA, sincronizados com o
            Google Calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {connected && canManage && (
            <>
              <form action={testGoogleCalendarConnectionAction}>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <RefreshCw className="h-4 w-4" />
                  Testar conexão
                </button>
              </form>

              <Link
                href={
                  showCalendarPicker
                    ? "/dashboard/agenda"
                    : "/dashboard/agenda?calendars=1"
                }
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Settings2 className="h-4 w-4" />
                {showCalendarPicker ? "Ocultar calendários" : "Escolher calendário"}
              </Link>

              <form action={disconnectGoogleCalendarAction}>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-destructive/40 px-3 text-xs font-medium text-red-400 transition-colors hover:bg-destructive/10"
                >
                  <Unlink className="h-4 w-4" />
                  Desconectar Google
                </button>
              </form>
            </>
          )}

          {!connected && canManage && (
            <a
              href="/api/google/oauth/start"
              aria-disabled={!configured}
              className={
                configured
                  ? "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                  : "pointer-events-none inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground opacity-50"
              }
            >
              <Link2 className="h-4 w-4" />
              Conectar Google Calendar
            </a>
          )}

          <Link
            href="/dashboard/agenda"
            className="inline-flex h-9 items-center justify-center rounded-md border border-border px-3 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            Atualizar
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={
            feedback.tone === "success"
              ? "flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
              : "flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/15 px-3 py-2 text-xs text-red-400"
          }
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {!configured && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            OAuth não configurado. Defina <code>GOOGLE_CLIENT_ID</code>,{" "}
            <code>GOOGLE_CLIENT_SECRET</code> e (recomendado){" "}
            <code>GOOGLE_REDIRECT_URI</code> no ambiente.
          </span>
        </div>
      )}

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/40 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
          <CalendarDays className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Google Calendar</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {connected
              ? connectionIssue === "expired"
                ? "Token revogado ou expirado • desconecte e conecte novamente"
                : connectionIssue === "calendar_error"
                  ? `Calendário ${company?.google_calendar_id} inacessível • reconecte ou escolha outro`
                  : `Conectado • calendário ${company?.google_calendar_id ?? "primary"}`
              : configured
                ? canManage
                  ? "Não conectado • a IA não consegue confirmar horários"
                  : "Não conectado • peça a um administrador para conectar"
                : "Credenciais ausentes no servidor"}
          </p>
        </div>

        {!canManage && (
          <span className="text-[11px] text-muted-foreground">
            Somente dono/admin altera a conexão
          </span>
        )}

        <span
          className={
            !connected
              ? "inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
              : connectionIssue === "expired"
                ? "inline-flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/15 px-2.5 py-1 text-[11px] font-medium text-red-400"
                : connectionIssue === "calendar_error"
                  ? "inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300"
                  : "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400"
          }
        >
          <span
            className={
              !connected
                ? "h-1.5 w-1.5 rounded-full bg-zinc-500"
                : connectionIssue === "expired"
                  ? "h-1.5 w-1.5 rounded-full bg-red-400"
                  : connectionIssue === "calendar_error"
                    ? "h-1.5 w-1.5 rounded-full bg-amber-400"
                    : "h-1.5 w-1.5 rounded-full bg-emerald-400"
            }
          />
          {!connected
            ? "Desconectado"
            : connectionIssue === "expired"
              ? "Conexão expirada"
              : connectionIssue === "calendar_error"
                ? "Calendário inacessível"
                : "Conectado"}
        </span>
      </section>

      {showCalendarPicker && (
        <section className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-medium">Calendário usado pela IA</h2>
          </div>

          <p className="text-xs text-muted-foreground">
            Só aparecem calendários em que a conta conectada pode criar eventos.
            Para usar um calendário compartilhado, a conta precisa ter permissão
            de &quot;Fazer alterações em eventos&quot;.
          </p>

          {calendarListFailed ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Não foi possível listar os calendários. Se a conexão foi feita
                antes desta atualização, desconecte e conecte novamente para
                autorizar a leitura da lista.
              </span>
            </div>
          ) : (
            <form
              action={selectGoogleCalendarAction}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                name="calendarId"
                defaultValue={company?.google_calendar_id ?? "primary"}
                aria-label="Calendário usado pela IA"
                className="h-9 min-w-0 flex-1 cursor-pointer rounded-md border border-border bg-background px-3 text-sm outline-none transition-colors focus:border-primary/60"
              >
                {calendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.summary}
                    {calendar.primary ? " (principal)" : ""}
                  </option>
                ))}

                {company?.google_calendar_id &&
                  !calendars.some(
                    (calendar) => calendar.id === company.google_calendar_id
                  ) && (
                    <option value={company.google_calendar_id}>
                      {company.google_calendar_id} (atual)
                    </option>
                  )}
              </select>

              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                Salvar calendário
              </button>
            </form>
          )}
        </section>
      )}

      <AgendaList appointments={appointments} />
    </div>
  );
}
