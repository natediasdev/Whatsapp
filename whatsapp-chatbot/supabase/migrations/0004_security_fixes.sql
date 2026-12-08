-- ============================================================================
-- AI WORKFORK OS — Migration 0004: Correções de segurança e kill switch
-- ============================================================================
-- 1. Fecha o vazamento da view analítica: sem security_invoker a view roda com
--    privilégios do owner e ignora o RLS, expondo métricas de todos os tenants
--    para qualquer chamada com a chave anon.
-- 2. Adiciona o kill switch global da IA por empresa. Nasce desligado para que
--    nenhum número receba respostas automáticas sem configuração explícita.
-- ============================================================================

-- 1. View passa a respeitar o RLS do chamador (PostgreSQL 15+)
ALTER VIEW public.conversation_analytics_summary SET (security_invoker = true);

-- Defesa em profundidade: sem login, nada de métricas.
REVOKE ALL ON public.conversation_analytics_summary FROM anon;
GRANT SELECT ON public.conversation_analytics_summary TO authenticated;

-- 2. Kill switch global da IA (empresa)
ALTER TABLE public.ai_settings
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT FALSE;
