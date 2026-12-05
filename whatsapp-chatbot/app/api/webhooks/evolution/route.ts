import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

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
    message?: {
      conversation?: string;
      extendedTextMessage?: {
        text?: string;
      };
    };
  };
}

function extractText(data: EvolutionWebhookPayload["data"]): string | null {
  return (
    data?.message?.conversation ??
    data?.message?.extendedTextMessage?.text ??
    null
  );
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
    const instanceName = payload.instance;

    if (!instanceName) {
      return NextResponse.json({ error: "Missing instance" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // 1. Localiza empresa pela instância Evolution
    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("evolution_instance_name", instanceName)
      .single();

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    // 2. Upsert do contato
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

    // 3. Garante lead inicial no CRM
    await supabase.from("leads").upsert(
      {
        company_id: company.id,
        contact_id: contact.id,
        stage: "novo_lead",
      },
      { onConflict: "company_id,contact_id", ignoreDuplicates: true }
    );

    // 4. Upsert da conversa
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

    // 5. Salva a mensagem (trigger no PostgreSQL atualiza métricas da Fase 1.5)
    await supabase.from("messages").insert({
      company_id: company.id,
      conversation_id: conversation.id,
      sender_type: fromMe ? "human" : "contact",
      content: text,
      external_message_id: payload.data.key.id ?? null,
    });

    // Nota: Na Fase 2, se !fromMe && conversation.agent_enabled === true,
    // o orquestrador Gemini será acionado aqui.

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
