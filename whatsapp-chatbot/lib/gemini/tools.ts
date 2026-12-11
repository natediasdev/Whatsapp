import { Type, type FunctionCall, type FunctionDeclaration } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  DEFAULT_GOOGLE_CALENDAR_ID,
  GOOGLE_CALENDAR_TIME_ZONE,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  getGoogleCalendarBusyIntervals,
  refreshGoogleAccessToken,
} from "@/lib/google/calendar";

const MAX_MEMORY_LENGTH = 6000;
const DEFAULT_TIME_ZONE = "America/Sao_Paulo";
const BRAZIL_OFFSET = "-03:00";
const MAX_APPOINTMENT_DAYS = 180;
const BUSINESS_START_HOUR = 9;
const BUSINESS_END_HOUR = 18;
const SLOT_STEP_MINUTES = 30;

const memorySchema = z.object({
  fact: z.string().trim().min(3).max(500),
});

const leadStageSchema = z.object({
  stage: z.enum([
    "novo_lead",
    "qualificado",
    "proposta",
    "fechado",
    "perdido",
  ]),
  estimated_value: z.preprocess(
    (value) =>
      value === null || value === undefined || value === "" ? undefined : value,
    z.coerce.number().nonnegative().optional()
  ),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const availabilitySchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD."),
  duration_minutes: z.preprocess(
    (value) =>
      value === null || value === undefined || value === "" ? undefined : value,
    z.coerce.number().int().min(15).max(240).optional()
  ),
});

const appointmentSchema = z.object({
  start_time: z.string().trim().min(10),
  duration_minutes: z.preprocess(
    (value) =>
      value === null || value === undefined || value === "" ? undefined : value,
    z.coerce.number().int().min(15).max(240).optional()
  ),
  title: z.string().trim().min(3).max(160).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export interface ToolExecutionContext {
  supabase: SupabaseClient;
  companyId: string;
  conversationId: string;
  contactId: string;
  autoPauseOnUrgent: boolean;
}

export interface ToolExecutionOutcome {
  result: Record<string, unknown>;
  pausedAgent: boolean;
}

export const GEMINI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "save_long_term_memory",
    description:
      "Salva na memória de longo prazo do cliente um fato durável e útil para atendimentos futuros, como preferências, restrições, necessidades recorrentes ou contexto importante. Não salve conversa passageira.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        fact: {
          type: Type.STRING,
          description:
            "Fato objetivo sobre o cliente, em uma frase curta. Ex.: 'Prefere atendimento no período da tarde'.",
        },
      },
      required: ["fact"],
    },
  },
  {
    name: "update_lead_stage",
    description:
      "Atualiza o estágio do lead no CRM. Use somente quando houver sinal claro na conversa.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        stage: {
          type: Type.STRING,
          format: "enum",
          enum: ["novo_lead", "qualificado", "proposta", "fechado", "perdido"],
          description: "Novo estágio do lead no funil de vendas.",
        },
        estimated_value: {
          type: Type.NUMBER,
          description:
            "Valor estimado em reais, apenas quando o cliente citar um valor concreto.",
        },
      },
      required: ["stage"],
    },
  },
  {
    name: "handoff_to_human",
    description:
      "Transfere o atendimento para um humano e pausa a IA. Use quando o cliente pedir para falar com uma pessoa ou quando a resolução depender de uma decisão humana.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Motivo objetivo da transferência para o humano.",
        },
      },
      required: ["reason"],
    },
  },
  {
    name: "notify_human",
    description:
      "Escala uma situação crítica para supervisão humana, marcando a conversa como URGENTE. Use em cancelamento, reclamação grave, ameaça jurídica, solicitação financeira complexa ou cliente claramente insatisfeito.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description:
            "Motivo objetivo da urgência. Ex.: 'Cliente ameaça abrir processo por cobrança indevida'.",
        },
      },
      required: ["reason"],
    },
  },
  {
    name: "check_calendar_availability",
    description:
      "Consulta os horários livres na agenda do Google para uma data. Use antes de propor ou confirmar qualquer agendamento.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: {
          type: Type.STRING,
          description:
            "Data desejada no formato YYYY-MM-DD (ex.: 2026-12-15).",
        },
        duration_minutes: {
          type: Type.NUMBER,
          description:
            "Duração estimada do atendimento em minutos (15 a 240). Padrão: 60.",
        },
      },
      required: ["date"],
    },
  },
  {
    name: "create_appointment",
    description:
      "Confirma um agendamento na agenda do Google e registra o compromisso no sistema. Use somente depois de consultar a disponibilidade e com o cliente de acordo.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        start_time: {
          type: Type.STRING,
          description:
            "Início em ISO 8601 com fuso do Brasil, ex.: 2026-12-15T14:00:00-03:00.",
        },
        duration_minutes: {
          type: Type.NUMBER,
          description:
            "Duração em minutos (15 a 240). Padrão: 60.",
        },
        title: {
          type: Type.STRING,
          description:
            "Título curto do compromisso. Se omitido, usa 'Atendimento — nome do cliente'.",
        },
        notes: {
          type: Type.STRING,
          description:
            "Observações úteis para a equipe (serviço desejado, preferências, etc.).",
        },
      },
      required: ["start_time"],
    },
  },
];

function errorResult(message: string): ToolExecutionOutcome {
  return {
    result: { ok: false, error: message },
    pausedAgent: false,
  };
}

function formatMemoryDate(now: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: DEFAULT_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now);
}

/**
 * Mantém as entradas mais recentes quando a memória ultrapassa o limite,
 * sem cortar uma linha ao meio.
 */
function appendMemoryEntry(existing: string, entry: string): string {
  const lines = existing
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  lines.push(entry);

  let result = "";
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const candidate = result ? `${lines[index]}\n${result}` : lines[index];
    if (candidate.length > MAX_MEMORY_LENGTH) break;
    result = candidate;
  }

  return result;
}

async function saveLongTermMemory(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = memorySchema.safeParse(args);
  if (!parsed.success) {
    return errorResult("O fato precisa ter entre 3 e 500 caracteres.");
  }

  const { data: contact, error: contactError } = await context.supabase
    .from("contacts")
    .select("long_term_memory")
    .eq("id", context.contactId)
    .eq("company_id", context.companyId)
    .single();

  if (contactError || !contact) {
    return errorResult("Não foi possível carregar a memória do cliente.");
  }

  const entry = `- [${formatMemoryDate(new Date())}] ${parsed.data.fact}`;
  const longTermMemory = appendMemoryEntry(
    contact.long_term_memory ?? "",
    entry
  );

  const { error } = await context.supabase
    .from("contacts")
    .update({
      long_term_memory: longTermMemory,
      updated_at: new Date().toISOString(),
    })
    .eq("id", context.contactId)
    .eq("company_id", context.companyId);

  if (error) {
    console.error("[Gemini Tool] save_long_term_memory", error);
    return errorResult("Não foi possível salvar a memória do cliente.");
  }

  return {
    result: { ok: true, saved: parsed.data.fact },
    pausedAgent: false,
  };
}

async function updateLeadStage(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = leadStageSchema.safeParse(args);
  if (!parsed.success) {
    return errorResult("Estágio inválido para o CRM.");
  }

  const { stage, estimated_value: estimatedValue } = parsed.data;

  const { data: currentLead } = await context.supabase
    .from("leads")
    .select("id, stage, estimated_value")
    .eq("company_id", context.companyId)
    .eq("contact_id", context.contactId)
    .maybeSingle();

  if (!currentLead) {
    return errorResult("Lead não encontrado no CRM.");
  }

  const updates: Record<string, unknown> = {
    stage,
    updated_at: new Date().toISOString(),
  };

  if (estimatedValue !== undefined && estimatedValue !== null) {
    updates.estimated_value = estimatedValue;
  }

  const { error } = await context.supabase
    .from("leads")
    .update(updates)
    .eq("id", currentLead.id)
    .eq("company_id", context.companyId);

  if (error) {
    console.error("[Gemini Tool] update_lead_stage", error);
    return errorResult("Não foi possível atualizar o estágio do lead.");
  }

  await context.supabase.from("audit_events").insert({
    company_id: context.companyId,
    conversation_id: context.conversationId,
    actor_type: "ai",
    event_type: "stage_changed",
    reason: `Estágio alterado pela IA: ${currentLead.stage} → ${stage}`,
    metadata: {
      previous_stage: currentLead.stage,
      new_stage: stage,
      previous_estimated_value: currentLead.estimated_value,
      estimated_value: estimatedValue ?? currentLead.estimated_value,
    },
  });

  return {
    result: { ok: true, stage },
    pausedAgent: false,
  };
}

async function handoffToHuman(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = reasonSchema.safeParse(args);
  if (!parsed.success) {
    return errorResult("Informe um motivo entre 3 e 500 caracteres.");
  }

  const reason = parsed.data.reason;

  const { data: conversation } = await context.supabase
    .from("conversations")
    .select("handoff_count")
    .eq("id", context.conversationId)
    .eq("company_id", context.companyId)
    .single();

  const { error } = await context.supabase
    .from("conversations")
    .update({
      agent_enabled: false,
      status: "waiting_human",
      handoff_count: (conversation?.handoff_count ?? 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", context.conversationId)
    .eq("company_id", context.companyId);

  if (error) {
    console.error("[Gemini Tool] handoff_to_human", error);
    return errorResult("Não foi possível transferir para um humano.");
  }

  await Promise.all([
    context.supabase.from("messages").insert({
      company_id: context.companyId,
      conversation_id: context.conversationId,
      sender_type: "system",
      content: `IA transferiu o atendimento para um humano: ${reason}`,
    }),
    context.supabase.from("audit_events").insert({
      company_id: context.companyId,
      conversation_id: context.conversationId,
      actor_type: "ai",
      event_type: "handoff_to_human",
      reason,
      metadata: { source: "gemini_tool" },
    }),
  ]);

  return {
    result: { ok: true, handoff: true },
    pausedAgent: true,
  };
}

async function notifyHuman(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = reasonSchema.safeParse(args);
  if (!parsed.success) {
    return errorResult("Informe um motivo entre 3 e 500 caracteres.");
  }

  const reason = parsed.data.reason;
  const now = new Date().toISOString();
  const shouldPause = context.autoPauseOnUrgent;

  const updates: Record<string, unknown> = {
    is_urgent: true,
    escalation_reason: reason,
    escalated_at: now,
    updated_at: now,
  };

  if (shouldPause) {
    updates.agent_enabled = false;
    updates.status = "waiting_human";
  }

  const { error } = await context.supabase
    .from("conversations")
    .update(updates)
    .eq("id", context.conversationId)
    .eq("company_id", context.companyId);

  if (error) {
    console.error("[Gemini Tool] notify_human", error);
    return errorResult("Não foi possível escalar a conversa.");
  }

  await context.supabase.from("audit_events").insert({
    company_id: context.companyId,
    conversation_id: context.conversationId,
    actor_type: "ai",
    event_type: "notify_human_urgent",
    reason,
    metadata: { source: "gemini_tool", auto_paused: shouldPause },
  });

  return {
    result: { ok: true, urgent: true, auto_paused: shouldPause },
    pausedAgent: shouldPause,
  };
}

function parseBrazilDate(date: string): Date | null {
  const parsed = new Date(`${date}T00:00:00${BRAZIL_OFFSET}`);

  if (Number.isNaN(parsed.getTime())) return null;

  // Rejeita datas que o JavaScript "corrige" sozinho (ex.: 2026-02-31).
  const roundTrip = new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);

  return roundTrip === date ? parsed : null;
}

function formatTimeLabel(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: DEFAULT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Aceita ISO com fuso; sem fuso, assume o horário de Brasília. */
function normalizeAppointmentStart(value: string): Date | null {
  const trimmed = value.trim();
  const hasZone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = new Date(
    hasZone ? trimmed : `${trimmed}${BRAZIL_OFFSET}`
  );

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

interface CalendarConfig {
  refreshToken: string;
  calendarId: string;
}

async function loadCalendarConfig(
  context: ToolExecutionContext
): Promise<CalendarConfig | null> {
  const { data, error } = await context.supabase
    .from("companies")
    .select("google_refresh_token, google_calendar_id")
    .eq("id", context.companyId)
    .maybeSingle();

  if (error) {
    console.error("[Gemini Tool] loadCalendarConfig", error);
    return null;
  }

  if (!data?.google_refresh_token) return null;

  return {
    refreshToken: data.google_refresh_token,
    calendarId: data.google_calendar_id || DEFAULT_GOOGLE_CALENDAR_ID,
  };
}

async function checkCalendarAvailability(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = availabilitySchema.safeParse(args);
  if (!parsed.success) {
    return errorResult("Informe a data no formato YYYY-MM-DD.");
  }

  const config = await loadCalendarConfig(context);
  if (!config) {
    return errorResult(
      "A agenda do Google não está conectada. Colete a preferência de data e horário, avise que a equipe confirmará e use handoff_to_human."
    );
  }

  const dayStart = parseBrazilDate(parsed.data.date);
  if (!dayStart) {
    return errorResult("Data inválida. Use o formato YYYY-MM-DD.");
  }

  const now = Date.now();
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  if (dayEnd.getTime() <= now) {
    return errorResult("Essa data já passou. Consulte uma data futura.");
  }

  if (dayStart.getTime() > now + 120 * 24 * 60 * 60 * 1000) {
    return errorResult("A consulta é limitada aos próximos 120 dias.");
  }

  const duration = parsed.data.duration_minutes ?? 60;

  const { data: settings } = await context.supabase
    .from("ai_settings")
    .select("business_hours")
    .eq("company_id", context.companyId)
    .maybeSingle();

  try {
    const accessToken = await refreshGoogleAccessToken(config.refreshToken);
    const busy = await getGoogleCalendarBusyIntervals({
      accessToken,
      calendarId: config.calendarId,
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
    });

    const busyRanges = busy
      .map((interval) => ({
        start: new Date(interval.start).getTime(),
        end: new Date(interval.end).getTime(),
      }))
      .filter(
        (range) => Number.isFinite(range.start) && Number.isFinite(range.end)
      );

    const availableSlots: string[] = [];

    for (
      let minutes = BUSINESS_START_HOUR * 60;
      minutes + duration <= BUSINESS_END_HOUR * 60;
      minutes += SLOT_STEP_MINUTES
    ) {
      const slotStart = new Date(dayStart.getTime() + minutes * 60 * 1000);

      if (slotStart.getTime() <= now) continue;

      const slotEnd = slotStart.getTime() + duration * 60 * 1000;
      const overlaps = busyRanges.some(
        (range) => slotStart.getTime() < range.end && slotEnd > range.start
      );

      if (!overlaps) {
        availableSlots.push(formatTimeLabel(slotStart));
      }

      if (availableSlots.length >= 12) break;
    }

    return {
      result: {
        ok: true,
        date: parsed.data.date,
        time_zone: GOOGLE_CALENDAR_TIME_ZONE,
        duration_minutes: duration,
        business_hours: settings?.business_hours || null,
        available_slots: availableSlots,
        busy_intervals: busy.map((interval) => ({
          start: interval.start,
          end: interval.end,
          local: `${formatTimeLabel(new Date(interval.start))}–${formatTimeLabel(new Date(interval.end))}`,
        })),
        note:
          "available_slots usa 09:00–18:00 como janela padrão. Respeite o horário de atendimento informado pela empresa.",
      },
      pausedAgent: false,
    };
  } catch (error) {
    console.error("[Gemini Tool] check_calendar_availability", error);
    return errorResult(
      "Não foi possível consultar a agenda agora. Avise o cliente que a equipe vai confirmar a disponibilidade e use handoff_to_human."
    );
  }
}

async function createAppointment(
  context: ToolExecutionContext,
  args: unknown
): Promise<ToolExecutionOutcome> {
  const parsed = appointmentSchema.safeParse(args);
  if (!parsed.success) {
    return errorResult(
      "Dados do agendamento inválidos. Informe início (ISO 8601), duração e título opcional."
    );
  }

  const start = normalizeAppointmentStart(parsed.data.start_time);
  if (!start) {
    return errorResult(
      "Data/hora inválida. Use ISO 8601, ex.: 2026-12-15T14:00:00-03:00."
    );
  }

  const duration = parsed.data.duration_minutes ?? 60;
  const end = new Date(start.getTime() + duration * 60 * 1000);
  const now = Date.now();

  if (start.getTime() <= now) {
    return errorResult("O agendamento precisa estar no futuro.");
  }

  if (start.getTime() > now + MAX_APPOINTMENT_DAYS * 24 * 60 * 60 * 1000) {
    return errorResult(
      `Agendamentos são permitidos apenas nos próximos ${MAX_APPOINTMENT_DAYS} dias.`
    );
  }

  const config = await loadCalendarConfig(context);
  if (!config) {
    return errorResult(
      "A agenda do Google não está conectada. Não confirme o horário; avise que a equipe confirmará e use handoff_to_human."
    );
  }

  const { data: contact } = await context.supabase
    .from("contacts")
    .select("name, phone")
    .eq("id", context.contactId)
    .eq("company_id", context.companyId)
    .maybeSingle();

  try {
    const accessToken = await refreshGoogleAccessToken(config.refreshToken);

    const conflicts = await getGoogleCalendarBusyIntervals({
      accessToken,
      calendarId: config.calendarId,
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
    });

    if (conflicts.length > 0) {
      return errorResult(
        "Esse horário não está mais disponível. Consulte a agenda e ofereça outro horário ao cliente."
      );
    }

    const title =
      parsed.data.title ||
      `Atendimento — ${contact?.name || contact?.phone || "cliente"}`;

    const event = await createGoogleCalendarEvent({
      accessToken,
      calendarId: config.calendarId,
      title,
      description: parsed.data.notes ?? null,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    });

    const { data: appointment, error } = await context.supabase
      .from("appointments")
      .insert({
        company_id: context.companyId,
        contact_id: context.contactId,
        google_event_id: event.id,
        title,
        description: parsed.data.notes ?? null,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        status: "confirmed",
        created_by: "ai",
      })
      .select("id")
      .single();

    if (error) {
      console.error("[Gemini Tool] create_appointment insert", error);

      try {
        await deleteGoogleCalendarEvent({
          accessToken,
          calendarId: config.calendarId,
          eventId: event.id,
        });
      } catch (cleanupError) {
        console.error(
          "[Gemini Tool] create_appointment cleanup",
          cleanupError
        );
      }

      return errorResult(
        "O evento foi criado no Google, mas não foi possível registrar no sistema. A equipe vai verificar."
      );
    }

    return {
      result: {
        ok: true,
        appointment_id: appointment?.id ?? null,
        google_event_id: event.id,
        title,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        local_start: formatTimeLabel(start),
        local_end: formatTimeLabel(end),
        time_zone: GOOGLE_CALENDAR_TIME_ZONE,
      },
      pausedAgent: false,
    };
  } catch (error) {
    console.error("[Gemini Tool] create_appointment", error);
    return errorResult(
      "Não foi possível confirmar o agendamento agora. Avise o cliente que a equipe vai confirmar e use handoff_to_human."
    );
  }
}

const TOOL_HANDLERS: Record<
  string,
  (context: ToolExecutionContext, args: unknown) => Promise<ToolExecutionOutcome>
> = {
  save_long_term_memory: saveLongTermMemory,
  update_lead_stage: updateLeadStage,
  handoff_to_human: handoffToHuman,
  notify_human: notifyHuman,
  check_calendar_availability: checkCalendarAvailability,
  create_appointment: createAppointment,
};

/**
 * Executa uma function call do Gemini. Erros são devolvidos ao modelo como
 * resultado da ferramenta, sem derrubar o atendimento.
 */
export async function executeToolCall(
  context: ToolExecutionContext,
  call: FunctionCall
): Promise<ToolExecutionOutcome> {
  const name = call.name ?? "";
  const handler = TOOL_HANDLERS[name];

  if (!handler) {
    return errorResult(`Ferramenta desconhecida: ${name || "sem nome"}.`);
  }

  try {
    return await handler(context, call.args ?? {});
  } catch (error) {
    console.error(`[Gemini Tool] ${name}`, error);
    return errorResult("Falha inesperada ao executar a ferramenta.");
  }
}
