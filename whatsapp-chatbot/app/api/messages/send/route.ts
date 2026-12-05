import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendEvolutionTextMessage } from "@/lib/evolution/client";

const sendSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1).max(4096),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload inválido" },
        { status: 400 }
      );
    }

    const { conversationId, content } = parsed.data;

    const { data: conversation } = await supabase
      .from("conversations")
      .select(
        "id, company_id, contact:contacts(phone), company:companies(evolution_instance_name, evolution_instance_token)"
      )
      .eq("id", conversationId)
      .single();

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversa não encontrada" },
        { status: 404 }
      );
    }

    const contact = Array.isArray(conversation.contact)
      ? conversation.contact[0]
      : conversation.contact;
    const company = Array.isArray(conversation.company)
      ? conversation.company[0]
      : conversation.company;

    let externalMessageId: string | null = null;

    if (company?.evolution_instance_name && contact?.phone) {
      const sent = await sendEvolutionTextMessage({
        instanceName: company.evolution_instance_name,
        apiKey: company.evolution_instance_token,
        phone: contact.phone,
        text: content,
      });
      externalMessageId = sent.externalMessageId;
    }

    const { data: message, error: msgError } = await supabase
      .from("messages")
      .insert({
        company_id: conversation.company_id,
        conversation_id: conversation.id,
        sender_type: "human",
        sender_user_id: user.id,
        content,
        external_message_id: externalMessageId,
      })
      .select("*")
      .single();

    if (msgError) {
      throw msgError;
    }

    return NextResponse.json({ message });
  } catch (error) {
    console.error("[Send Message Error]", error);
    return NextResponse.json(
      { error: "Falha ao enviar mensagem" },
      { status: 500 }
    );
  }
}
