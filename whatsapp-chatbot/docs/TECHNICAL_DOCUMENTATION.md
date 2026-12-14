# Documentação Técnica — AI WORKFORK OS

Documentação técnica completa para onboarding imediato de desenvolvedores e agentes de engenharia, cobrindo arquitetura, banco de dados, fluxos operacionais, dependências, ambiente e roadmap do **AI WORKFORK OS** (`whatsapp-chatbot`). O histórico de decisões e o estado de cada sessão ficam em [`docs/DEVELOPMENT_LOG.md`](./DEVELOPMENT_LOG.md).

---

## 1. Arquitetura Geral

O **AI WORKFORK OS** utiliza uma arquitetura **monolítica modular** sobre **Next.js 16.5 (App Router)** + **Supabase**, sem microserviços ou filas externas.

### Princípios Arquiteturais
1. **Backend integrado ao Next.js:** Webhooks da Evolution API, envio de mensagens e orquestração da IA rodam em Route Handlers (`/api/*`) e Server Actions (`actions.ts`).
2. **Multi-tenancy via Row Level Security (RLS):** Todas as tabelas de negócio possuem `company_id` e são isoladas no PostgreSQL pela função `get_user_company_id()`.
3. **Admin Client restrito:** `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`) é usado apenas em webhooks e rotinas de IA server-side, nunca em Client Components.
4. **Realtime Nativo com fallback:** O frontend assina `postgres_changes` do Supabase em `conversations` (`INSERT` e `UPDATE`) e `messages` (`INSERT`) para atualização instantânea sem refresh. Como fallback (WebSocket instável/rede móvel), o Inbox também atualiza ao recuperar foco e a cada 15 segundos.
5. **Renderização Dinâmica:** Rotas autenticadas (`/dashboard/*`) usam `export const dynamic = "force-dynamic"`, e componentes de data/hora (`RelativeTime`, `ClockTime`) renderizam apenas após montagem no cliente para evitar erros de prerender e hydration mismatch.

---

## 2. Diagrama do Sistema

```mermaid
flowchart TB
    subgraph Client["Cliente Final"]
        WA["WhatsApp"]
    end

    subgraph External["Integrações Externas"]
        EVO["Evolution API"]
        GEM["Google Gemini (@google/genai)"]
        GCAL["Google Calendar API"]
    end

    subgraph NextApp["Next.js 16.5 App Router (Monólito Modular)"]
        PROXY["proxy.ts\n(Auth Guard /dashboard/*)"]
        WH["POST /api/webhooks/evolution"]
        SEND["POST /api/messages/send"]
        OAUTH["/api/google/oauth/start\n/api/google/oauth/callback"]
        ACTIONS["Server Actions\n(toggleAiControl, resolveUrgency, updateProfile,\nupdateLeadStage, disconnectGoogle, selectCalendar)"]
        AGENT["lib/gemini/agent.ts\n(Fase 2: Orquestrador + Tools)"]
        UI["Dashboard UI\n(React 19 + Shadcn UI + Dark Mode)"]
    end

    subgraph Supa["Supabase"]
        AUTH["Supabase Auth"]
        PG[("PostgreSQL + RLS\n+ Triggers + Views")]
        RT["Supabase Realtime"]
    end

    WA <-->|"Mensagens"| EVO
    EVO -->|"messages.upsert"| WH
    WH -->|"Upsert contact, lead, conv\nInsert message"| PG
    WH -.->|"Se agent_enabled = true (Fase 2)"| AGENT
    AGENT <-->|"Contexto + Tools"| PG
    AGENT <-->|"Function Calling"| GEM
    AGENT <-->|"Agenda / freeBusy"| GCAL
    OAUTH <-->|"OAuth 2.0 + refresh token"| GCAL
    OAUTH -->|"google_refresh_token"| PG
    AGENT -.->|"Envia resposta se agent_enabled = true"| EVO

    UI <-->|"SSR / Auth"| PROXY
    PROXY <--> AUTH
    UI <-->|"WebSockets"| RT
    RT <--> PG
    UI -->|"Ações humanas"| ACTIONS
    ACTIONS --> PG
    UI -->|"Envio manual"| SEND
    SEND --> PG
    SEND --> EVO
```

---

## 3. Estrutura de Pastas

```text
whatsapp-chatbot/
├── app/
│   ├── layout.tsx                        # RootLayout (Dark Mode, metadados e viewport)
│   ├── globals.css                       # Tailwind v4 + tokens + scrollbar/seleção/autofill
│   ├── icon.svg                          # Favicon da marca
│   ├── page.tsx                          # Redireciona "/" -> "/dashboard/conversations"
│   ├── error.tsx                         # Error boundary global (tema escuro)
│   ├── not-found.tsx                     # Página 404 (tema escuro)
│   ├── auth/
│   │   └── login/page.tsx                # Tela de login (Supabase Auth) + link da política
│   ├── politica-de-privacidade/
│   │   └── page.tsx                      # Política pública (LGPD + escopos Google)
│   ├── api/
│   │   ├── webhooks/evolution/route.ts   # Webhook de entrada da Evolution API
│   │   ├── messages/send/route.ts        # Envio manual de mensagens pelo atendente
│   │   └── google/oauth/
│   │       ├── start/route.ts            # Inicia OAuth do Google Calendar (state CSRF)
│   │       └── callback/route.ts         # Troca código por refresh token e salva na empresa
│   └── dashboard/
│       ├── layout.tsx                    # Shell autenticado (Sidebar + Mobile Nav)
│       ├── loading.tsx                   # Skeleton da visão operacional
│       ├── page.tsx                      # Visão operacional (view conversation_analytics_summary)
│       ├── conversations/
│       │   ├── page.tsx                  # Inbox 3 colunas (Server Component)
│       │   ├── loading.tsx               # Skeleton da rota do Inbox
│       │   └── actions.ts                # Server Actions (Assumir/Devolver IA, Urgência, Perfil, Rascunho IA)
│       ├── agent/
│       │   ├── page.tsx                  # Configuração da IA (/dashboard/agent)
│       │   ├── loading.tsx               # Skeleton das configurações da IA
│       │   └── actions.ts                # saveAiSettingsAction
│       ├── crm/
│       │   ├── page.tsx                  # Kanban de leads (Server Component)
│       │   ├── loading.tsx               # Skeleton do Kanban
│       │   └── actions.ts                # updateLeadStageAction (drag-and-drop)
│       ├── agenda/
│       │   ├── page.tsx                  # Agenda + conexão/seletor de calendário Google
│       │   ├── loading.tsx               # Skeleton da agenda
│       │   └── actions.ts                # Conectar/desconectar, testar conexão e escolher calendário
│       └── whatsapp/
│           ├── page.tsx                  # Painel de conexão / QR Code
│           ├── loading.tsx               # Skeleton do painel WhatsApp
│           └── actions.ts                # Estado, QR e logout da instância Evolution
├── components/
│   ├── ui/                               # Primitivos Shadcn UI + client-time.tsx + skeleton.tsx
│   ├── layout/
│   │   └── app-sidebar.tsx               # Navegação desktop + bottom bar mobile + toggle global da IA
│   ├── crm/
│   │   └── crm-board.tsx                 # Kanban client-side (drag-and-drop + seletor mobile)
│   ├── agenda/
│   │   └── agenda-list.tsx               # Compromissos agrupados por dia (fuso de Brasília)
│   ├── whatsapp/
│   │   └── whatsapp-connection-panel.tsx # QR Code, polling de estado e logout
│   └── chat/
│       ├── conversations-workspace.tsx   # Orquestrador cliente + Realtime + fallback periódico
│       ├── conversation-list.tsx         # Coluna esquerda (busca, filtros, badges)
│       ├── ai-control-banner.tsx         # Controle Assumir/Devolver IA + banner Urgente
│       ├── message-thread.tsx            # Histórico de mensagens (com skeleton)
│       ├── chat-composer.tsx             # Envio manual + "Sugerir com IA"
│       └── customer-profile-sidebar.tsx  # Coluna direita (perfil, CRM, memória, analytics)
├── lib/
│   ├── auth/
│   │   └── access.ts                     # Gate owner/admin para integrações da empresa
│   ├── evolution/client.ts               # Cliente HTTP da Evolution API (envio, estado, QR, logout)
│   ├── google/
│   │   └── calendar.ts                   # OAuth/token, freeBusy, calendários e criação/remoção de eventos
│   ├── gemini/
│   │   ├── agent.ts                      # Orquestrador (tools, trava dupla, envio)
│   │   ├── context.ts                    # Carga compartilhada de contexto + buildContents
│   │   ├── generation.ts                 # Modelo, client e retry do Gemini
│   │   ├── draft.ts                      # Rascunho sob demanda (sem tools/envio/persistência)
│   │   ├── prompt.ts                     # System instruction com contexto da empresa/cliente
│   │   └── tools.ts                      # Declarações e execução das tools
│   ├── supabase/
│   │   ├── client.ts                     # Browser client (Realtime / Auth client-side)
│   │   ├── server.ts                     # Server client (SSR / Server Actions)
│   │   └── admin.ts                      # Service Role client (Webhooks / IA)
│   ├── types/database.ts                 # Tipagem TypeScript completa das entidades
│   └── utils.ts                          # Helpers (cn, formatação de data/iniciais)
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql       # Tabelas, índices, trigger e view analítica
│   │   └── 0002_rls_policies.sql         # Função get_user_company_id() e políticas RLS
│   └── seed.sql                          # Seed idempotente para desenvolvimento
├── proxy.ts                              # Middleware de autenticação Next.js 16.5
├── next.config.ts                        # Configuração Turbopack (forceWorkerThreads)
├── components.json                       # Configuração Shadcn UI
├── .env.example                          # Modelo de variáveis de ambiente
├── PROJECT_CONTEXT.md                    # Resumo executivo de contexto do produto
└── docs/
    ├── TECHNICAL_DOCUMENTATION.md        # Este documento
    ├── GOOGLE_OAUTH_VERIFICATION.md      # Justificativas de escopo e roteiro de verificação
    └── DEVELOPMENT_LOG.md                # Diário de decisões, entregas e pendências
```

---

## 4. Entidades do Banco de Dados (Supabase PostgreSQL)

Definidas em `supabase/migrations/0001_initial_schema.sql` e protegidas por RLS em `0002_rls_policies.sql`.

| Tabela | Papel | Colunas-Chave |
| :--- | :--- | :--- |
| **`companies`** | Tenant raiz (empresa cliente) | `id`, `name`, `slug`, `evolution_instance_name`, `evolution_instance_token`, `whatsapp_connected`, `google_refresh_token`, `google_calendar_id` |
| **`users`** | Operadores vinculados a `auth.users` | `id`, `company_id`, `full_name`, `email`, `role` (`owner` \| `admin` \| `agent`) |
| **`contacts`** | Clientes finais no WhatsApp | `id`, `company_id`, `phone`, `name`, `tags` (`TEXT[]`), `notes`, `long_term_memory` — `UNIQUE(company_id, phone)` |
| **`conversations`** | Thread ativa + controle IA + Analytics | `id`, `company_id`, `contact_id`, `agent_enabled` (`BOOLEAN`), `status` (`open` \| `closed` \| `waiting_human`), `assigned_user_id`, `is_urgent`, `escalation_reason`, `escalated_at`, `waiting_state` (`awaiting_reply` \| `awaiting_customer` \| `idle`), `message_count`, `ai_message_count`, `human_message_count`, `handoff_count`, `avg_response_time_seconds` |
| **`messages`** | Histórico de mensagens | `id`, `company_id`, `conversation_id`, `sender_type` (`contact` \| `ai` \| `human` \| `system`), `sender_user_id`, `content`, `media_url`, `external_message_id`, `response_time_seconds` |
| **`leads`** | Card do cliente no CRM Kanban | `id`, `company_id`, `contact_id`, `stage` (`novo_lead` \| `qualificado` \| `proposta` \| `fechado` \| `perdido`), `estimated_value`, `position` — `UNIQUE(company_id, contact_id)` |
| **`ai_settings`** | Configuração da colaboradora digital | `id`, `company_id` (`UNIQUE`), `company_display_name`, `company_description`, `tone_of_voice`, `services_catalog`, `business_hours`, `system_instructions`, `auto_pause_on_urgent`, `is_enabled` (kill switch global, default `false`) |
| **`appointments`** | Compromissos (Google Calendar) | `id`, `company_id`, `contact_id`, `google_event_id`, `title`, `start_time`, `end_time`, `status`, `created_by` (`ai` \| `human`) || **`audit_events`** | Trilha de auditoria (handoffs & urgência) | `id`, `company_id`, `conversation_id`, `actor_type`, `actor_user_id`, `event_type` (`handoff_to_human` \| `handoff_to_ai` \| `notify_human_urgent` \| `urgency_resolved` \| `stage_changed`), `reason`, `metadata` |

### Trigger e View Automáticos
- **Trigger `trg_update_conversation_on_message`:** Executado após cada `INSERT` em `messages`. Atualiza `last_message_preview`, `last_message_at`, `waiting_state`, `unread_count`, contadores de mensagens e `avg_response_time_seconds`.
- **View `conversation_analytics_summary`:** Agrega por `company_id` o total de conversas, ativas, por IA, por humano, urgentes, aguardando resposta/cliente, média global de resposta e total de handoffs.

> **Google Calendar (Fase 4):** apenas o `refresh_token` é persistido em `companies.google_refresh_token`. O access token é renovado sob demanda em `lib/google/calendar.ts` e nunca vai para o banco nem para o cliente.

---

## 5. Fluxos do WhatsApp

### 5.1. Recebimento (WhatsApp → Evolution API → Supabase → UI)
1. Cliente envia mensagem no WhatsApp.
2. Evolution API dispara `POST /api/webhooks/evolution` com evento `messages.upsert`.
3. O handler valida `x-webhook-secret` (se `EVOLUTION_WEBHOOK_SECRET` estiver definido), ignora grupos (`@g.us`), mensagens sem texto e mensagens antigas (idade acima de `EVOLUTION_MAX_MESSAGE_AGE_SECONDS`, padrão 300s). O corte de idade evita que o histórico sincronizado ao reconectar o WhatsApp dispare respostas da IA.
4. Localiza a empresa via `companies.evolution_instance_name = payload.instance`.
5. Faz `upsert` em `contacts`, garante `leads` em `novo_lead` e faz `upsert` em `conversations`.
6. Insere a mensagem em `messages` (`sender_type = "contact"` se `!fromMe`, ou `"human"` se `fromMe`).
7. O Supabase Realtime notifica o frontend (`ConversationsWorkspace`), que insere novas conversas automaticamente na lista e exibe a mensagem no chat.

### 5.2. Controle Humano ("Assumir conversa" / "Devolver para IA")
1. Operador clica em **"Assumir conversa"** em `AiControlBanner`.
2. `toggleAiControlAction(conversationId, false)` atualiza `conversations.agent_enabled = false`, `status = "waiting_human"`, incrementa `handoff_count`, insere mensagem `system` e grava `audit_events` (`handoff_to_human`).
3. Operador responde via `ChatComposer` → `POST /api/messages/send` → `sendEvolutionTextMessage()` → salva em `messages` (`sender_type = "human"`).
4. Ao finalizar, operador clica em **"Devolver para IA"** (`agent_enabled = true`, `status = "open"`, evento `handoff_to_ai`).

### 5.3. Experiência do Inbox (Fase 2.5)
- A rota `/dashboard/conversations` abre na tela inicial ("Selecione uma conversa"); a seleção só acontece ao clicar.
- O botão de voltar (seta) no header fecha o chat visualmente (`selectedId = null`), sem alterar `status` ou `agent_enabled` no banco.
- O toggle **IA** da sidebar altera `ai_settings.is_enabled` para toda a empresa, com indicador verde/vermelho também no mobile.
- O botão **"Sugerir com IA"** no composer gera um rascunho apenas para revisão. Não envia, não grava em `messages` e não usa tools; funciona mesmo com a IA da empresa desligada.

### 5.4. CRM Kanban (`/dashboard/crm`)
- A página carrega até 500 `leads` com o contato embutido (`contact:contacts(id, name, phone, tags)`), ordenados por `updated_at`.
- O board agrupa em 5 colunas: `novo_lead`, `qualificado`, `proposta`, `fechado` e `perdido`.
- Desktop: arrastar o card (`HTML5 drag-and-drop`) e soltar na coluna. Mobile: seletor de estágio no rodapé do card.
- `updateLeadStageAction({ leadId, stage })` valida com Zod, confirma o lead via RLS, atualiza `leads.stage`/`updated_at` e insere `audit_events` (`stage_changed`, `actor_type = "human"`, `source = "crm_kanban"`).
- A UI aplica atualização otimista e reverte em caso de erro.
- Sem Realtime dedicado em `leads`: o board atualiza ao recuperar foco e a cada 20 segundos, refletindo também mudanças feitas pela tool `update_lead_stage` da IA.
- Totais exibidos: quantidade de leads, valor em aberto (novo/qualificado/proposta) e valor fechado.
- Cada card tem o atalho **"Conversa"**, que abre `/dashboard/conversations?contact=<contact_id>`. O Inbox seleciona a conversa mais recente do contato e carrega as mensagens no servidor.

### 5.5. Agenda (`/dashboard/agenda`)
- OAuth: o botão **Conectar Google Calendar** abre `/api/google/oauth/start`, que gera um `state` em cookie `httpOnly` e redireciona ao consentimento do Google.
- O callback (`/api/google/oauth/callback`) valida o `state`, troca o código por tokens e grava `google_refresh_token` + `google_calendar_id` (`primary`) em `companies`. Reconexões preservam o calendário já escolhido.
- A tela lista `appointments` futuros (até 100) com contato, agrupados por dia no fuso `America/Sao_Paulo`, e mostra o status da conexão.
- **Permissão:** conectar, desconectar, escolher calendário e testar a conexão são restritos a `owner`/`admin` (`users.role`). `agent` vê o status, mas não altera a integração (`lib/auth/access.ts`).
- **Testar conexão** renova o access token e consulta o calendário configurado. Se o token foi revogado (ou expirou no modo *Testing*), a tela mostra **Conexão expirada**; se o calendário está inacessível, mostra **Calendário inacessível**.
- **Escolher calendário** lista apenas calendários em que a conta conectada pode criar eventos (`calendarList?minAccessRole=writer`), permitindo usar um calendário compartilhado da empresa. O ID escolhido é salvo em `companies.google_calendar_id` e usado automaticamente pelas tools.
- **Desconectar** limpa os tokens da empresa; eventos já criados permanecem na agenda do Google.
- Se as credenciais não estiverem configuradas, a tela mostra aviso e as tools de agenda retornam erro amigável.

### 5.6. Conexão WhatsApp (`/dashboard/whatsapp`)
- A página consulta o estado da instância (`GET /instance/connectionState/{instance}`) e exibe Conectado/Desconectado.
- **Gerar QR Code** chama `GET /instance/connect/{instance}` e mostra o `base64` em um painel branco.
- Enquanto o QR está visível, o cliente faz polling de 6s; quando o estado vira `open`, o QR é removido, `companies.whatsapp_connected` é atualizado e a sidebar reflete a conexão.
- **Desconectar** executa `DELETE /instance/logout/{instance}` e marca `whatsapp_connected = false`.

### 5.7. Páginas públicas e estados de UI
- `/politica-de-privacidade` é pública (fora do `/dashboard` protegido por `proxy.ts`), descreve o tratamento de dados pela LGPD e lista os três escopos do Google Calendar usados na agenda.
- `/auth/login` traz o link para a política; a página de login é o ponto de entrada público para a verificação OAuth.
- `app/error.tsx` e `app/not-found.tsx` cobrem erros e 404 no tema escuro; cada rota do dashboard tem `loading.tsx` com skeleton próprio.
- Tema escuro fixo no `<html class="dark">` com `color-scheme: dark`, scrollbars escuras (WebKit e Firefox), `::selection`, autofill escuro e `viewport.themeColor`. Detalhes em `app/globals.css`.

---

## 6. Fluxos da IA (Fases 2 e 4)

```mermaid
sequenceDiagram
    participant C as Cliente (WhatsApp)
    participant WH as /api/webhooks/evolution
    participant DB as Supabase
    participant AI as Gemini Agent (lib/gemini/agent.ts)
    participant EVO as Evolution API

    C->>WH: Envia mensagem
    WH->>DB: Salva mensagem + checa ai_settings.is_enabled
    alt is_enabled == false (kill switch da empresa)
        WH-->>C: Não responde (IA desligada na empresa)
    else is_enabled == true
        WH->>DB: Checa conversations.agent_enabled
        alt agent_enabled == false
            WH-->>C: Não responde (aguarda humano)
        else agent_enabled == true
            WH->>AI: Carrega ai_settings + memória + CRM + últimas 20 msgs
            AI->>AI: Executa Gemini + Function Calling (Tools)
            AI->>DB: Re-checa agent_enabled e is_enabled
            alt Humano assumiu ou empresa desligou a IA
                AI-->>WH: Descarta resposta da IA
            else Continua liberado
                AI->>DB: Salva mensagem (sender_type = "ai")
                AI->>EVO: Envia resposta no WhatsApp
            end
        end
    end
```

### Tools Implementadas na Colaboradora Digital
- `save_long_term_memory(fact)`: Atualiza `contacts.long_term_memory`.
- `update_lead_stage(stage, estimated_value)`: Move o lead no CRM (`leads.stage`) e registra `stage_changed`.
- `handoff_to_human(reason)`: Pausa a IA (`agent_enabled = false`) quando o cliente pede atendimento humano.
- `notify_human(reason)`: Para situações críticas (cancelamento, reclamação grave, ameaça jurídica, financeiro complexo, cliente insatisfeito):
  1. Marca `conversations.is_urgent = true`, `escalation_reason` e `escalated_at`.
  2. Cria evento `notify_human_urgent` em `audit_events`.
  3. Destaca a conversa no topo da lista no Inbox.
  4. Se `ai_settings.auto_pause_on_urgent = true`, define `agent_enabled = false`.
- O modelo padrão é `gemini-3.5-flash-lite` (configurável por `GEMINI_MODEL`), com retry curto para erros 429/5xx.
- `check_calendar_availability(date, duration_minutes?)`: consulta `freeBusy` no Google e devolve horários livres (janela padrão 09:00–18:00) e intervalos ocupados.
- `create_appointment(start_time, duration_minutes?, title?, notes?)`: valida futuro/limite de 180 dias, reconsulta conflitos, cria o evento no Google e registra em `appointments` (`created_by = "ai"`).
  - Sem `google_refresh_token`/`google_calendar_id` ou em falha do Google, a tool devolve erro e orienta o modelo a coletar preferências e usar `handoff_to_human` — nunca confirmar horário.

### Rascunho Assistido (Fase 2.5)
- `lib/gemini/context.ts` carrega empresa, contato, `ai_settings`, lead e últimas 20 mensagens (compartilhado entre agente e rascunho).
- `lib/gemini/generation.ts` centraliza modelo, client e retry.
- `lib/gemini/draft.ts` gera o texto com o mesmo `buildSystemPrompt`, **sem tools e sem tools loop**, e devolve apenas o texto.
- `generateAiDraftAction` valida a sessão/empresa via RLS e chama o rascunho. Nada é enviado nem persistido.

---

## 7. Dependências (`package.json`)

### Produção
- `next`: `16.5.0`
- `react`: `19.3.1` / `react-dom`: `19.3.1`
- `@supabase/supabase-js`: `^2.120.0`
- `@supabase/ssr`: `^0.12.7`
- `@google/genai`: `^3.7.0`
- `lucide-react`: `^1.88.0`
- `zod`: `^4.6.7`

### Desenvolvimento
- `typescript`: `^5`
- `@tailwindcss/turbopack`: `4.3.3` / `tailwindcss`: `4.3.3`
- `eslint`: `^10` / `eslint-config-next`: `16.5.0`
- `@types/node`: `^20`, `@types/react`: `^19`, `@types/react-dom`: `^19`

---

## 8. Variáveis de Ambiente (`.env.example`)

| Variável | Obrigatória | Uso |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sim | Chave pública anônima (SSR e browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Chave administrativa (apenas webhook/IA server-side) |
| `EVOLUTION_API_URL` | Sim | URL base da instância Evolution API |
| `EVOLUTION_API_KEY` | Sim | API Key global da Evolution API |
| `EVOLUTION_WEBHOOK_SECRET` | Não | Segredo opcional validado no header `x-webhook-secret` |
| `GEMINI_API_KEY` | Sim | Chave da API do Google Gemini (`@google/genai`) |
| `GEMINI_MODEL` | Não | Modelo Gemini (padrão: `gemini-3.5-flash-lite`) |
| `EVOLUTION_MAX_MESSAGE_AGE_SECONDS` | Não | Idade máxima (segundos) de mensagem aceita pelo webhook; padrão `300`. Evita responder histórico antigo ao reconectar |
| `GOOGLE_CLIENT_ID` | Fase 4 | Client ID OAuth do Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Fase 4 | Client Secret OAuth do Google Cloud Console |
| `GOOGLE_REDIRECT_URI` | Não | URL de callback autorizada; sem ela, usa `<origin>/api/google/oauth/callback` |

---

## 9. Roadmap Atualizado

- **Fase 1 — Fundação & Caixa de Entrada:** ✅ Concluída (Migrations, RLS, Seed, Webhook Evolution, Envio Manual, `/dashboard/conversations` com Realtime e controle Assumir/Devolver).
- **Fase 1.25 — Estabilização SSR & Build:** ✅ Concluída (`force-dynamic`, `RelativeTime`/`ClockTime`, `proxy.ts`, `forceWorkerThreads`).
- **Fase 1.5 — Conversations Analytics:** ✅ Concluída (8 indicadores no `/dashboard` + fila de atenção).
- **Fase 2 — Colaboradora Digital (Gemini + Tools):** ✅ Concluída (Tela `/dashboard/agent`, `lib/gemini/agent.ts`, trava dupla `agent_enabled`, `save_long_term_memory`, `update_lead_stage`, `handoff_to_human`, **`notify_human`**).
- **Fase 2.5 — IA Assistiva & Controle do Inbox:** ✅ Concluída (rascunho sob demanda sem envio, fechar conversa visualmente, toggle global da IA na sidebar, skeletons e fallback de atualização do Inbox, corte de mensagens antigas no webhook).
- **Fase 3 — CRM Kanban:** ✅ Concluída (`/dashboard/crm` com 5 estágios, drag-and-drop nativo, seletor mobile, totais e auditoria `stage_changed`).
- **Fase 4 — Agenda (Google Calendar) & WhatsApp:** ✅ Concluída (OAuth server-side, `/dashboard/agenda`, tools `check_calendar_availability`/`create_appointment`, painel de QR em `/dashboard/whatsapp` e atalho CRM → Inbox).

---

## 10. Setup Local Rápido

```bash
cd whatsapp-chatbot
cp .env.example .env.local
# Preencha .env.local e execute no SQL Editor do Supabase:
# 1. supabase/migrations/0001_initial_schema.sql
# 2. supabase/migrations/0002_rls_policies.sql
# 3. supabase/migrations/0003_phase2_ai_agent.sql
# 4. supabase/migrations/0004_security_fixes.sql
# 5. Crie um usuário em Authentication -> Users
# 6. supabase/seed.sql
npm run dev
```

### Google Calendar (Fase 4)

1. No Google Cloud Console, crie um OAuth Client do tipo **Web application**.
2. Habilite a **Google Calendar API**.
3. Adicione como URI de redirecionamento autorizado:
   - `http://localhost:3000/api/google/oauth/callback`
   - `https://<seu-dominio>/api/google/oauth/callback`
4. Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (e `GOOGLE_REDIRECT_URI` se quiser fixar a URL).
5. Abra `/dashboard/agenda` e clique em **Conectar Google Calendar**.
6. Se o app OAuth estiver em modo *Testing*, adicione os e-mails de teste e lembre que o refresh token expira em ~7 dias.
7. Para vender a clientes reais, publique o app OAuth e conclua a verificação do Google para os escopos de calendário. A política pública fica em `/politica-de-privacidade` e as justificativas dos escopos + roteiro do vídeo estão em `docs/GOOGLE_OAUTH_VERIFICATION.md`. Em produção o refresh token não expira por tempo.
8. A Google Calendar API é gratuita; não há cobrança por evento criado ou consulta (existem cotas generosas por projeto/usuário).
