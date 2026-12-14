# Diário de Desenvolvimento — AI WORKFORK OS

> Registro cronológico de decisões, entregas e pendências. Complementa
> `PROJECT_CONTEXT.md` (produto/roadmap) e `docs/TECHNICAL_DOCUMENTATION.md`
> (arquitetura/fluxos).

---

## 2026-12-10 — Fase 3 concluída e início da Fase 4

### Estado consolidado antes desta sessão

| Fase | Status | Resumo |
| :--- | :--- | :--- |
| 1 — Fundação & Inbox | ✅ | Webhook Evolution, Supabase + RLS, Inbox 3 colunas, Realtime e controle Assumir/Devolver |
| 1.25 — Estabilização SSR | ✅ | `force-dynamic`, `RelativeTime`/`ClockTime`, `proxy.ts`, build offline |
| 1.5 — Analytics | ✅ | 8 cards no `/dashboard` + fila de atenção via `conversation_analytics_summary` |
| 2 — Colaboradora Digital | ✅ | Gemini + tools (`save_long_term_memory`, `update_lead_stage`, `handoff_to_human`, `notify_human`), trava dupla `agent_enabled` |
| 2.5 — IA Assistiva & Inbox | ✅ | Rascunho sem envio, fechar conversa visualmente, toggle global da IA, skeletons, polling, corte de mensagens antigas |
| 3 — CRM Kanban | ✅ | `/dashboard/crm` com 5 estágios, drag-and-drop nativo, seletor mobile, totais, auditoria `stage_changed` |

### Decisões permanentes

- `PROJECT_CONTEXT.md` é a fonte de verdade do produto; não criar arquitetura paralela.
- Nada de microserviços/filas: tudo em Route Handlers e Server Actions do Next.js.
- Multi-tenant sempre via RLS (`company_id = get_user_company_id()`).
- `createAdminClient()` (service role) só em webhook/IA server-side.
- A IA nunca responde sem `conversations.agent_enabled = true` **e** `ai_settings.is_enabled = true`.
- Mensagens com `messageTimestamp` acima de `EVOLUTION_MAX_MESSAGE_AGE_SECONDS` (padrão 300s) são ignoradas pelo webhook — proteção para não responder histórico sincronizado.
- Novas features sem biblioteca nova quando o nativo resolve (ex.: drag-and-drop HTML5).
- Antes de expor o número pessoal em produção: manter `ai_settings.is_enabled = false` no banco e só ligar pelo toggle consciente.

### Fase 3 — arquivos entregues (commit `86fe86c`)

| Arquivo | Papel |
| :--- | :--- |
| `app/dashboard/crm/page.tsx` | Server Component: carrega até 500 leads com `contact:contacts(id, name, phone, tags)` |
| `app/dashboard/crm/actions.ts` | `updateLeadStageAction`: Zod + RLS + update + auditoria `stage_changed` (`source = "crm_kanban"`) |
| `app/dashboard/crm/loading.tsx` | Skeleton das 5 colunas |
| `components/crm/crm-board.tsx` | Kanban client-side: agrupamento, drag-and-drop nativo, seletor mobile, atualização otimista, polling de 20s + foco |
| `lib/types/database.ts` | Tipo `LeadWithContact` |

- Sem migration: `leads.stage`, `estimated_value`, `updated_at` já existiam.
- Query de embed validada direto no Supabase (service role) e no build.
- Validações: `npx tsc --noEmit`, `npm run build` e ESLint dos arquivos novos.

### Produção / infraestrutura (verificações desta sessão)

- Deploy da Fase 2.5 confirmado em produção: webhook retornou `{"ignored":"stale_message","ageSeconds":3601}`.
- Teste local do mesmo payload retornou o mesmo resultado; confirma o corte de mensagens antigas.
- Um 500 visto no primeiro teste era payload malformado do PowerShell (JSON inválido), não bug da rota.
- Supabase da demo: empresa `a141e8a8-01e0-4629-9d7c-9fc683a2f851`; leads atuais todos em `novo_lead` e sem `estimated_value`.

### Próximas entregas acordadas nesta sessão

1. **Atalho CRM → Inbox:** clicar no card do Kanban abre a conversa do contato no `/dashboard/conversations`.
2. **Fase 4 — Agenda (Google Calendar):**
   - OAuth 2.0 server-side (sem SDK novo; `fetch` + `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`).
   - Refresh token e `google_calendar_id` em `companies` (colunas já existem).
   - `/dashboard/agenda` com status de conexão, compromissos futuros e ações de conectar/desconectar.
   - Tools no Gemini: `check_calendar_availability` e `create_appointment`.
3. **Fase 4 — QR Code:** `/dashboard/whatsapp` com estado da instância Evolution, geração/exibição do QR e polling até `open`.

### Pontos de atenção / pendências conhecidas

- `npm run lint` ainda acusa erros pré-existentes de `react-hooks/set-state-in-effect` em `customer-profile-sidebar.tsx` e `client-time.tsx`. `tsc` e `build` passam.
- `leads` não está na publication de Realtime; o CRM usa polling de 20s. Migração futura pode adicionar `leads` à publication.
- Render free hiberna (30–60s) e pode perder eventos; Vercel free pode pausar por inatividade/limite.
- A Fase 4 exige configurar as variáveis do Google no `.env.local` e na Vercel; sem elas a tela mostra aviso e as tools retornam erro amigável.
- O QR Code depende de a instância `workfork-dev` existir na Evolution API.

### Comandos de validação usados

```bash
npx tsc --noEmit
npx eslint app/dashboard/crm components/crm lib/types/database.ts
npm run build
```

---

## 2026-12-10 — Fase 4 e atalho CRM → Inbox (concluído)

### Atalho CRM → Inbox

- Card do Kanban ganhou a ação **"Conversa"** apontando para
  `/dashboard/conversations?contact=<contact_id>`.
- O Inbox resolve o contato para a conversa mais recente, seleciona
  automaticamente e carrega as mensagens no servidor (sem effect de
  hidratação).
- Se a conversa não estiver entre as 100 mais recentes, a página busca
  especificamente pelo contato e a insere no topo.
- Fechar a conversa limpa o parâmetro da URL com `history.replaceState`.

### Google Calendar (Fase 4)

- Rotas: `/api/google/oauth/start` e `/api/google/oauth/callback`.
- `state` CSRF em cookie `httpOnly`, `sameSite=lax`, escopo limitado a
  `/api/google/oauth` e validade de 10 minutos.
- `lib/google/calendar.ts`: refresh do access token, `freeBusy`, criação e
  remoção de eventos, tudo via `fetch` na API REST do Google (sem dependência
  nova).
- `/dashboard/agenda`: status, conectar/desconectar, avisos de erro
  (`connected`, `denied`, `invalid_state`, `not_configured` etc.) e lista de
  compromissos futuros agrupados por dia no fuso `America/Sao_Paulo`.
- Tools: `check_calendar_availability(date, duration_minutes?)` e
  `create_appointment(start_time, duration_minutes?, title?, notes?)`.
- `create_appointment` reconsulta conflitos antes de criar, limita a 180 dias,
  grava `appointments` com `created_by = "ai"` e remove o evento do Google se o
  insert falhar.
- Sem Google conectado, as tools retornam erro orientando o modelo a coletar
  preferências e usar `handoff_to_human`. O prompt muda automaticamente
  conforme `calendarConnected`.

### QR Code (Fase 4)

- `lib/evolution/client.ts` ganhou `getEvolutionConnectionState`,
  `getEvolutionQrCode` e `logoutEvolutionInstance` (timeout de 8s para o free
  tier do Render).
- `/dashboard/whatsapp`: painel client-side com status, botão de gerar QR,
  polling de 6s enquanto o QR está visível e atualização de
  `companies.whatsapp_connected`.
- O QR é exibido em fundo branco (contraste) e o código de pareamento é
  mostrado quando disponível.

### Resultado das validações

- `npx tsc --noEmit` ✅
- `npm run build` ✅ — novas rotas `ƒ /api/google/oauth/start`,
  `ƒ /api/google/oauth/callback`, `ƒ /dashboard/agenda` e
  `ƒ /dashboard/whatsapp`.
- ESLint dos arquivos novos/alterados ✅ (sem erros; apenas os avisos
  pré-existentes do projeto permanecem fora deste escopo).
- Embed `appointments → contacts` validado no Supabase (tabela vazia, mas
  relacionamento respondeu `[]`).
- `companies.google_calendar_id` já vinha como `primary`; a conexão é
  considerada ativa somente quando existe `google_refresh_token`.
- Deploy no `main` verificado em produção: `/api/google/oauth/start`,
  `/dashboard/agenda`, `/dashboard/whatsapp` e `/dashboard/crm` respondem
  `307` para `/auth/login` quando não há sessão (rotas existem e compilam).
- Evolution API estava hibernando no momento do teste (timeout de 25s); por
  isso o painel usa timeout curto (8s), verificação sob demanda e polling só
  enquanto o QR está visível.
- `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` ainda não estavam presentes no
  `.env.local` de desenvolvimento no momento da entrega; a tela mostra o aviso
  de configuração até serem definidos.

### Sem migration

- Nenhuma alteração de schema foi necessária: `companies.google_refresh_token`,
  `companies.google_calendar_id` e a tabela `appointments` já existiam.

### Configuração necessária para ativar em produção

1. Google Cloud Console → OAuth Client (Web application) + Google Calendar API.
2. Redirect URIs:
   - `http://localhost:3000/api/google/oauth/callback`
   - `https://whatsapp-beta-lyart.vercel.app/api/google/oauth/callback`
3. Variáveis na Vercel: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e,
   opcionalmente, `GOOGLE_REDIRECT_URI`.
4. Conectar pela tela `/dashboard/agenda`.
5. Testar o QR em `/dashboard/whatsapp` (a instância `workfork-dev` precisa
   existir na Evolution API).

### Próximos passos sugeridos

- Testar o fluxo OAuth real e um agendamento ponta a ponta pelo WhatsApp.
- Avaliar Realtime em `leads` e `appointments` numa migration futura.
- Polimento: edição manual de agendamento, cancelamento com remoção do evento
  no Google e notificações.
- Revisar os erros pré-existentes de lint (`react-hooks/set-state-in-effect`).

---

## 2026-12-11 — Google Calendar: permissão, seletor de calendário e teste de conexão

### Decisões

- Integrações são configuração da empresa: **conectar, desconectar, testar e escolher calendário** ficam restritos a `owner`/`admin` (`users.role`). `agent` vê o status, mas não altera. Sem sistema novo de roles e sem migration.
- O calendário padrão continua `primary`; o seletor só aparece sob demanda (link **Escolher calendário**) e lista apenas calendários com permissão de escrita (`calendarList?minAccessRole=writer`). Isso cobre o caso de calendário compartilhado da clínica/empresa.
- Reconectar o Google **preserva** o calendário já escolhido (o callback só aplica `primary` quando a coluna está vazia).
- Para desenvolvimento, o app OAuth pode ficar em **Testing** (refresh token expira em ~7 dias). Para clientes reais, é necessário publicar e passar pela verificação do Google. A Calendar API é gratuita.

### Arquivos alterados

| Arquivo | Mudança |
| :--- | :--- |
| `lib/auth/access.ts` | `canManageCompanyIntegrations(role)`: gate `owner`/`admin` |
| `lib/google/calendar.ts` | Escopo `calendar.calendarlist.readonly`, `listGoogleCalendars` e `getGoogleCalendarInfo` |
| `app/dashboard/agenda/actions.ts` | Guard de role em todas as ações; `testGoogleCalendarConnectionAction`; `selectGoogleCalendarAction` |
| `app/dashboard/agenda/page.tsx` | Botões por role, estado de conexão expirada/inacessível, seletor de calendário e feedbacks novos |
| `app/api/google/oauth/start/route.ts` | Bloqueia início do OAuth para `agent` |
| `app/api/google/oauth/callback/route.ts` | Revalida role e preserva `google_calendar_id` existente |
| `PROJECT_CONTEXT.md` | Agenda atualizada com permissão, seletor e teste de conexão |
| `docs/TECHNICAL_DOCUMENTATION.md` | Seção 5.5, árvore de arquivos e setup do Google atualizados |

### Validações

- `npx tsc --noEmit` ✅
- `npx eslint app/dashboard/agenda app/api/google/oauth lib/google/calendar.ts lib/auth/access.ts` ✅
- `npm run build` ✅ — rotas `/dashboard/agenda`, `/api/google/oauth/start` e `/api/google/oauth/callback` compiladas.

### Observações

- Conexões feitas antes desta atualização precisam ser refeitas para conceder o novo escopo de leitura da lista de calendários; a tela orienta a reconectar se a listagem falhar.
- O botão **Testar conexão** cobre a lacuna de status: antes a tela mostrava “Conectado” apenas pela existência do refresh token, mesmo se ele tivesse sido revogado.

---

## 2026-12-14 — Polimento de UI e páginas públicas para a verificação do Google

### Decisões

- Polimento concentrado em `app/globals.css` (tokens e base), sem criar sistema de temas: o app continua com tema escuro fixo no `<html class="dark">`.
- A política de privacidade é uma **rota pública** (`/politica-de-privacidade`), fora do `/dashboard` protegido por `proxy.ts`, e cobre LGPD + escopos do Google Calendar.
- A justificativa dos escopos e o roteiro do vídeo de verificação ficam em `docs/GOOGLE_OAUTH_VERIFICATION.md`, sem duplicar o conteúdo na UI.
- Os skeletons de rota foram adicionados em todas as páginas do dashboard para eliminar o flash de tela vazia.
- Erros de lint de `set-state-in-effect` foram resolvidos: `client-time.tsx` passou a usar `useSyncExternalStore`; a sincronização intencional do perfil do cliente foi documentada com `eslint-disable-next-line`.

### Arquivos alterados

| Arquivo | Mudança |
| :--- | :--- |
| `app/globals.css` | `color-scheme`, scrollbars WebKit/Firefox, `::selection`, autofill escuro, fundo do `html` e cursor de botões |
| `app/layout.tsx` | Metadados, `viewport` (`themeColor`) e classes base do `body` |
| `app/icon.svg` | Favicon da marca (estrela verde) |
| `app/politica-de-privacidade/page.tsx` | Política pública com seções LGPD e detalhamento dos três escopos do Google |
| `app/auth/login/page.tsx` | Link para a política de privacidade e `autoComplete` nos campos |
| `app/error.tsx`, `app/not-found.tsx` | Error boundary e 404 no tema escuro |
| `app/dashboard/{loading,agenda/loading,agent/loading,whatsapp/loading}.tsx` | Skeletons por rota |
| `components/layout/app-sidebar.tsx` | Nav mobile com todos os itens, rótulos curtos, `aria-current` e área segura |
| `app/dashboard/layout.tsx` | Padding inferior da nav mobile com `env(safe-area-inset-bottom)` |
| `components/ui/client-time.tsx` | `useSyncExternalStore` no lugar de `setState` em efeito |
| `components/chat/*` | `aria-current`/`aria-expanded`/`aria-label`, scroll inicial sem animação e estado vazio do histórico |
| `app/dashboard/page.tsx`, `app/dashboard/agenda/page.tsx`, `components/whatsapp/whatsapp-connection-panel.tsx` | CTAs sem `<Button>` dentro de `<Link>`, foco e `role="alert"` |
| `docs/GOOGLE_OAUTH_VERIFICATION.md` | Justificativas PT/EN dos escopos, declarações de uso limitado, roteiro do vídeo e checklist |
| `PROJECT_CONTEXT.md`, `docs/TECHNICAL_DOCUMENTATION.md` | Rotas públicas, estados de UI e referência ao guia de verificação |

### Validações

- `npx tsc --noEmit` ok.
- `npx eslint app components lib` ok (sem os 3 erros anteriores de `react-hooks/set-state-in-effect`).
- `npm run build` ok.

### Pendências

- Opcional: criar uma landing pública em `/` com descrição do produto (hoje `/` redireciona para o login) para reforçar a verificação do Google.
- Publicar em domínio próprio e concluir a verificação OAuth antes de vender para clientes reais.

