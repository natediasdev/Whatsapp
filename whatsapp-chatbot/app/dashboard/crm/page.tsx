import { createClient } from "@/lib/supabase/server";
import { CrmBoard } from "@/components/crm/crm-board";
import type { LeadWithContact } from "@/lib/types/database";

export const dynamic = "force-dynamic";

interface RawLeadRow {
  id: string;
  stage: LeadWithContact["stage"];
  estimated_value: number | null;
  position: number;
  created_at: string;
  updated_at: string;
  contact_id: string;
  company_id: string;
  contact: LeadWithContact["contact"] | LeadWithContact["contact"][];
}

export default async function CrmPage() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("leads")
    .select(
      `
      id,
      company_id,
      contact_id,
      stage,
      estimated_value,
      position,
      created_at,
      updated_at,
      contact:contacts(id, name, phone, tags)
    `
    )
    .order("updated_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Falha ao carregar o CRM:", error);
  }

  const leads: LeadWithContact[] = ((data ?? []) as RawLeadRow[]).map(
    (row) => ({
      ...row,
      contact: Array.isArray(row.contact) ? row.contact[0] ?? null : row.contact,
    })
  );

  return <CrmBoard initialLeads={leads} />;
}
