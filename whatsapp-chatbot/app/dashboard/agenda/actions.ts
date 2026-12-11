"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Remove a conexão com o Google Calendar da empresa. O refresh token deixa de
 * ser usado imediatamente; eventos já criados permanecem na agenda do Google.
 */
export async function disconnectGoogleCalendarAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    redirect("/dashboard/agenda?google=company_not_found");
  }

  const { error } = await supabase
    .from("companies")
    .update({
      google_refresh_token: null,
      google_calendar_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.company_id);

  if (error) {
    console.error("[disconnectGoogleCalendarAction]", error);
    redirect("/dashboard/agenda?google=disconnect_failed");
  }

  revalidatePath("/dashboard/agenda");
  redirect("/dashboard/agenda?google=disconnected");
}
