import { createClient } from "@/lib/supabase/server";
import { ConversationsWorkspace } from "@/components/chat/conversations-workspace";
import type { ConversationWithRelations } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function ConversationsPage() {
  const supabase = await createClient();

  const { data } = await supabase
    .from("conversations")
    .select(
      `
      *,
      contact:contacts(*),
      lead:leads(*)
    `
    )
    .order("is_urgent", { ascending: false })
    .order("last_message_at", { ascending: false })
    .limit(100);

  const initialConversations: ConversationWithRelations[] = (data ?? []).map(
    (row) => {
      const contact = Array.isArray(row.contact) ? row.contact[0] : row.contact;
      const lead = Array.isArray(row.lead) ? row.lead[0] ?? null : row.lead ?? null;
      return {
        ...row,
        contact,
        lead,
      } as ConversationWithRelations;
    }
  );

  return <ConversationsWorkspace initialConversations={initialConversations} />;
}
