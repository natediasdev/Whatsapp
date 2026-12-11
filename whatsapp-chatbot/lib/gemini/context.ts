import type { Content } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";

export const HISTORY_LIMIT = 20;

export interface AgentConversation {
  id: string;
  company_id: string;
  contact_id: string;
  agent_enabled: boolean;
  status: string;
}

export interface AgentMessage {
  id: string;
  sender_type: "contact" | "ai" | "human" | "system";
  content: string;
  created_at: string;
}

export interface AgentCompany {
  id: string;
  name: string;
  evolution_instance_name: string | null;
  evolution_instance_token: string | null;
  google_refresh_token: string | null;
  google_calendar_id: string | null;
}

export interface AgentContact {
  id: string;
  phone: string;
  name: string | null;
  tags: string[] | null;
  notes: string | null;
  long_term_memory: string | null;
}

export interface AgentSettings {
  company_display_name: string;
  company_description: string;
  tone_of_voice: string;
  services_catalog: string;
  business_hours: string;
  system_instructions: string;
  auto_pause_on_urgent: boolean;
  is_enabled: boolean;
}

export interface AgentLead {
  id: string;
  stage: "novo_lead" | "qualificado" | "proposta" | "fechado" | "perdido";
}

export interface ConversationContext {
  contact: AgentContact;
  company: AgentCompany;
  settings: AgentSettings | null;
  lead: AgentLead | null;
  history: AgentMessage[];
}

export type LoadConversationResult =
  | { ok: true; conversation: AgentConversation }
  | {
      ok: false;
      reason: "conversation_load_failed" | "conversation_not_found";
    };

export type LoadContextResult =
  | { ok: true; context: ConversationContext }
  | { ok: false; reason: "context_not_found" };

export async function loadConversation(
  supabase: SupabaseClient,
  conversationId: string
): Promise<LoadConversationResult> {
  const { data, error } = await supabase
    .from("conversations")
    .select("id, company_id, contact_id, agent_enabled, status")
    .eq("id", conversationId)
    .maybeSingle();

  if (error) {
    console.error("[Gemini Context] Falha ao carregar conversa", error);
    return { ok: false, reason: "conversation_load_failed" };
  }

  if (!data) {
    return { ok: false, reason: "conversation_not_found" };
  }

  return { ok: true, conversation: data as AgentConversation };
}

export async function loadConversationContext(
  supabase: SupabaseClient,
  conversation: AgentConversation
): Promise<LoadContextResult> {
  const [
    { data: contactData },
    { data: companyData },
    { data: settingsData },
    { data: leadData },
    { data: historyData },
  ] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, phone, name, tags, notes, long_term_memory")
      .eq("id", conversation.contact_id)
      .maybeSingle(),
    supabase
      .from("companies")
      .select(
        "id, name, evolution_instance_name, evolution_instance_token, google_refresh_token, google_calendar_id"
      )
      .eq("id", conversation.company_id)
      .maybeSingle(),
    supabase
      .from("ai_settings")
      .select(
        "company_display_name, company_description, tone_of_voice, services_catalog, business_hours, system_instructions, auto_pause_on_urgent, is_enabled"
      )
      .eq("company_id", conversation.company_id)
      .maybeSingle(),
    supabase
      .from("leads")
      .select("id, stage")
      .eq("company_id", conversation.company_id)
      .eq("contact_id", conversation.contact_id)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, sender_type, content, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);

  const contact = contactData as AgentContact | null;
  const company = companyData as AgentCompany | null;

  if (!contact || !company) {
    return { ok: false, reason: "context_not_found" };
  }

  return {
    ok: true,
    context: {
      contact,
      company,
      settings: settingsData as AgentSettings | null,
      lead: leadData as AgentLead | null,
      history: ((historyData ?? []) as AgentMessage[]).slice().reverse(),
    },
  };
}

/**
 * Agrupa mensagens consecutivas do mesmo papel para manter o histórico
 * compatível com o formato esperado pelo Gemini.
 */
export function buildContents(messages: AgentMessage[]): Content[] {
  const contents: Content[] = [];

  for (const message of messages) {
    if (message.sender_type === "system") continue;

    const text = message.content?.trim();
    if (!text) continue;

    const role = message.sender_type === "contact" ? "user" : "model";
    const last = contents.at(-1);

    if (last?.role === role && last.parts) {
      last.parts.push({ text });
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  return contents;
}
