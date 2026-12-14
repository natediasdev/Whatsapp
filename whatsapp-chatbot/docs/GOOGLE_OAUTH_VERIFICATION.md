# Verificação OAuth do Google — AI WORKFORK OS

> Documento de apoio para publicar o app OAuth e passar pela verificação do
> Google. Complementa a seção “Google Calendar” de
> `docs/TECHNICAL_DOCUMENTATION.md`.

## 1. URLs para o formulário de verificação

| Campo | URL |
| :--- | :--- |
| Home page | `https://whatsapp-beta-lyart.vercel.app/auth/login` (ou o domínio próprio, quando existir) |
| Privacy policy | `https://whatsapp-beta-lyart.vercel.app/politica-de-privacidade` |
| Terms of service | opcional; criar antes de enviar se o formulário exigir |
| Authorized domain | domínio próprio verificado no Search Console (ex.: `workfork.com.br`) |

> `vercel.app` serve para testes, mas não é um domínio raiz verificável. Para a
> verificação, o ideal é publicar o app em um domínio próprio
> (ex.: `app.workfork.com.br`) e cadastrá-lo em **Branding → Authorized domains**.

## 2. Escopos e justificativas

O código solicita exatamente estes três escopos:

- `https://www.googleapis.com/auth/calendar.events`
- `https://www.googleapis.com/auth/calendar.events.freebusy`
- `https://www.googleapis.com/auth/calendar.calendarlist.readonly`

### Justificativa em português

**`calendar.events`**
Usado para criar o evento do compromisso confirmado pela empresa ou pela IA,
consultar eventos existentes e remover o evento quando um agendamento é
cancelado. O acesso é restrito aos calendários que a conta conectada pode
editar; não lemos nem alteramos calendários sem permissão.

**`calendar.events.freebusy`**
Usado para consultar intervalos ocupados e livres antes de oferecer um horário
ao cliente final. Sem esse escopo, a IA poderia confirmar horários em conflito.

**`calendar.calendarlist.readonly`**
Usado para listar os calendários em que a conta conectada pode criar eventos,
permitindo que a empresa escolha um calendário compartilhado (por exemplo, o da
recepção) em vez do calendário pessoal. A lista é exibida apenas para
administradores da empresa.

### Justificativa em inglês (para o revisor do Google)

**`calendar.events`**
Used to create the appointment event confirmed by the business or by the AI,
read existing events, and delete the event when an appointment is cancelled.
Access is limited to calendars the connected account can edit.

**`calendar.events.freebusy`**
Used to check busy/free intervals before offering a time slot to the end
customer, preventing double bookings.

**`calendar.calendarlist.readonly`**
Used to list calendars where the connected account can create events, so the
business can select a shared calendar (e.g., the front desk calendar) instead of
a personal one. The list is shown only to company administrators.

### Declarações de uso limitado

- Os dados do Google são usados somente para fornecer as funcionalidades de
  agenda descritas acima.
- Não vendemos dados do Google.
- Não usamos dados do Google para publicidade.
- Não usamos dados do Google para treinar modelos de IA.
- O acesso humano é restrito a casos de suporte autorizado, segurança ou
  obrigação legal.
- O usuário pode revogar o acesso em `myaccount.google.com/permissions` ou
  desconectando a conta em **Agenda → Desconectar Google**.

## 3. Roteiro do vídeo de demonstração

O Google costuma pedir um vídeo de 2 a 3 minutos mostrando o fluxo real. Sugestão:

1. **0:00–0:20 — Contexto**
   - Mostre a home/login e explique em uma frase: “SaaS B2B que atende no
     WhatsApp e agenda compromissos no Google Calendar em nome da empresa.”
2. **0:20–0:50 — Conexão**
   - Entre como `owner`/`admin`, abra **Agenda** e clique em **Conectar Google
     Calendar**.
   - Mostre a tela de consentimento com os três escopos e autorize.
3. **0:50–1:15 — Teste e calendário**
   - Clique em **Testar conexão** (resultado de sucesso).
   - Clique em **Escolher calendário**, mostre a lista de calendários com
     permissão de escrita e selecione um calendário compartilhado.
4. **1:15–2:00 — Uso real**
   - Abra uma conversa de WhatsApp (pode ser um contato de teste), peça um
     horário e mostre a IA consultando a disponibilidade.
   - Mostre a confirmação do agendamento e o evento criado no Google Calendar.
5. **2:00–2:20 — Controle e revogação**
   - Mostre que a conexão é restrita a administradores e que **Desconectar**
     remove o acesso.
   - Reforce: sem venda de dados, sem anúncios, sem treinamento.

> Grave a tela inteira, com o domínio visível. Não use recortes que escondam o
> fluxo de consentimento.

## 4. Checklist antes de enviar

- [ ] App OAuth em **External** com os três escopos em **Data access**
- [ ] Política de privacidade pública e acessível sem login
- [ ] Home page pública descrevendo o produto
- [ ] Domínio próprio verificado no Search Console (recomendado)
- [ ] App name, logo e e-mails de suporte/desenvolvedor preenchidos
- [ ] Redirect URIs exatas em **Clients**
- [ ] `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` na Vercel
- [ ] Teste ponta a ponta em produção
- [ ] Vídeo demonstrativo gravado
- [ ] Justificativas dos escopos coladas no formulário

## 5. Observações

- Em **Testing**, o refresh token expira em ~7 dias. A tela **Agenda** detecta
  isso pelo botão **Testar conexão** e mostra “Conexão expirada”.
- A Google Calendar API é gratuita; a verificação também. Não há cobrança por
  evento criado ou consulta dentro das cotas.
- Se o app for publicado antes da verificação, o aviso “app não verificado”
  continua aparecendo e há limites de usuários. Conclua a verificação antes de
  vender para clientes reais.
