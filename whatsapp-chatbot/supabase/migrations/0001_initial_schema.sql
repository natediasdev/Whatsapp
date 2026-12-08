-- ============================================================================
-- AI WORKFORK OS — Fase 1 + Fase 1.5 (Conversations Analytics & notify_human)
-- Migration 0001: Schema Principal
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Empresas (Multi-tenant root)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  evolution_instance_name TEXT,
  evolution_instance_token TEXT,
  whatsapp_connected BOOLEAN NOT NULL DEFAULT FALSE,
  google_refresh_token TEXT,
  google_calendar_id TEXT DEFAULT 'primary',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Usuários (vincular ao auth.users do Supabase)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'admin', 'agent')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Contatos (Clientes no WhatsApp)
CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT DEFAULT '',
  long_term_memory TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, phone)
);

-- 4. Conversas (Core: agent_enabled + Fase 1.5 Analytics + notify_human Urgência)
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,

  -- Controle humano vs IA (Kill-Switch)
  agent_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'waiting_human')),
  assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,

  -- Escalação Crítica (Tool: notify_human)
  is_urgent BOOLEAN NOT NULL DEFAULT FALSE,
  escalation_reason TEXT,
  escalated_at TIMESTAMPTZ,

  -- Preview & Leitura
  last_message_preview TEXT DEFAULT '',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_sender TEXT CHECK (last_message_sender IN ('contact', 'ai', 'human', 'system')),
  unread_count INT NOT NULL DEFAULT 0,

  -- Fase 1.5: Conversations Analytics
  waiting_state TEXT NOT NULL DEFAULT 'idle'
    CHECK (waiting_state IN ('awaiting_reply', 'awaiting_customer', 'idle')),
  last_contact_message_at TIMESTAMPTZ,
  last_reply_at TIMESTAMPTZ,
  message_count INT NOT NULL DEFAULT 0,
  ai_message_count INT NOT NULL DEFAULT 0,
  human_message_count INT NOT NULL DEFAULT 0,
  handoff_count INT NOT NULL DEFAULT 0,
  avg_response_time_seconds INT NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, contact_id)
);

-- 5. Mensagens
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('contact', 'ai', 'human', 'system')),
  sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  media_url TEXT,
  external_message_id TEXT,
  response_time_seconds INT, -- Tempo de resposta calculado quando sender_type IN ('ai', 'human')
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Leads (CRM Kanban)
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'novo_lead'
    CHECK (stage IN ('novo_lead', 'qualificado', 'proposta', 'fechado', 'perdido')),
  estimated_value NUMERIC(12,2),
  position INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, contact_id)
);

-- 7. Configurações da IA (1 por empresa)
CREATE TABLE IF NOT EXISTS ai_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID UNIQUE NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  company_display_name TEXT NOT NULL,
  company_description TEXT NOT NULL DEFAULT '',
  tone_of_voice TEXT NOT NULL DEFAULT 'Acolhedor e profissional',
  services_catalog TEXT NOT NULL DEFAULT '',
  business_hours TEXT NOT NULL DEFAULT '',
  system_instructions TEXT NOT NULL DEFAULT '',
  auto_pause_on_urgent BOOLEAN NOT NULL DEFAULT TRUE,
  -- Kill switch global: nenhuma resposta automática até ser ativado
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Agendamentos (Google Calendar)
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  google_event_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
  created_by TEXT NOT NULL DEFAULT 'ai' CHECK (created_by IN ('ai', 'human')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Eventos de Auditoria (Handoffs IA <-> Humano, notify_human, etc.)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('ai', 'human', 'system')),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'handoff_to_human',
      'handoff_to_ai',
      'notify_human_urgent',
      'urgency_resolved',
      'stage_changed'
    )
  ),
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Índices para Performance Multi-tenant
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_conversations_company_urgent_last
  ON conversations(company_id, is_urgent DESC, last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_conversations_company_waiting
  ON conversations(company_id, waiting_state, agent_enabled);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON messages(conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_leads_company_stage
  ON leads(company_id, stage, position);

CREATE INDEX IF NOT EXISTS idx_appointments_company_time
  ON appointments(company_id, start_time);

CREATE INDEX IF NOT EXISTS idx_audit_events_company_conv
  ON audit_events(company_id, conversation_id, created_at DESC);

-- ============================================================================
-- View Analítica: Fase 1.5 (Conversations Analytics)
-- ============================================================================
CREATE OR REPLACE VIEW conversation_analytics_summary
WITH (security_invoker = true) AS
SELECT
  company_id,
  COUNT(*) AS total_conversations,
  COUNT(*) FILTER (WHERE status = 'open') AS active_conversations,
  COUNT(*) FILTER (WHERE agent_enabled = TRUE AND status != 'closed') AS ai_conversations,
  COUNT(*) FILTER (WHERE agent_enabled = FALSE AND status != 'closed') AS human_conversations,
  COUNT(*) FILTER (WHERE is_urgent = TRUE AND status != 'closed') AS urgent_conversations,
  COUNT(*) FILTER (WHERE waiting_state = 'awaiting_reply' AND status != 'closed') AS awaiting_reply_count,
  COUNT(*) FILTER (WHERE waiting_state = 'awaiting_customer' AND status != 'closed') AS awaiting_customer_count,
  COALESCE(ROUND(AVG(NULLIF(avg_response_time_seconds, 0))), 0) AS global_avg_response_seconds,
  COALESCE(SUM(handoff_count), 0) AS total_handoffs,
  COALESCE(ROUND(AVG(NULLIF(message_count, 0)), 1), 0) AS avg_messages_per_conversation
FROM conversations
GROUP BY company_id;

-- ============================================================================
-- Trigger: Atualiza métricas da conversa automaticamente a cada nova mensagem
-- ============================================================================
CREATE OR REPLACE FUNCTION update_conversation_on_message()
RETURNS TRIGGER AS $$
DECLARE
  v_last_contact_at TIMESTAMPTZ;
  v_resp_seconds INT;
BEGIN
  SELECT last_contact_message_at INTO v_last_contact_at
  FROM conversations
  WHERE id = NEW.conversation_id;

  IF NEW.sender_type IN ('ai', 'human') AND v_last_contact_at IS NOT NULL THEN
    v_resp_seconds := GREATEST(0, EXTRACT(EPOCH FROM (NEW.created_at - v_last_contact_at))::INT);
  ELSE
    v_resp_seconds := NULL;
  END IF;

  UPDATE conversations
  SET
    last_message_preview = LEFT(NEW.content, 140),
    last_message_at = NEW.created_at,
    last_message_sender = NEW.sender_type,
    message_count = message_count + CASE WHEN NEW.sender_type != 'system' THEN 1 ELSE 0 END,
    ai_message_count = ai_message_count + CASE WHEN NEW.sender_type = 'ai' THEN 1 ELSE 0 END,
    human_message_count = human_message_count + CASE WHEN NEW.sender_type = 'human' THEN 1 ELSE 0 END,
    unread_count = CASE
      WHEN NEW.sender_type = 'contact' THEN unread_count + 1
      WHEN NEW.sender_type IN ('human', 'ai') THEN 0
      ELSE unread_count
    END,
    waiting_state = CASE
      WHEN NEW.sender_type = 'contact' THEN 'awaiting_reply'
      WHEN NEW.sender_type IN ('ai', 'human') THEN 'awaiting_customer'
      ELSE waiting_state
    END,
    last_contact_message_at = CASE
      WHEN NEW.sender_type = 'contact' THEN NEW.created_at
      ELSE last_contact_message_at
    END,
    last_reply_at = CASE
      WHEN NEW.sender_type IN ('ai', 'human') THEN NEW.created_at
      ELSE last_reply_at
    END,
    avg_response_time_seconds = CASE
      WHEN v_resp_seconds IS NOT NULL AND avg_response_time_seconds = 0 THEN v_resp_seconds
      WHEN v_resp_seconds IS NOT NULL THEN ((avg_response_time_seconds + v_resp_seconds) / 2)
      ELSE avg_response_time_seconds
    END,
    updated_at = NOW()
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_conversation_on_message ON messages;
CREATE TRIGGER trg_update_conversation_on_message
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_on_message();

-- Habilitar Realtime nas tabelas principais do Inbox
ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE audit_events;
