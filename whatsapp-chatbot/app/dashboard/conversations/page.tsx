import { createClient } from "@/lib/supabase/server";
import { splitContactLead } from "@/lib/supabase/relations";
import { ConversationsWorkspace } from "@/components/chat/conversations-workspace";
import type {
  ConversationWithRelations,
  Message,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hydrateConversation(row: unknown): ConversationWithRelations {
  const record = row as Record<string, unknown>;
  const { contact, lead } = splitContactLead(record.contact);
  return { ...record, contact, lead } as ConversationWithRelations;
}

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const supabase = await createClient();
  const params = await searchParams;
  const contactParam =
    typeof params.contact === "string" && UUID_PATTERN.test(params.contact)
      ? params.contact
      : null;

  const { data, error } = await supabase
    .from("conversations")
    .select(
      `
      *,
      contact:contacts(*, lead:leads(*))
    `
    )
    .order("is_urgent", { ascending: false })
    .order("last_message_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Falha ao carregar conversas:", error);
  }

  const initialConversations: ConversationWithRelations[] = (data ?? []).map(
    hydrateConversation
  );

  // Atalho vindo do CRM: seleciona a conversa do contato clicado. Se ela não
  // estiver entre as 100 mais recentes, busca especificamente pelo contato.
  let initialSelectedId: string | null = null;

  if (contactParam) {
    const existing = initialConversations.find(
      (conversation) => conversation.contact_id === contactParam
    );

    if (existing) {
      initialSelectedId = existing.id;
    } else {
      const { data: extra } = await supabase
        .from("conversations")
        .select(
          `
          *,
          contact:contacts(*, lead:leads(*))
        `
        )
        .eq("contact_id", contactParam)
        .order("last_message_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (extra) {
        const hydrated = hydrateConversation(extra);
        initialConversations.unshift(hydrated);
        initialSelectedId = hydrated.id;
      }
    }
  }

  let initialMessages: Message[] = [];

  if (initialSelectedId) {
    const { data: messages } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", initialSelectedId)
      .order("created_at", { ascending: true });

    initialMessages = (messages as Message[]) ?? [];
  }

  return (
    <ConversationsWorkspace
      initialConversations={initialConversations}
      initialSelectedId={initialSelectedId}
      initialMessages={initialMessages}
    />
  );
}
