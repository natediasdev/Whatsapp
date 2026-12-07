import { Type, type FunctionCall, type FunctionDeclaration } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const MAX_MEMORY_LENGTH = 6000;
const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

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

const TOOL_HANDLERS: Record<
  string,
  (context: ToolExecutionContext, args: unknown) => Promise<ToolExecutionOutcome>
> = {
  save_long_term_memory: saveLongTermMemory,
  update_lead_stage: updateLeadStage,
  handoff_to_human: handoffToHuman,
  notify_human: notifyHuman,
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
