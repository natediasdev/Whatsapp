"use client";

import { useState, useTransition } from "react";
import { Bot, Check, Loader2, Power, ShieldAlert, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveAiSettingsAction } from "@/app/dashboard/agent/actions";
import type { AiSettings } from "@/lib/types/database";

interface AiSettingsFormProps {
  initialSettings: Partial<AiSettings>;
  companyFallbackName: string;
}

const TONE_OPTIONS = [
  "Acolhedor e profissional",
  "Formal e objetivo",
  "Direto e consultivo",
  "Amigável e descontraído",
];

interface NicheTemplate {
  label: string;
  description: string;
  tone: string;
  services: string;
  hours: string;
  instructions: string;
}

const NICHE_TEMPLATES: Record<string, NicheTemplate> = {
  clinica: {
    label: "Clínica de estética",
    description:
      "Clínica de estética com atendimento humanizado, avaliação personalizada e foco em resultados naturais.",
    tone: "Acolhedor e profissional",
    services:
      "Avaliação Facial: Gratuita | Limpeza de Pele: R$ 180 (50 min) | Peelings: a partir de R$ 220 | Botox: sob avaliação",
    hours: "Segunda a Sexta, 09h às 19h | Sábado, 09h às 13h",
    instructions:
      "Cumprimente pelo nome, explique os serviços com clareza e nunca prometa resultados. Para agendamentos, colete preferência de dia e período e informe que a equipe confirmará a disponibilidade. Encaminhe dúvidas sobre contraindicações para um humano.",
  },
  imobiliaria: {
    label: "Imobiliária",
    description:
      "Imobiliária especializada em venda e locação de imóveis residenciais e comerciais.",
    tone: "Direto e consultivo",
    services:
      "Venda de apartamentos e casas | Locação residencial e comercial | Avaliação de imóveis | Administração de aluguéis",
    hours: "Segunda a Sexta, 08h às 18h | Sábado, 09h às 12h",
    instructions:
      "Qualifique o lead perguntando tipo de imóvel, bairro, faixa de preço e prazo. Nunca confirme disponibilidade sem checar com a equipe. Registre preferências na memória e mova o lead para qualificado quando tiver o contexto completo.",
  },
  advocacia: {
    label: "Escritório de advocacia",
    description:
      "Escritório de advocacia com atendimento consultivo nas áreas cível, trabalhista e empresarial.",
    tone: "Formal e objetivo",
    services:
      "Consultoria jurídica | Ações cíveis | Direito trabalhista | Assessoria empresarial",
    hours: "Segunda a Sexta, 09h às 18h",
    instructions:
      "Não emita pareceres jurídicos nem garanta resultados. Faça perguntas objetivas para entender o caso, registre os fatos principais e encaminhe para um advogado com handoff_to_human. Trate temas sensíveis com discrição.",
  },
  pme: {
    label: "Pequena empresa (genérico)",
    description:
      "Pequena empresa focada em atendimento próximo, agilidade e resolução de dúvidas comerciais.",
    tone: "Amigável e descontraído",
    services:
      "Atendimento comercial | Orçamentos sob medida | Suporte pós-venda",
    hours: "Segunda a Sexta, 09h às 18h",
    instructions:
      "Seja objetiva e simpática. Entenda a necessidade do cliente antes de oferecer uma solução. Não invente prazos ou valores. Encaminhe casos complexos ou reclamações para um humano.",
  },
};

export function AiSettingsForm({
  initialSettings,
  companyFallbackName,
}: AiSettingsFormProps) {
  const [companyDisplayName, setCompanyDisplayName] = useState(
    initialSettings.company_display_name || companyFallbackName
  );
  const [companyDescription, setCompanyDescription] = useState(
    initialSettings.company_description ?? ""
  );
  const [toneOfVoice, setToneOfVoice] = useState(
    initialSettings.tone_of_voice || "Acolhedor e profissional"
  );
  const [servicesCatalog, setServicesCatalog] = useState(
    initialSettings.services_catalog ?? ""
  );
  const [businessHours, setBusinessHours] = useState(
    initialSettings.business_hours ?? ""
  );
  const [systemInstructions, setSystemInstructions] = useState(
    initialSettings.system_instructions ?? ""
  );
  const [autoPauseOnUrgent, setAutoPauseOnUrgent] = useState(
    initialSettings.auto_pause_on_urgent ?? true
  );
  const [isEnabled, setIsEnabled] = useState(initialSettings.is_enabled ?? false);
  const [templateKey, setTemplateKey] = useState("");

  const [isPending, startTransition] = useTransition();
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function handleTemplateChange(key: string) {
    setTemplateKey(key);
    const template = NICHE_TEMPLATES[key];
    if (!template) return;

    setCompanyDescription(template.description);
    setToneOfVoice(template.tone);
    setServicesCatalog(template.services);
    setBusinessHours(template.hours);
    setSystemInstructions(template.instructions);
    setStatusMessage(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      const result = await saveAiSettingsAction({
        company_display_name: companyDisplayName,
        company_description: companyDescription,
        tone_of_voice: toneOfVoice,
        services_catalog: servicesCatalog,
        business_hours: businessHours,
        system_instructions: systemInstructions,
        auto_pause_on_urgent: autoPauseOnUrgent,
        is_enabled: isEnabled,
      });

      if (result.ok) {
        setStatusMessage({
          type: "success",
          text: "Configurações da IA salvas com sucesso.",
        });
      } else {
        setStatusMessage({
          type: "error",
          text: result.error ?? "Erro ao salvar.",
        });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      <Card className={isEnabled ? "border-emerald-500/40" : "border-red-500/40"}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Power
              className={`h-4 w-4 ${
                isEnabled ? "text-emerald-400" : "text-red-400"
              }`}
            />
            Controle da IA
          </CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border accent-emerald-500"
            />
            <div>
              <p className="text-sm font-medium">
                {isEnabled
                  ? "IA ativa para esta empresa"
                  : "IA desligada para esta empresa"}
              </p>
              <p className="text-xs text-muted-foreground">
                Com a IA desligada, nenhuma conversa recebe resposta automática,
                mesmo que esteja com <code>agent_enabled</code> ativo. Ligue
                apenas quando o número estiver dedicado ao atendimento.
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Modelo por nicho
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Preencha os campos com um modelo pronto e ajuste os detalhes da sua
            empresa. O nome da empresa não é alterado.
          </p>
          <select
            value={templateKey}
            onChange={(e) => handleTemplateChange(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Selecione um modelo...</option>
            {Object.entries(NICHE_TEMPLATES).map(([key, template]) => (
              <option key={key} value={key}>
                {template.label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4 text-primary" />
            Identidade da Empresa
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Nome da empresa
            </label>
            <Input
              value={companyDisplayName}
              onChange={(e) => setCompanyDisplayName(e.target.value)}
              placeholder="Ex.: Clínica Bella Estética"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Descrição da empresa
            </label>
            <Textarea
              value={companyDescription}
              onChange={(e) => setCompanyDescription(e.target.value)}
              placeholder="Descreva o que sua empresa faz, diferenciais e público..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Tom de voz
            </label>
            <select
              value={toneOfVoice}
              onChange={(e) => setToneOfVoice(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {TONE_OPTIONS.map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Serviços, Horários e Instruções
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Serviços e valores
            </label>
            <Textarea
              value={servicesCatalog}
              onChange={(e) => setServicesCatalog(e.target.value)}
              placeholder="Ex.: Limpeza de pele: R$ 180 (50 min) | Avaliação: Gratuita"
              rows={4}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Horários de atendimento
            </label>
            <Input
              value={businessHours}
              onChange={(e) => setBusinessHours(e.target.value)}
              placeholder="Ex.: Segunda a Sexta, 09h às 19h | Sábado, 09h às 13h"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Instruções da IA (Regras operacionais)
            </label>
            <Textarea
              value={systemInstructions}
              onChange={(e) => setSystemInstructions(e.target.value)}
              placeholder="Ex.: Sempre cumprimente pelo nome, responda de forma objetiva e nunca invente preços que não estejam listados."
              rows={5}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-red-400" />
            Supervisão Humana (notify_human)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={autoPauseOnUrgent}
              onChange={(e) => setAutoPauseOnUrgent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border accent-emerald-500"
            />
            <div>
              <p className="text-sm font-medium">
                Pausar IA automaticamente ao detectar urgência
              </p>
              <p className="text-xs text-muted-foreground">
                Quando a IA acionar <code>notify_human</code> (reclamação grave,
                cancelamento, ameaça jurídica ou cliente insatisfeito), a
                conversa será marcada como URGENTE e <code>agent_enabled</code>{" "}
                mudará para <code>false</code> até intervenção humana.
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      {statusMessage && (
        <p
          className={`rounded-md border px-3 py-2 text-xs ${
            statusMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
              : "border-destructive/30 bg-destructive/15 text-red-400"
          }`}
        >
          {statusMessage.text}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          Salvar configurações da IA
        </Button>
      </div>
    </form>
  );
}
