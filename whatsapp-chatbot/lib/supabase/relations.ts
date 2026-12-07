import type { Contact, Lead } from "@/lib/types/database";

interface RawContactWithLead extends Contact {
  lead?: Lead | Lead[] | null;
}

/**
 * O PostgREST devolve o contato com o lead embutido quando usamos
 * `contact:contacts(*, lead:leads(*))` (o lead referencia o contato, não a
 * conversa). Esta função separa os dois e normaliza o formato de embed
 * (objeto ou array) para o tipo `ConversationWithRelations`.
 */
export function splitContactLead(raw: unknown): {
  contact: Contact | null;
  lead: Lead | null;
} {
  const rawContact = (
    Array.isArray(raw) ? raw[0] : raw
  ) as RawContactWithLead | null | undefined;

  if (!rawContact) {
    return { contact: null, lead: null };
  }

  const { lead, ...contact } = rawContact;

  return {
    contact: contact as Contact,
    lead: Array.isArray(lead) ? (lead[0] ?? null) : (lead ?? null),
  };
}
