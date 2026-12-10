import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { runGeminiAgent } from "@/lib/gemini/agent";

export const maxDuration = 60;

interface EvolutionWebhookPayload {
  event?: string;
  instance?: string;
  data?: {
    key?: {
      id?: string;
      remoteJid?: string;
      fromMe?: boolean;
    };
    pushName?: string;
    /** Segundos (ou milissegundos) desde a época, enviado pela Evolution. */
    messageTimestamp?: number | string | null;
    message?: {
      conversation?: string;
      extendedTextMessage?: {
        text?: string;
      };
    };
  };
}

const DEFAULT_MAX_MESSAGE_AGE_SECONDS = 300;

function extractText(data: EvolutionWebhookPayload["data"]): string | null {
  return (
    data?.message?.conversation ??
    data?.message?.extendedTextMessage?.text ??
    null
  );
}

function extractMessageTimestamp(
  data: EvolutionWebhookPayload["data"]
): number | null {
  const raw = data?.messageTimestamp;
  const value = typeof raw === "string" ? Number(raw) : raw;

  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }

  // Evolution pode enviar em segundos ou em milissegundos.
  return value > 1_000_000_000_000
    ? Math.floor(value / 1000)
    : Math.floor(value);
}

function getMaxMessageAgeSeconds(): number {
  const raw = Number(process.env.EVOLUTION_MAX_MESSAGE_AGE_SECONDS);
  return Number.isFinite(raw) && raw > 0
    ? raw
    : DEFAULT_MAX_MESSAGE_AGE_SECONDS;
}

export async function POST(request: Request) {
  try {
    const webhookSecret = process.env.EVOLUTION_WEBHOOK_SECRET;
    if (webhookSecret) {
      const incomingSecret = request.headers.get("x-webhook-secret");
      if (incomingSecret !== webhookSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const payload = (await request.json()) as EvolutionWebhookPayload;

    if (payload.event !== "messages.upsert" || !payload.data?.key?.remoteJid) {
      return NextResponse.json({ ignored: true });
    }

    const remoteJid = payload.data.key.remoteJid;
    // Ignorar grupos na Fase 1
    if (remoteJid.endsWith("@g.us")) {
      return NextResponse.json({ ignored: "group" });
    }

    const text = extractText(payload.data);
    if (!text) {
      return NextResponse.json({ ignored: "no_text" });
    }

    const phone = remoteJid.replace(/@s\.whatsapp\.net$/, "");
    const fromMe = Boolean(payload.data.key.fromMe);
    const externalMessageId = payload.data.key.id ?? null;
    const instanceName = payload.instance;
    const messageTimestamp = extractMessageTimestamp(payload.data);

    if (!instanceName) {
      return NextResponse.json({ error: "Missing instance" }, { status: 400 });
    }

    // Proteção contra histórico antigo: ao reconectar o WhatsApp, a Evolution
    // reenvia mensagens já existentes como `messages.upsert`. Sem este corte, a
    // IA responderia a mensagens antigas (especialmente perigoso em número
    // pessoal) e o histórico poluiria previews/contadores. Vale para mensagens
    // recebidas e para o eco das enviadas.
    if (messageTimestamp) {
      const ageSeconds = Math.floor(Date.now() / 1000) - messageTimestamp;
      const maxAgeSeconds = getMaxMessageAgeSeconds();

      if (ageSeconds > maxAgeSeconds) {
        console.warn("[Evolution Webhook] Mensagem antiga ignorada.", {
          phone,
          fromMe,
          ageSeconds,
          maxAgeSeconds,
        });
        return NextResponse.json({
          ignored: "stale_message",
          ageSeconds,
        });
      }
    }

    const supabase = createAdminClient();

    // 1. Localiza empresa pela instância Evolution
    const { data: company } = await supabase
      .from("companies")
      .select("id, ai_settings(is_enabled)")
      .eq("evolution_instance_name", instanceName)
      .single();

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    // Kill switch global da empresa: sem ele nenhuma resposta automática sai.
    const companySettings = Array.isArray(company.ai_settings)
      ? company.ai_settings[0]
      : company.ai_settings;
    const companyAgentEnabled = companySettings?.is_enabled === true;

    // 2. Idempotência: evita duplicar mensagens já persistidas (inclui o eco
    // fromMe=true das mensagens enviadas pelo painel e pela própria IA).
    if (externalMessageId) {
      const { data: existingMessage } = await supabase
        .from("messages")
        .select("id")
        .eq("company_id", company.id)
        .eq("external_message_id", externalMessageId)
        .limit(1)
        .maybeSingle();

      if (existingMessage) {
        return NextResponse.json({ ignored: "duplicate" });
      }
    }

    // 3. Upsert do contato
    const { data: contact, error: contactError } = await supabase
      .from("contacts")
      .upsert(
        {
          company_id: company.id,
          phone,
          ...(payload.data.pushName && !fromMe
            ? { name: payload.data.pushName }
            : {}),
        },
        { onConflict: "company_id,phone" }
      )
      .select("id")
      .single();

    if (contactError || !contact) {
      throw contactError ?? new Error("Falha ao criar contato");
    }

    // 4. Garante lead inicial no CRM
    await supabase.from("leads").upsert(
      {
        company_id: company.id,
        contact_id: contact.id,
        stage: "novo_lead",
      },
      { onConflict: "company_id,contact_id", ignoreDuplicates: true }
    );

    // 5. Upsert da conversa
    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .upsert(
        {
          company_id: company.id,
          contact_id: contact.id,
        },
        { onConflict: "company_id,contact_id" }
      )
      .select("id, agent_enabled")
      .single();

    if (convError || !conversation) {
      throw convError ?? new Error("Falha ao obter conversa");
    }

    // 6. Salva a mensagem (trigger no PostgreSQL atualiza métricas da Fase 1.5)
    const { data: insertedMessage, error: messageError } = await supabase
      .from("messages")
      .insert({
        company_id: company.id,
        conversation_id: conversation.id,
        sender_type: fromMe ? "human" : "contact",
        content: text,
        external_message_id: externalMessageId,
      })
      .select("id")
      .single();

    if (messageError || !insertedMessage) {
      throw messageError ?? new Error("Falha ao salvar mensagem");
    }

    // 7. Colaboradora Digital: só responde mensagens recebidas com a IA ativa.
    if (!fromMe && conversation.agent_enabled && companyAgentEnabled) {
      try {
        const agentResult = await runGeminiAgent({
          conversationId: conversation.id,
          triggerMessageId: insertedMessage.id,
        });

        return NextResponse.json({
          ok: true,
          conversationId: conversation.id,
          agentEnabled: conversation.agent_enabled,
          agent: agentResult,
        });
      } catch (agentError) {
        // A falha da IA nunca deve fazer a Evolution reenviar o webhook.
        console.error("[Evolution Webhook][Gemini Agent]", agentError);

        return NextResponse.json({
          ok: true,
          conversationId: conversation.id,
          agentEnabled: conversation.agent_enabled,
          agent: { status: "failed", reason: "unexpected_error" },
        });
      }
    }

    return NextResponse.json({
      ok: true,
      conversationId: conversation.id,
      agentEnabled: conversation.agent_enabled,
    });
  } catch (error) {
    console.error("[Evolution Webhook Error]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
