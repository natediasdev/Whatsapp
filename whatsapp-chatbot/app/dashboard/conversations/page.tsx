import { createClient } from "@/lib/supabase/server";
import { splitContactLead } from "@/lib/supabase/relations";
import { ConversationsWorkspace } from "@/components/chat/conversations-workspace";
import type { ConversationWithRelations } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function ConversationsPage() {
  const supabase = await createClient();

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
    (row) => {
      const { contact, lead } = splitContactLead(row.contact);
      return {
        ...row,
        contact,
        lead,
      } as ConversationWithRelations;
    }
  );

  return <ConversationsWorkspace initialConversations={initialConversations} />;
}
