# PROJECT_CONTEXT.md — AI WORKFORK OS

> Documento de referência técnica e de produto para continuidade imediata por engenheiros e agentes de IA. O histórico cronológico de decisões e entregas fica em [`docs/DEVELOPMENT_LOG.md`](./docs/DEVELOPMENT_LOG.md).

---

## 1. Visão do Produto

**AI WORKFORK OS** é uma plataforma SaaS B2B para empresas operarem **agentes de IA no WhatsApp como colaboradoras digitais**, sem perder o **controle humano total** sobre qualquer conversa.

O operador humano pode visualizar todas as conversas em tempo real, assumir o atendimento com 1 clique (parando a IA imediatamente) e devolver o controle para a IA quando desejar.

---

## 2. Público-Alvo Inicial

- Clínicas estéticas
- Pequenas empresas (PMEs)
- Imobiliárias
- Escritórios de advocacia

---

## 3. Diferenciais Estratégicos

1. **IA com contexto completo do negócio (Colaboradora Digital):**
   - Memória de longo prazo por cliente (`contacts.long_term_memory`)
   - Acesso ao CRM (`leads`)
   - Acesso à agenda (`appointments` / Google Calendar)
   - Acesso ao histórico completo da conversa (`messages`)
   - Acesso às configurações da empresa (`ai_settings`)
   - Capacidade de executar ações via Function Calling (Tools)
2. **Controle humano total e instantâneo:**
   - Botão **"Assumir conversa"** → `conversations.agent_enabled = false` (IA para imediatamente).
   - Botão **"Devolver para IA"** → `conversations.agent_enabled = true` (IA volta a responder, lendo inclusive as mensagens enviadas pelo humano durante a pausa).
3. **Supervisão proativa via `notify_human`:**
   - A IA detecta situações críticas (cancelamento, reclamação grave, ameaça jurídica, solicitação financeira complexa, cliente insatisfeito) e escala para um humano marcando a conversa como **URGENTE**, registrando o motivo e criando evento de auditoria.

---

## 4. Stack Tecnológica Obrigatória

- **Framework:** Next.js 16.5.0 (App Router, Turbopack, `proxy.ts`) + React 19.3.1 + TypeScript 5
- **Estilização & UI:** Tailwind CSS v4 (`@tailwindcss/turbopack`) + Shadcn UI (tema Dark Mode padrão) + `lucide-react`
- **Banco de Dados, Auth & Realtime:** Supabase (PostgreSQL + RLS multi-tenant + Supabase Auth + Realtime)
- **IA:** Google Gemini (`@google/genai`) com Function Calling (Tools)
- **WhatsApp:** Evolution API (webhooks HTTP + envio de mensagens)
- **Agenda (Fase 4):** Google Calendar API (OAuth)
- **Validação:** Zod

---

## 5. Decisões Arquiteturais e Regras de Engenharia

1. **Monólito Modular (Zero Microserviços / Zero Overengineering):**
   - Toda a lógica de backend roda em Route Handlers (`/api/*`) e Server Actions (`actions.ts`) do próprio Next.js.
2. **Multi-tenancy via Row Level Security (RLS):**
   - Todas as tabelas operacionais possuem `company_id`.
   - A função SQL `get_user_company_id()` garante isolamento por empresa diretamente no PostgreSQL (`supabase/migrations/0002_rls_policies.sql`).
   - Webhooks e execução da IA usam `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`), **nunca** importado em Client Components.
3. **Kill-Switch Determinístico da IA (`agent_enabled`):**
   - A IA só pode responder quando `conversations.agent_enabled === true`.
   - Na Fase 2, o orquestrador deve checar `agent_enabled` **antes** de chamar o Gemini e **novamente antes** de enviar a resposta para a Evolution API (evitando race condition se um humano assumir durante a geração).
   - **Freio global por empresa:** `ai_settings.is_enabled` (default `false`). Webhook e orquestrador exigem empresa **e** conversa liberadas. Desligar a empresa impede qualquer resposta automática, mesmo com a conversa em `agent_enabled = true` — proteção contra usar um número pessoal durante testes.
   - **Corte de mensagem antiga:** o webhook ignora mensagens com `messageTimestamp` acima de `EVOLUTION_MAX_MESSAGE_AGE_SECONDS` (padrão 300s). Ao reconectar o WhatsApp, a Evolution reenvia histórico como `messages.upsert`; sem o corte, a IA responderia conversas antigas.
4. **Renderização Dinâmica e Hidratação Segura (Fase 1.25):**
   - `cacheComponents` foi desabilitado em `next.config.ts` para evitar bloqueio de prerender com `Date.now()` em `DashboardLayout` (`supabase.auth.getUser()`).
   - Rotas autenticadas usam `export const dynamic = "force-dynamic"`.
   - Formatação de tempo relativo/local no cliente usa `<RelativeTime />` e `<ClockTime />` (`components/ui/client-time.tsx`) após montagem (`useEffect`) para evitar hydration mismatch.
   - `next.config.ts` usa `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"` e `app/layout.tsx` usa fontes do sistema para builds offline confiáveis.
5. **Convenção de Middleware no Next.js 16.5:**
   - Proteção de rotas implementada em `proxy.ts` (substituindo o antigo `middleware.ts`).
6. **Google Calendar server-side (Fase 4):**
   - OAuth 2.0 sem SDK novo: `fetch` + `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `state` CSRF em cookie `httpOnly`.
   - Apenas o `google_refresh_token` fica em `companies`; o access token é renovado sob demanda e nunca é persistido.
   - A IA só confirma agendamentos quando a empresa tem agenda conectada; sem conexão, coleta preferências e usa `handoff_to_human`.

---

## 6. Estado Atual do Sistema (Fases 1 a 4 Concluídas)

### Funcionalidades Atuais
- **Autenticação:** Login via Supabase Auth (`/auth/login`) e proteção de `/dashboard/*` via `proxy.ts`.
- **Schema SQL + RLS + Seed:**
  - `supabase/migrations/0001_initial_schema.sql`: 9 tabelas (`companies`, `users`, `contacts`, `conversations`, `messages`, `leads`, `ai_settings`, `appointments`, `audit_events`), trigger `update_conversation_on_message()` (atualiza métricas da Fase 1.5 automaticamente) e view `conversation_analytics_summary`.
  - `supabase/migrations/0002_rls_policies.sql`: políticas RLS por `company_id`.
  - `supabase/migrations/0003_phase2_ai_agent.sql`: índice de idempotência por `external_message_id`.
  - `supabase/migrations/0004_security_fixes.sql`: `security_invoker` na view analítica + coluna `ai_settings.is_enabled` (kill switch global, default `false`).
  - `supabase/seed.sql`: seed idempotente de empresa demo, `ai_settings` e vínculo do usuário Auth.
- **Webhook Evolution API (`/api/webhooks/evolution`):**
  - Recebe `messages.upsert` (texto), ignora grupos (`@g.us`), faz upsert de `contacts`, `leads` (`novo_lead`) e `conversations`, e persiste em `messages`.
- **Envio Manual (`/api/messages/send`):**
  - Envia texto via Evolution API (`lib/evolution/client.ts`) e salva `sender_type = "human"`.
- **Caixa de Entrada (`/dashboard/conversations`):**
  - Abre na tela inicial ("Selecione uma conversa"); o chat só abre ao clicar em um contato.
  - Layout 3 colunas responsivo (mobile 1 coluna por vez):
    - Esquerda: lista de contatos com busca, filtros (`Todas`, `Urgentes`, `Aguardando`, `IA`, `Humano`), status e preview.
    - Centro: histórico de mensagens (`contact`, `ai`, `human`, `system`) + `AiControlBanner` com **"Assumir conversa"** / **"Devolver para IA"** e banner de urgência (`notify_human`). O botão de voltar fecha o chat visualmente sem alterar o banco.
    - Direita: perfil do cliente (nome, telefone, estágio CRM, tags, observações, memória de longo prazo e métricas da conversa).
  - **Supabase Realtime:** Atualiza `conversations` (incluindo `INSERT` de novas conversas sem F5) e `messages` em tempo real. Fallback de atualização ao recuperar foco e a cada 15 segundos, além de skeletons no carregamento.
  - **Rascunho assistido:** botão **"Sugerir com IA"** no composer preenche o campo para revisão humana. Nunca envia nem grava em `messages` e funciona com a IA da empresa desligada.
  - **Controle global da IA:** toggle **IA** na sidebar (desktop) e indicador verde/vermelho no item "Configurar IA" (mobile), alterando `ai_settings.is_enabled`.
- **CRM Kanban (`/dashboard/crm`):**
  - 5 colunas (`Novo Lead`, `Qualificado`, `Proposta`, `Fechado`, `Perdido`) com contagem, valor em aberto e valor fechado.
  - Drag-and-drop nativo (HTML5, sem biblioteca nova) no desktop e seletor de estágio no mobile.
  - Cards com contato, telefone, tags, valor estimado e tempo no estágio.
  - Movimentação via `updateLeadStageAction`, com atualização otimista e registro em `audit_events` (`stage_changed`, `actor_type = "human"`).
  - Atualização automática a cada 20s e ao recuperar foco (cobre mudanças feitas pela IA via tool).
  - Atalho **"Conversa"** em cada card abre o contato no Inbox (`/dashboard/conversations?contact=<id>`).
- **Agenda (`/dashboard/agenda`):**
  - Conexão/desconexão do Google Calendar via OAuth (`/api/google/oauth/start` e `/callback`), restrita a `owner`/`admin`.
  - Lista de compromissos futuros da tabela `appointments`, agrupados por dia (fuso `America/Sao_Paulo`), com contato, horário e origem (`IA`/humano).
  - Status visual da conexão, teste de conexão e mensagens de erro amigáveis para credenciais ausentes, autorização negada ou token expirado.
  - Seletor de calendário (quando a conta tem calendários compartilhados com permissão de escrita); o padrão continua sendo `primary`.
- **Conexão WhatsApp (`/dashboard/whatsapp`):**
  - Estado da instância Evolution, geração/exibição do QR Code e polling até a conexão abrir.
  - Atualiza `companies.whatsapp_connected` e o indicador da sidebar; permite desconectar (logout da instância).
- **Visão Operacional (`/dashboard`):**
  - 8 cards de métricas conectados à view `conversation_analytics_summary` (total, IA, humano, urgentes, aguardando resposta, aguardando cliente, handoffs e tempo médio de resposta).
  - **Fila de atenção:** top 5 conversas urgentes ou aguardando resposta, com link para o inbox.

### Colaboradora Digital (Fase 2)
- **Tela `/dashboard/agent`:** persiste `ai_settings` (identidade, tom de voz, catálogo, horários, instruções e `auto_pause_on_urgent`) com modelos prontos por nicho. O kill switch `is_enabled` é controlado pelo toggle global da sidebar.
- **Orquestrador (`lib/gemini/agent.ts`):** acionado pelo webhook quando `agent_enabled === true` **e** `ai_settings.is_enabled === true`.
  - Contexto completo: `ai_settings`, empresa, contato, `long_term_memory`, estágio do lead e últimas 20 mensagens.
  - Modelo padrão `gemini-3.5-flash-lite` (configurável por `GEMINI_MODEL`) com retry curto para 429/5xx.
  - Trava dupla de `agent_enabled`: antes de gerar e antes de enviar.
  - Resposta enviada pela Evolution API e persistida em `messages` com `sender_type = "ai"` e `external_message_id`.
  - Respostas obsoletas são descartadas quando uma mensagem mais nova do cliente chegou durante a geração.
- **Tools:** `save_long_term_memory`, `update_lead_stage`, `handoff_to_human`, `notify_human`, `check_calendar_availability` e `create_appointment` (as duas últimas só quando o Google Calendar está conectado).
- **Idempotência:** o webhook ignora mensagens já persistidas por `external_message_id`, evitando duplicação do eco `fromMe` de envios do painel e da IA.
- **Proteção contra histórico:** mensagens com `messageTimestamp` mais antigo que `EVOLUTION_MAX_MESSAGE_AGE_SECONDS` (padrão 300s) são ignoradas antes de qualquer processamento, evitando respostas da IA a conversas antigas após reconexão do WhatsApp.

### IA Assistiva e Controle do Inbox (Fase 2.5)
- **Rascunho sob demanda:** `lib/gemini/draft.ts` + `generateAiDraftAction` geram texto usando o mesmo contexto do agente, **sem tools, sem envio e sem persistência**. O botão "Sugerir com IA" apenas preenche o composer para revisão.
- **Fechar conversa visualmente:** o header do chat tem botão de voltar que limpa `selectedId` e retorna à tela inicial, sem alterar `status` ou `agent_enabled`.
- **Controle global da IA:** toggle na sidebar grava `ai_settings.is_enabled` em toda a empresa, com indicador verde/vermelho no mobile.
- **Skeletons:** `components/ui/skeleton.tsx`, loading da rota do Inbox e histórico de mensagens.
- **Fallback de atualização:** além do Realtime, a lista e o chat se atualizam ao recuperar foco e a cada 15s.

### Rotas Secundárias
- Nenhum placeholder. `/dashboard/crm`, `/dashboard/agenda` e `/dashboard/whatsapp` estão implementadas.
- `/politica-de-privacidade`: página pública (sem login) com a política LGPD e o detalhamento dos escopos do Google, usada na verificação OAuth.
- `app/error.tsx` e `app/not-found.tsx`: telas de erro e 404 no tema escuro; `loading.tsx` em todas as rotas do dashboard.
- **Polimento visual:** tema escuro fixo com `color-scheme`, scrollbars escuras (WebKit/Firefox), seleção de texto, autofill e `themeColor`, além de foco visível e navegação mobile com área segura.

---

## 7. Regras de Negócio Principais

1. Todo novo contato recebido no WhatsApp cria automaticamente um `contact`, uma `conversation` (`agent_enabled = true`) e um `lead` no estágio `novo_lead`. A resposta automática, porém, só ocorre se a empresa estiver com `ai_settings.is_enabled = true`.
2. Cada alteração entre IA e humano (`toggleAiControlAction`) incrementa `conversations.handoff_count`, grava uma mensagem `system` no histórico e registra um evento em `audit_events` (`handoff_to_human` ou `handoff_to_ai`).
3. Mensagens inseridas em `messages` disparam o trigger `update_conversation_on_message()`, atualizando `waiting_state` (`awaiting_reply` | `awaiting_customer`), contadores (`message_count`, `ai_message_count`, `human_message_count`), `unread_count` e `avg_response_time_seconds`.
4. Quando a tool `notify_human` (Fase 2) for acionada pela IA:
   - Marca `conversations.is_urgent = true`, `escalation_reason` e `escalated_at`.
   - Cria evento `notify_human_urgent` em `audit_events`.
   - Destaca a conversa no topo da caixa de entrada (`ORDER BY is_urgent DESC, last_message_at DESC`).
   - Se `ai_settings.auto_pause_on_urgent = true`, define `agent_enabled = false`.
5. Agendamentos (Fase 4):
   - `create_appointment` só confirma quando a empresa tem `google_refresh_token` e `google_calendar_id`.
   - Antes de criar, a IA consulta `freeBusy` e recusa horários ocupados.
   - O evento é criado no Google Calendar e registrado em `appointments` com `created_by = "ai"`.
   - Sem agenda conectada, a IA coleta preferências e usa `handoff_to_human`; nunca confirma horário.
6. O atalho do card do CRM abre a conversa mais recente do contato no Inbox; não cria conversa nem altera o lead.

---

## 8. Roadmap de Implementação

- **Fase 1 — Fundação & Caixa de Entrada:** ✅ Concluída (Webhook Evolution, Supabase + RLS, `/dashboard/conversations`, controle Assumir/Devolver, Realtime).
- **Fase 1.25 — Estabilização SSR & Build:** ✅ Concluída (`force-dynamic`, `client-time.tsx`, `proxy.ts`, build sem erros).
- **Fase 1.5 — Conversations Analytics:** ✅ Concluída (8 indicadores no `/dashboard` + fila de atenção a partir da view `conversation_analytics_summary`).
- **Fase 2 — Colaboradora Digital (Gemini + Tools):** ✅ Concluída
  - Tela `/dashboard/agent` persistindo em `ai_settings` (com templates por nicho).
  - Orquestrador em `lib/gemini/agent.ts` acionado pelo webhook quando `agent_enabled === true`.
  - Contexto completo: `ai_settings`, `long_term_memory`, estágio do lead, últimas mensagens e trava dupla de `agent_enabled`.
  - Tools nativas: `save_long_term_memory`, `update_lead_stage`, `handoff_to_human` e **`notify_human`**.
- **Fase 2.5 — IA Assistiva & Controle do Inbox:** ✅ Concluída
  - Rascunho "Sugerir com IA" no composer (sem envio automático).
  - Fechar conversa visualmente e tela inicial no Inbox.
  - Toggle global da IA na sidebar + indicador mobile.
  - Skeletons e fallback de atualização do Inbox.
  - Corte de mensagens antigas no webhook (proteção para número pessoal).
- **Fase 3 — CRM Kanban:** ✅ Concluída
  - `/dashboard/crm` com 5 estágios, drag-and-drop nativo no desktop e seletor no mobile.
  - Cards com contato, valor estimado e tempo no estágio; totais em aberto e fechado.
  - `updateLeadStageAction` com RLS, atualização otimista e auditoria `stage_changed`.
  - Atualização periódica para refletir movimentações feitas pela IA.
- **Fase 4 — Agenda (Google Calendar) & WhatsApp:** ✅ Concluída
  - OAuth Google Calendar (`/api/google/oauth/start` + `/callback`) com refresh token em `companies`.
  - Tela `/dashboard/agenda` com status, conectar/desconectar e compromissos futuros.
  - Tools `check_calendar_availability` e `create_appointment` no Gemini.
  - Painel `/dashboard/whatsapp` com QR Code, estado da instância e polling até conectar.
  - Atalho do card do CRM para abrir a conversa no Inbox.
