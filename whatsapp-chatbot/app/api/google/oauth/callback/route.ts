import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canManageCompanyIntegrations } from "@/lib/auth/access";
import {
  DEFAULT_GOOGLE_CALENDAR_ID,
  exchangeGoogleCodeForTokens,
  resolveGoogleRedirectUri,
} from "@/lib/google/calendar";

export const dynamic = "force-dynamic";

function redirectTo(request: NextRequest, query: string) {
  return NextResponse.redirect(
    new URL(`/dashboard/agenda?google=${query}`, request.url)
  );
}

/**
 * Callback do OAuth: valida o state, troca o código por tokens e salva o
 * refresh token na empresa. O access token é sempre renovado sob demanda e
 * nunca é persistido.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);

  if (url.searchParams.get("error")) {
    return redirectTo(request, "denied");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const storedState = request.cookies.get("google_oauth_state")?.value;

  if (!code || !state || !storedState || state !== storedState) {
    return redirectTo(request, "invalid_state");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id, role")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    return redirectTo(request, "company_not_found");
  }

  if (!canManageCompanyIntegrations(profile.role)) {
    return redirectTo(request, "forbidden");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("google_calendar_id")
    .eq("id", profile.company_id)
    .maybeSingle();

  try {
    const origin = new URL(request.url).origin;
    const tokens = await exchangeGoogleCodeForTokens({
      code,
      redirectUri: resolveGoogleRedirectUri(origin),
    });

    const { error } = await supabase
      .from("companies")
      .update({
        google_refresh_token: tokens.refreshToken,
        google_calendar_id:
          company?.google_calendar_id || DEFAULT_GOOGLE_CALENDAR_ID,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.company_id);

    if (error) {
      console.error("[Google OAuth] Falha ao salvar tokens", error);
      return redirectTo(request, "save_failed");
    }
  } catch (error) {
    console.error("[Google OAuth] Falha no callback", error);
    return redirectTo(request, "exchange_failed");
  }

  const response = redirectTo(request, "connected");
  response.cookies.set("google_oauth_state", "", {
    path: "/api/google/oauth",
    maxAge: 0,
  });
  return response;
}
