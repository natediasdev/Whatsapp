import type { Metadata, Viewport } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Check,
  KeyRound,
  MessageCircle,
  Plus,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { SiteNav } from "@/components/marketing/site-nav";
import { HandoffDemo } from "@/components/marketing/handoff-demo";
import {
  AgendaPreview,
  AiThreadPreview,
  CalendarSettingsCard,
  CrmPreview,
  InboxPreview,
  MemoryCard,
} from "@/components/marketing/product-previews";
import {
  MARKETING_NAV,
  SALES_WHATSAPP_HREF,
} from "@/lib/marketing";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://whatsapp-beta-lyart.vercel.app";

export const metadata: Metadata = {
  title: "Workfork · Atendimento e agenda no WhatsApp com a equipe no comando",
  description:
    "A IA atende, qualifica e marca horário no WhatsApp. Quando a conversa pede gente, a equipe assume com um clique. Agenda no Google Calendar e CRM no mesmo painel.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Workfork · Atendimento e agenda no WhatsApp",
    description:
      "A IA responde e agenda. A equipe assume quando quiser. Inbox, CRM e Google Calendar no mesmo painel.",
    siteName: "Workfork",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Workfork · Atendimento e agenda no WhatsApp",
    description:
      "A IA responde e agenda. A equipe assume quando quiser. Inbox, CRM e Google Calendar no mesmo painel.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f4f1ea",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Workfork",
      url: siteUrl,
      logo: `${siteUrl}/icon.svg`,
    },
    {
      "@type": "SoftwareApplication",
      name: "AI WORKFORK OS",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      description:
        "Atendimento e agendamento no WhatsApp com IA e controle humano: inbox, CRM, memória do cliente e Google Calendar.",
      url: siteUrl,
    },
  ],
};

const steps = [
  {
    title: "Conecte o WhatsApp",
    detail:
      "O QR code aparece no painel e a conexão fica visível para a equipe, com status em tempo real.",
  },
  {
    title: "Ligue a IA",
    detail:
      "Ela usa o catálogo, os horários e as instruções da empresa. Se faltar informação, chama uma pessoa.",
  },
  {
    title: "Acompanhe e assuma",
    detail:
      "Tudo cai no mesmo inbox. A equipe lê o histórico, assume a conversa e devolve para a IA quando quiser.",
  },
];

const faq = [
  {
    question: "A IA pode responder no meu número pessoal?",
    answer:
      "Só se você conectar o número e ligar a IA para a empresa. Ela começa desligada, e mensagens antigas não disparam resposta.",
  },
  {
    question: "Preciso parar de atender?",
    answer:
      "Não. A IA atende e a equipe acompanha. Você assume a conversa com um clique e devolve quando quiser.",
  },
  {
    question: "Quem pode conectar o Google Calendar?",
    answer:
      "Proprietário e administrador. Quem tem acesso de agente vê o status, mas não conecta, não troca o calendário e não desconecta.",
  },
  {
    question: "Vocês leem meu Gmail?",
    answer:
      "Não. Os escopos pedidos são só de agenda: eventos, horários livres e a lista de calendários com permissão de escrita.",
  },
  {
    question: "Os dados viram treinamento de IA?",
    answer:
      "Não usamos dados do Google nem as conversas da empresa para treinar modelos. O acesso à agenda fica no servidor.",
  },
  {
    question: "Onde os dados ficam?",
    answer:
      "No Supabase, com isolamento por empresa. A aplicação roda na Vercel e o token do Google nunca chega ao navegador.",
  },
];

const security = [
  {
    icon: ShieldCheck,
    title: "Isolamento por empresa",
    detail:
      "Políticas de RLS em cada tabela. Uma empresa nunca enxerga os dados da outra.",
  },
  {
    icon: KeyRound,
    title: "Tokens no servidor",
    detail:
      "O refresh token do Google fica no banco e é renovado sob demanda. O navegador não vê.",
  },
  {
    icon: UserCheck,
    title: "Permissão mínima",
    detail:
      "Conectar, testar e desconectar é restrito a proprietário e administrador da empresa.",
  },
  {
    icon: CalendarCheck,
    title: "Só a agenda do Google",
    detail:
      "Eventos, horários livres e a lista de calendários. Nunca Gmail, Drive ou contatos.",
  },
];

export default function LandingPage() {
  return (
    <div className="marketing-surface flex min-h-svh flex-col bg-paper font-marketing text-ink">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-forest px-4 py-2 text-sm font-medium text-forest-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      <SiteNav />

      <main id="conteudo" className="flex-1">
        {/* Hero */}
        <section aria-labelledby="hero-title" className="bg-paper">
          <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-[1200px] flex-col gap-10 px-5 py-10 sm:px-8 lg:grid lg:grid-cols-12 lg:content-center lg:gap-8 lg:py-14">
            <div className="lg:col-span-5 lg:self-center">
              <h1
                id="hero-title"
                className="max-w-[19ch] font-display text-[clamp(2.55rem,5.2vw,4.4rem)] leading-[0.98] tracking-[-0.02em] text-ink"
              >
                Sua recepção no WhatsApp, com a IA no apoio e a equipe{" "}
                <em className="text-forest">no comando</em>.
              </h1>
              <p className="mt-6 max-w-[46ch] text-base leading-relaxed text-graphite">
                Para clínicas, consultórios e estúdios. A IA responde, qualifica
                e marca horário. Quando a conversa pede gente, ela passa para
                alguém da sua equipe.
              </p>
              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <a
                  href={SALES_WHATSAPP_HREF}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-forest px-5 text-sm font-medium text-forest-ink transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:translate-y-0"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Falar no WhatsApp
                </a>
                <a
                  href="#como-funciona"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line px-5 text-sm font-medium text-ink transition-colors hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  Ver como funciona
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
              <p className="mt-6 flex items-start gap-2 border-t border-line pt-4 text-[12.5px] leading-relaxed text-graphite">
                <span
                  aria-hidden="true"
                  className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-forest"
                />
                A IA começa desligada. Nada é respondido até você ligar para a
                empresa.
              </p>
            </div>

            <div className="min-w-0 lg:col-span-7 lg:self-center">
              <InboxPreview />
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section
          id="como-funciona"
          aria-labelledby="como-funciona-title"
          className="scroll-mt-16 border-t border-line bg-paper"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <h2
                  id="como-funciona-title"
                  className="max-w-[16ch] font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  Três passos até a primeira conversa.
                </h2>
                <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-graphite">
                  Sem trocar de número e sem instalar aplicativo para o cliente.
                  O painel conecta o WhatsApp da empresa e o resto acontece no
                  navegador.
                </p>
              </div>

              <ol className="lg:col-span-7">
                {steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="grid grid-cols-[auto_1fr] gap-5 border-t border-line py-7 last:border-b"
                  >
                    <span
                      className="font-display text-[26px] leading-none text-forest tabular-nums"
                      aria-hidden="true"
                    >
                      {`0${index + 1}`}
                    </span>
                    <div>
                      <h3 className="text-[16px] font-medium">{step.title}</h3>
                      <p className="mt-1.5 max-w-[50ch] text-[15px] leading-relaxed text-graphite">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* O produto */}
        <section
          id="produto"
          aria-labelledby="produto-title"
          className="scroll-mt-16 border-t border-line bg-paper"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
              <div className="lg:col-span-5">
                <h2
                  id="produto-title"
                  className="max-w-[17ch] font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  Ela responde com o que a sua empresa sabe.
                </h2>
                <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-graphite">
                  A IA trabalha com o catálogo de serviços, os horários de
                  atendimento e as instruções que você escreveu. Não inventa
                  preço nem promessa: quando não sabe, transfere.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Consulta a agenda antes de oferecer horário.",
                    "Cria o compromisso no calendário escolhido pela empresa.",
                    "Guarda o que o cliente contou para não repetir pergunta.",
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5 text-[15px] text-ink">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-forest"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="#agenda"
                  className="mt-7 inline-flex min-h-11 items-center gap-1.5 border-b border-ink/30 pb-0.5 text-[13.5px] font-medium text-ink transition-colors hover:border-ink"
                >
                  Ver a agenda em ação
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <AiThreadPreview />
                <div className="mt-3">
                  <MemoryCard />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Controle humano */}
        <section
          id="controle"
          aria-labelledby="controle-title"
          className="scroll-mt-16 border-y border-line bg-paper-deep/60"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 md:py-24">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
              <div className="lg:col-span-7">
                <h2
                  id="controle-title"
                  className="max-w-[18ch] font-display text-[clamp(2rem,4.2vw,3.4rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  A conversa é da sua equipe. Sempre.
                </h2>
              </div>
              <p className="max-w-[46ch] text-base leading-relaxed text-graphite lg:col-span-5">
                Quando o cliente pede uma pessoa, quando o assunto é urgente ou
                quando você quiser, a IA para. O histórico inteiro continua no
                inbox, com o motivo do transbordo registrado.
              </p>
            </div>

            <div className="mt-10 md:mt-14">
              <HandoffDemo />
            </div>

            <p className="mt-10 max-w-[62ch] border-t border-line pt-4 text-[13px] leading-relaxed text-graphite">
              A IA não volta sozinha. Quem devolve a conversa para ela é a
              equipe.
            </p>
          </div>
        </section>

        {/* Agenda */}
        <section
          id="agenda"
          aria-labelledby="agenda-title"
          className="scroll-mt-16 border-b border-line bg-paper"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
              <div className="order-2 min-w-0 lg:order-1 lg:col-span-7">
                <AgendaPreview />
                <div className="mt-3">
                  <CalendarSettingsCard />
                </div>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-5">
                <h2
                  id="agenda-title"
                  className="max-w-[16ch] font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  Horário marcado não vira conflito.
                </h2>
                <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-graphite">
                  Antes de oferecer um horário, a IA confere o que já está
                  ocupado. Quando o cliente confirma, o evento é criado no
                  calendário que a empresa escolheu.
                </p>

                <div className="mt-6 rounded-lg border border-line bg-paper-deep/50 p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-graphite">
                    O que pedimos ao Google
                  </p>
                  <ul className="mt-2.5 space-y-1.5 text-[13px] leading-relaxed text-ink">
                    <li>Eventos: criar, consultar e remover.</li>
                    <li>Horários livres: conferir a disponibilidade.</li>
                    <li>Calendários: listar os que você pode editar.</li>
                  </ul>
                  <p className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-graphite">
                    Nada de Gmail, Drive ou contatos. Só proprietário e
                    administrador conectam, testam ou trocam o calendário.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CRM */}
        <section
          id="crm"
          aria-labelledby="crm-title"
          className="scroll-mt-16 border-b border-line bg-paper"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
              <div className="lg:col-span-5">
                <h2
                  id="crm-title"
                  className="max-w-[16ch] font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  O cliente não volta do zero.
                </h2>
                <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-graphite">
                  Cada conversa vira um contato com histórico, tags e estágio no
                  funil. A IA registra o que importa; a equipe encontra tudo no
                  mesmo lugar.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Memória de longo prazo por cliente.",
                    "Funil com cinco estágios, arrastando no desktop.",
                    "Atalho do card direto para a conversa no inbox.",
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5 text-[15px] text-ink">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-forest"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <CrmPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Segurança */}
        <section
          id="seguranca"
          aria-labelledby="seguranca-title"
          className="scroll-mt-16 bg-night text-forest-ink"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
              <div className="lg:col-span-5">
                <h2
                  id="seguranca-title"
                  className="max-w-[16ch] font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  Isolamento por empresa, permissão por papel.
                </h2>
                <p className="mt-5 max-w-[40ch] text-base leading-relaxed text-forest-ink/70">
                  Cada empresa vê apenas os próprios contatos, conversas e
                  compromissos. As regras ficam no banco, não só na tela.
                </p>
                <Link
                  href="/politica-de-privacidade"
                  className="mt-7 inline-flex min-h-11 items-center gap-1.5 border-b border-forest-ink/30 pb-0.5 text-[13.5px] font-medium text-forest-ink transition-colors hover:border-forest-ink"
                >
                  Ler a política de privacidade
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid gap-x-10 sm:grid-cols-2 lg:col-span-7">
                {security.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="border-t border-night-line py-6"
                    >
                      <Icon
                        className="h-5 w-5 text-jade"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <h3 className="mt-3 text-[15.5px] font-medium">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 max-w-[34ch] text-[14px] leading-relaxed text-forest-ink/70">
                        {item.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Perguntas */}
        <section
          id="perguntas"
          aria-labelledby="perguntas-title"
          className="scroll-mt-16 bg-paper"
        >
          <div className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <h2
                  id="perguntas-title"
                  className="font-display text-[clamp(2rem,4vw,3.3rem)] leading-[1.02] tracking-[-0.02em]"
                >
                  Perguntas diretas.
                </h2>
                <p className="mt-4 max-w-[32ch] text-[15px] leading-relaxed text-graphite">
                  Se ficar alguma dúvida, o WhatsApp do rodapé é o mesmo canal de
                  contato.
                </p>
              </div>

              <div className="lg:col-span-8">
                {faq.map((item) => (
                  <details
                    key={item.question}
                    className="group border-t border-line last:border-b"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <Plus
                        className="h-4 w-4 shrink-0 text-graphite transition-transform group-open:rotate-45"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="max-w-[64ch] pb-5 pr-8 text-[15px] leading-relaxed text-graphite">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Fechamento + rodapé */}
      <footer className="bg-night text-forest-ink">
        <div className="mx-auto w-full max-w-[1200px] px-5 py-20 sm:px-8 md:py-28">
          <h2 className="max-w-[20ch] font-display text-[clamp(2.4rem,5.6vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
            Coloque a IA no atendimento sem tirar a equipe{" "}
            <em className="text-jade">do controle</em>.
          </h2>
          <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-forest-ink/70">
            Conecte o WhatsApp, escreva as instruções da empresa e acompanhe as
            primeiras conversas. O resto você decide.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href={SALES_WHATSAPP_HREF}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-jade px-5 text-sm font-medium text-night transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 focus-visible:ring-offset-night active:translate-y-0"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Falar no WhatsApp
            </a>
            <Link
              href="/auth/login"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-night-line px-5 text-sm font-medium text-forest-ink transition-colors hover:border-forest-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 focus-visible:ring-offset-night"
            >
              Entrar no painel
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-16 grid gap-8 border-t border-night-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-[19px] font-semibold tracking-[-0.04em]">
                workfork<span className="text-jade">.</span>
              </p>
              <p className="mt-2 max-w-[26ch] text-[12.5px] leading-relaxed text-forest-ink/60">
                Atendimento e agenda no WhatsApp para empresas que não querem
                perder o controle da conversa.
              </p>
            </div>

            <nav aria-label="Produto" className="text-[13px]">
              <p className="text-[11px] uppercase tracking-wider text-forest-ink/50">
                Produto
              </p>
              <ul className="mt-3 space-y-2">
                {MARKETING_NAV.slice(0, 4).map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="inline-flex min-h-11 items-center text-forest-ink/80 transition-colors hover:text-forest-ink sm:min-h-0"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Conta e documentos" className="text-[13px]">
              <p className="text-[11px] uppercase tracking-wider text-forest-ink/50">
                Conta
              </p>
              <ul className="mt-3 space-y-2">
                <li>
                  <Link
                    href="/auth/login"
                    className="inline-flex min-h-11 items-center text-forest-ink/80 transition-colors hover:text-forest-ink sm:min-h-0"
                  >
                    Entrar no painel
                  </Link>
                </li>
                <li>
                  <Link
                    href="/politica-de-privacidade"
                    className="inline-flex min-h-11 items-center text-forest-ink/80 transition-colors hover:text-forest-ink sm:min-h-0"
                  >
                    Política de privacidade
                  </Link>
                </li>
              </ul>
            </nav>

            <div className="text-[13px]">
              <p className="text-[11px] uppercase tracking-wider text-forest-ink/50">
                Contato
              </p>
              <ul className="mt-3 space-y-2">
                <li>
                  <a
                    href={SALES_WHATSAPP_HREF}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center text-forest-ink/80 transition-colors hover:text-forest-ink sm:min-h-0"
                  >
                    WhatsApp comercial
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-night-line pt-5 text-[11.5px] text-forest-ink/50 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Workfork · AI WORKFORK OS</p>
            <p>Feito no Brasil. Dados isolados por empresa.</p>
          </div>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </div>
  );
}
