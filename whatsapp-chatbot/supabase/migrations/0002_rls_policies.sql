-- ============================================================================
-- AI WORKFORK OS — Migration 0002: Row Level Security (Multi-tenant)
-- ============================================================================

-- Função auxiliar segura para obter o company_id do usuário autenticado
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
  SELECT company_id
  FROM users
  WHERE id = auth.uid()
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Ativar RLS em todas as tabelas
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- Políticas de Isolamento por Tenant (company_id = get_user_company_id())
-- ============================================================================

-- Companies
CREATE POLICY "tenant_select_companies" ON companies
  FOR SELECT USING (id = get_user_company_id());

CREATE POLICY "tenant_update_companies" ON companies
  FOR UPDATE USING (id = get_user_company_id())
  WITH CHECK (id = get_user_company_id());

-- Users
CREATE POLICY "tenant_select_users" ON users
  FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "tenant_update_own_user" ON users
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (company_id = get_user_company_id());

-- Contacts
CREATE POLICY "tenant_all_contacts" ON contacts
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- Conversations
CREATE POLICY "tenant_all_conversations" ON conversations
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- Messages
CREATE POLICY "tenant_all_messages" ON messages
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- Leads
CREATE POLICY "tenant_all_leads" ON leads
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- AI Settings
CREATE POLICY "tenant_all_ai_settings" ON ai_settings
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- Appointments
CREATE POLICY "tenant_all_appointments" ON appointments
  FOR ALL USING (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());

-- Audit Events
CREATE POLICY "tenant_select_audit_events" ON audit_events
  FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "tenant_insert_audit_events" ON audit_events
  FOR INSERT WITH CHECK (company_id = get_user_company_id());
