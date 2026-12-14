import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "Política de Privacidade — AI WORKFORK OS",
  description:
    "Como a Workfork trata dados pessoais na plataforma AI WORKFORK OS, incluindo dados do WhatsApp e do Google Calendar.",
};

const LAST_UPDATED = "14 de dezembro de 2026";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card/40">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/auth/login"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            AI WORKFORK OS
          </Link>
          <Link
            href="/auth/login"
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Voltar ao login
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-10">
        <div className="space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">
              Política de Privacidade
            </h1>
            <p className="text-xs text-muted-foreground">
              Última atualização: {LAST_UPDATED}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Esta política explica como a Workfork trata dados pessoais na
            plataforma <strong className="text-foreground">AI WORKFORK OS</strong>,
            um SaaS de atendimento e agendamento pelo WhatsApp com apoio de
            inteligência artificial. Ela também descreve como usamos os dados
            acessados por meio das APIs do Google.
          </p>
        </div>

        <Section title="1. Quem é o controlador">
          <p>
            Para os dados de cadastro, uso da plataforma e segurança, a
            controladora é a <strong className="text-foreground">Workfork</strong>,
            responsável pela operação do AI WORKFORK OS.
          </p>
          <p>
            Para os dados de contatos, conversas e compromissos inseridos pela
            empresa cliente, a <strong className="text-foreground">empresa cliente</strong>{" "}
            é a controladora e a Workfork atua como operadora, tratando esses
            dados conforme as instruções da empresa e esta política.
          </p>
          <p>
            Encarregado de dados (DPO):{" "}
            <a
              href="mailto:privacidade@workfork.com.br"
              className="text-foreground underline-offset-2 hover:underline"
            >
              privacidade@workfork.com.br
            </a>
          </p>
        </Section>

        <Section title="2. Dados que tratamos">
          <Bullets
            items={[
              "Dados de conta e empresa: nome, e-mail, senha (armazenada como hash), empresa, função e preferências.",
              "Dados de contatos e conversas: nome, telefone, mensagens trocadas pelo WhatsApp, tags, observações internas e memória gerada pela IA.",
              "Dados de agenda: compromissos, horários, títulos, descrições e identificadores de eventos do Google Calendar.",
              "Dados de uso e técnicos: registros de acesso, endereço IP, navegador, datas e eventos de erro.",
            ]}
          />
        </Section>

        <Section title="3. Para que usamos os dados">
          <Bullets
            items={[
              "Autenticar usuários e manter a segurança da conta.",
              "Operar o atendimento no WhatsApp, incluindo respostas automáticas, rascunhos assistidos, transbordo para humanos e registro do histórico.",
              "Consultar disponibilidade e criar, alterar ou remover compromissos no Google Calendar.",
              "Organizar leads no CRM, gerar métricas operacionais e melhorar a qualidade do serviço.",
              "Cumprir obrigações legais, prevenir fraudes e responder a solicitações de autoridades.",
            ]}
          />
          <p>
            As bases legais aplicáveis incluem execução de contrato, legítimo
            interesse, cumprimento de obrigação legal e consentimento, conforme
            o caso e a Lei Geral de Proteção de Dados (LGPD).
          </p>
        </Section>

        <Section title="4. Dados do Google (Google Calendar)">
          <p>
            Quando um administrador conecta uma conta Google, solicitamos apenas
            os escopos necessários para a agenda:
          </p>
          <Bullets
            items={[
              "calendar.events: criar, consultar e remover eventos nos calendários que a conta pode editar.",
              "calendar.events.freebusy: consultar horários ocupados e livres para evitar conflitos de agendamento.",
              "calendar.calendarlist.readonly: listar os calendários disponíveis para o seletor de calendário.",
            ]}
          />
          <p>
            O uso desses dados está em conformidade com a{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline-offset-2 hover:underline"
            >
              Política de Dados do Usuário dos Serviços de API do Google
            </a>
            , incluindo os requisitos de Uso Limitado. Não usamos dados do Google
            Calendar para publicidade, não os vendemos e não os usamos para
            treinar modelos de IA.
          </p>
          <p>
            O acesso humano ao conteúdo da agenda é restrito e só ocorre com
            consentimento, para segurança, para cumprir a lei ou para prestar
            suporte solicitado pela empresa. O refresh token fica armazenado no
            servidor e o token de acesso é renovado sob demanda.
          </p>
          <p>
            A empresa pode revogar o acesso a qualquer momento desconectando a
            conta em <strong className="text-foreground">Agenda → Desconectar Google</strong>{" "}
            ou em{" "}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline-offset-2 hover:underline"
            >
              myaccount.google.com/permissions
            </a>
            .
          </p>
        </Section>

        <Section title="5. Compartilhamento">
          <p>
            Não vendemos dados pessoais. Compartilhamos apenas o necessário com
            operadores que ajudam a prestar o serviço:
          </p>
          <Bullets
            items={[
              "Supabase: banco de dados, autenticação e armazenamento.",
              "Vercel: hospedagem da aplicação.",
              "Google: API do Gemini para geração de respostas e Google Calendar para agendamentos.",
              "Evolution API: conexão com a instância de WhatsApp da empresa.",
              "Meta/WhatsApp: entrega e recebimento das mensagens.",
              "Autoridades públicas, quando exigido por lei ou ordem válida.",
            ]}
          />
          <p>
            Os operadores são contratados com obrigações de confidencialidade e
            segurança e só tratam os dados para as finalidades descritas.
          </p>
        </Section>

        <Section title="6. Transferência internacional">
          <p>
            Alguns provedores podem processar dados fora do Brasil. Nesses casos,
            adotamos salvaguardas contratuais e técnicas compatíveis com a LGPD,
            buscando nível de proteção adequado.
          </p>
        </Section>

        <Section title="7. Retenção e exclusão">
          <p>
            Mantemos os dados enquanto a conta estiver ativa e pelo período
            necessário para prestar o serviço, cumprir obrigações legais e
            resolver disputas. Mensagens, memórias e compromissos podem ser
            excluídos pela empresa a qualquer momento. Backups são mantidos por
            período limitado e descartados de forma segura.
          </p>
          <p>
            Ao encerrar a conta, os dados são excluídos ou anonimizados, salvo
            quando a lei exigir retenção.
          </p>
        </Section>

        <Section title="8. Segurança">
          <p>
            Usamos conexões HTTPS, controle de acesso por empresa, políticas de
            segurança no banco (RLS), segredos mantidos apenas no servidor e
            registro de eventos sensíveis. Nenhum sistema é totalmente imune,
            mas trabalhamos para prevenir acessos não autorizados e incidentes.
          </p>
        </Section>

        <Section title="9. Direitos do titular">
          <p>
            Nos termos da LGPD, você pode solicitar confirmação de tratamento,
            acesso, correção, anonimização, portabilidade, eliminação, informação
            sobre compartilhamentos e revogação de consentimento. Para exercer
            esses direitos, envie um e-mail para{" "}
            <a
              href="mailto:privacidade@workfork.com.br"
              className="text-foreground underline-offset-2 hover:underline"
            >
              privacidade@workfork.com.br
            </a>
            . Responderemos no prazo legal. Você também pode contatar a ANPD.
          </p>
        </Section>

        <Section title="10. Cookies">
          <p>
            Usamos apenas cookies essenciais de autenticação e segurança. Não
            utilizamos cookies de publicidade nem rastreadores de terceiros para
            perfilamento comportamental.
          </p>
        </Section>

        <Section title="11. Menores de idade">
          <p>
            A plataforma é destinada a empresas e profissionais. Não é direcionada
            a menores de 18 anos e não coletamos intencionalmente dados de
            crianças ou adolescentes.
          </p>
        </Section>

        <Section title="12. Alterações desta política">
          <p>
            Podemos atualizar esta política para refletir mudanças no produto ou
            na legislação. A data de atualização sempre será exibida no topo.
            Mudanças relevantes serão comunicadas pelos canais da conta.
          </p>
        </Section>

        <Section title="13. Contato">
          <p>
            Dúvidas sobre privacidade ou sobre o uso de dados do Google podem ser
            enviadas para{" "}
            <a
              href="mailto:privacidade@workfork.com.br"
              className="text-foreground underline-offset-2 hover:underline"
            >
              privacidade@workfork.com.br
            </a>
            .
          </p>
        </Section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 px-4 text-[11px] text-muted-foreground">
          <span>© 2026 Workfork — AI WORKFORK OS</span>
          <Link
            href="/auth/login"
            className="transition-colors hover:text-foreground"
          >
            Acessar o painel
          </Link>
        </div>
      </footer>
    </div>
  );
}
