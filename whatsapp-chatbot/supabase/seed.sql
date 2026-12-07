-- ============================================================================
-- AI WORKFORK OS — Seed Mínimo para Desenvolvimento (Idempotente)
-- ============================================================================
-- PRÉ-REQUISITO:
-- 1. Execute primeiro 0001_initial_schema.sql e 0002_rls_policies.sql.
-- 2. Crie um usuário de teste no Supabase Dashboard:
--    Authentication -> Users -> Add user (ex.: admin@workfork.dev / senha123)
-- 3. Ajuste o e-mail e o nome da instância Evolution abaixo se necessário
--    e execute este script no SQL Editor do Supabase.
-- ============================================================================

DO $$
DECLARE
  v_company_id UUID;
  v_auth_user_id UUID;
  v_test_email TEXT := 'admin@workfork.dev'; -- <-- Altere para o e-mail criado no Supabase Auth
  v_evolution_instance TEXT := 'workfork-dev'; -- <-- Nome da sua instância na Evolution API
BEGIN
  -- 1. Empresa de teste + Configuração Evolution
  INSERT INTO companies (
    name,
    slug,
    evolution_instance_name,
    whatsapp_connected
  )
  VALUES (
    'Clínica Workfork Demo',
    'clinica-workfork-demo',
    v_evolution_instance,
    TRUE
  )
  ON CONFLICT (slug) DO UPDATE
    SET evolution_instance_name = EXCLUDED.evolution_instance_name,
        whatsapp_connected = TRUE,
        updated_at = NOW()
  RETURNING id INTO v_company_id;

  -- 2. Configuração inicial da IA (para já deixar pronto para a Fase 2)
  INSERT INTO ai_settings (
    company_id,
    company_display_name,
    company_description,
    tone_of_voice,
    services_catalog,
    business_hours,
    system_instructions
  )
  VALUES (
    v_company_id,
    'Clínica Workfork Demo',
    'Clínica estética especializada em atendimento humanizado e agendamentos rápidos.',
    'Acolhedor e profissional',
    'Limpeza de Pele: R$ 180 | Avaliação Facial: Gratuita',
    'Segunda a Sexta das 09h às 19h',
    'Seja objetiva, cordial e nunca invente preços ou horários.'
  )
  ON CONFLICT (company_id) DO NOTHING;

  -- 3. Vincula o usuário do Supabase Auth na tabela public.users
  SELECT id INTO v_auth_user_id
  FROM auth.users
  WHERE email = v_test_email
  LIMIT 1;

  -- Fallback: se não encontrou pelo e-mail padrão, pega o primeiro usuário do Auth
  IF v_auth_user_id IS NULL THEN
    SELECT id, email INTO v_auth_user_id, v_test_email
    FROM auth.users
    ORDER BY created_at ASC
    LIMIT 1;
  END IF;

  IF v_auth_user_id IS NOT NULL THEN
    INSERT INTO users (id, company_id, full_name, email, role)
    VALUES (
      v_auth_user_id,
      v_company_id,
      'Operador Teste',
      v_test_email,
      'owner'
    )
    ON CONFLICT (id) DO UPDATE
      SET company_id = EXCLUDED.company_id,
          role = 'owner';

    RAISE NOTICE 'Seed aplicado! Company ID: %, User ID: % (%)',
      v_company_id, v_auth_user_id, v_test_email;
  ELSE
    RAISE WARNING 'Nenhum usuário encontrado em auth.users. Crie um usuário em Authentication -> Users e rode este seed novamente.';
  END IF;
END $$;
