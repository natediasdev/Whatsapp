-- ============================================================================
-- AI WORKFORK OS — Fase 2: Colaboradora Digital
-- Migration 0003: Índice de idempotência do webhook
-- ============================================================================

-- O webhook consulta external_message_id para evitar duplicar mensagens
-- (incluindo o eco fromMe=true dos envios do painel e da IA).
CREATE INDEX IF NOT EXISTS idx_messages_company_external
  ON messages(company_id, external_message_id)
  WHERE external_message_id IS NOT NULL;
