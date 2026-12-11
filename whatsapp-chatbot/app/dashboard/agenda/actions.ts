"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canManageCompanyIntegrations } from "@/lib/auth/access";
import {
  getGoogleCalendarInfo,
  isGoogleCalendarConfigured,
  listGoogleCalendars,
  refreshGoogleAccessToken,
} from "@/lib/google/calendar";

/**
 * Carrega o contexto do usuário e garante que ele pode alterar integrações da
 * empresa. Redireciona para a agenda com um código de feedback quando não pode.
 */
async function requireAgendaManager() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id, role")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    redirect("/dashboard/agenda?google=company_not_found");
  }

  if (!canManageCompanyIntegrations(profile.role)) {
    redirect("/dashboard/agenda?google=forbidden");
  }

  return { supabase, companyId: profile.company_id };
}

/**
 * Remove a conexão com o Google Calendar da empresa. O refresh token deixa de
 * ser usado imediatamente; eventos já criados permanecem na agenda do Google.
 */
export async function disconnectGoogleCalendarAction(): Promise<void> {
  const { supabase, companyId } = await requireAgendaManager();

  const { error } = await supabase
    .from("companies")
    .update({
      google_refresh_token: null,
      google_calendar_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", companyId);

  if (error) {
    console.error("[disconnectGoogleCalendarAction]", error);
    redirect("/dashboard/agenda?google=disconnect_failed");
  }

  revalidatePath("/dashboard/agenda");
  redirect("/dashboard/agenda?google=disconnected");
}

/**
 * Valida a conexão de verdade: renova o access token e consulta o calendário
 * configurado. Detecta token revogado/expirado (modo Testing) sem esperar uma
 * tool da IA falhar no meio de uma conversa.
 */
export async function testGoogleCalendarConnectionAction(): Promise<void> {
  const { supabase, companyId } = await requireAgendaManager();

  if (!isGoogleCalendarConfigured()) {
    redirect("/dashboard/agenda?google=not_configured");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("google_refresh_token, google_calendar_id")
    .eq("id", companyId)
    .maybeSingle();

  if (!company?.google_refresh_token || !company.google_calendar_id) {
    redirect("/dashboard/agenda?google=not_connected");
  }

  let accessToken: string;
  try {
    accessToken = await refreshGoogleAccessToken(company.google_refresh_token);
  } catch (error) {
    console.error("[Google Calendar] Falha ao renovar token no teste", error);
    redirect("/dashboard/agenda?google=test_expired");
  }

  try {
    await getGoogleCalendarInfo({
      accessToken,
      calendarId: company.google_calendar_id,
    });
  } catch (error) {
    console.error("[Google Calendar] Falha ao acessar calendário no teste", error);
    redirect("/dashboard/agenda?google=test_calendar_failed");
  }

  redirect("/dashboard/agenda?google=test_ok");
}

/**
 * Salva o calendário usado pela IA. Só aceita IDs em que a conta conectada
 * realmente pode criar eventos, evitando gravar um calendário inacessível.
 */
export async function selectGoogleCalendarAction(
  formData: FormData
): Promise<void> {
  const { supabase, companyId } = await requireAgendaManager();
  const calendarId = String(formData.get("calendarId") ?? "").trim();

  if (!calendarId || calendarId.length > 1024) {
    redirect("/dashboard/agenda?google=calendar_invalid");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("google_refresh_token")
    .eq("id", companyId)
    .maybeSingle();

  if (!company?.google_refresh_token) {
    redirect("/dashboard/agenda?google=not_connected");
  }

  let accessToken: string;
  try {
    accessToken = await refreshGoogleAccessToken(company.google_refresh_token);
  } catch (error) {
    console.error("[Google Calendar] Falha ao renovar token ao salvar", error);
    redirect("/dashboard/agenda?google=test_expired");
  }

  let calendars: Awaited<ReturnType<typeof listGoogleCalendars>>;
  try {
    calendars = await listGoogleCalendars(accessToken);
  } catch (error) {
    console.error("[Google Calendar] Falha ao listar calendários", error);
    redirect("/dashboard/agenda?google=calendar_list_failed");
  }

  if (!calendars.some((calendar) => calendar.id === calendarId)) {
    redirect("/dashboard/agenda?google=calendar_invalid");
  }

  const { error } = await supabase
    .from("companies")
    .update({
      google_calendar_id: calendarId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", companyId);

  if (error) {
    console.error("[selectGoogleCalendarAction]", error);
    redirect("/dashboard/agenda?google=calendar_save_failed");
  }

  revalidatePath("/dashboard/agenda");
  redirect("/dashboard/agenda?google=calendar_saved");
}
