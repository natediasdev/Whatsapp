export type UserRole = "owner" | "admin" | "agent";
export type ConversationStatus = "open" | "closed" | "waiting_human";
export type WaitingState = "awaiting_reply" | "awaiting_customer" | "idle";
export type MessageSenderType = "contact" | "ai" | "human" | "system";
export type LeadStage =
  | "novo_lead"
  | "qualificado"
  | "proposta"
  | "fechado"
  | "perdido";
export type AppointmentStatus = "confirmed" | "cancelled" | "completed";
export type AuditEventType =
  | "handoff_to_human"
  | "handoff_to_ai"
  | "notify_human_urgent"
  | "urgency_resolved"
  | "stage_changed";

export interface Company {
  id: string;
  name: string;
  slug: string;
  evolution_instance_name: string | null;
  evolution_instance_token: string | null;
  whatsapp_connected: boolean;
  google_refresh_token: string | null;
  google_calendar_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
}

export interface Contact {
  id: string;
  company_id: string;
  phone: string;
  name: string | null;
  tags: string[];
  notes: string;
  long_term_memory: string;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  company_id: string;
  contact_id: string;
  agent_enabled: boolean;
  status: ConversationStatus;
  assigned_user_id: string | null;
  // Tool: notify_human
  is_urgent: boolean;
  escalation_reason: string | null;
  escalated_at: string | null;
  // Preview
  last_message_preview: string;
  last_message_at: string;
  last_message_sender: MessageSenderType | null;
  unread_count: number;
  // Fase 1.5: Conversations Analytics
  waiting_state: WaitingState;
  last_contact_message_at: string | null;
  last_reply_at: string | null;
  message_count: number;
  ai_message_count: number;
  human_message_count: number;
  handoff_count: number;
  avg_response_time_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  company_id: string;
  conversation_id: string;
  sender_type: MessageSenderType;
  sender_user_id: string | null;
  content: string;
  media_url: string | null;
  external_message_id: string | null;
  response_time_seconds: number | null;
  created_at: string;
}

export interface Lead {
  id: string;
  company_id: string;
  contact_id: string;
  stage: LeadStage;
  estimated_value: number | null;
  position: number;
  created_at: string;
  updated_at: string;
}

/** Lead enriquecido com o contato para o Kanban do CRM */
export interface LeadWithContact extends Lead {
  contact: Pick<Contact, "id" | "name" | "phone" | "tags"> | null;
}

export interface AiSettings {
  id: string;
  company_id: string;
  company_display_name: string;
  company_description: string;
  tone_of_voice: string;
  services_catalog: string;
  business_hours: string;
  system_instructions: string;
  auto_pause_on_urgent: boolean;
  is_enabled: boolean;
  updated_at: string;
}

export interface Appointment {
  id: string;
  company_id: string;
  contact_id: string;
  google_event_id: string | null;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  created_by: "ai" | "human";
  created_at: string;
}

/** Agendamento enriquecido com o contato para a tela de Agenda */
export interface AppointmentWithContact extends Appointment {
  contact: Pick<Contact, "id" | "name" | "phone"> | null;
}

export interface AuditEvent {
  id: string;
  company_id: string;
  conversation_id: string | null;
  actor_type: "ai" | "human" | "system";
  actor_user_id: string | null;
  event_type: AuditEventType;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ConversationAnalyticsSummary {
  company_id: string;
  total_conversations: number;
  active_conversations: number;
  ai_conversations: number;
  human_conversations: number;
  urgent_conversations: number;
  awaiting_reply_count: number;
  awaiting_customer_count: number;
  global_avg_response_seconds: number;
  total_handoffs: number;
  avg_messages_per_conversation: number;
}

/** Conversa enriquecida com contato e lead para o Inbox */
export interface ConversationWithRelations extends Conversation {
  contact: Contact;
  lead: Lead | null;
}

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  novo_lead: "Novo Lead",
  qualificado: "Qualificado",
  proposta: "Proposta",
  fechado: "Fechado",
  perdido: "Perdido",
};
