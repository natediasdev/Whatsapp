import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canManageCompanyIntegrations } from "@/lib/auth/access";
import {
  GOOGLE_CALENDAR_SCOPE,
  isGoogleCalendarConfigured,
  resolveGoogleRedirectUri,
} from "@/lib/google/calendar";

export const dynamic = "force-dynamic";

/**
 * Inicia o OAuth do Google Calendar. O `state` fica em cookie httpOnly de
 * curta duração e é validado no callback (proteção CSRF).
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/auth/login", request.url)
    );
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!canManageCompanyIntegrations(profile?.role)) {
    return NextResponse.redirect(
      new URL("/dashboard/agenda?google=forbidden", request.url)
    );
  }

  if (!isGoogleCalendarConfigured()) {
    return NextResponse.redirect(
      new URL("/dashboard/agenda?google=not_configured", request.url)
    );
  }

  const origin = new URL(request.url).origin;
  const redirectUri = resolveGoogleRedirectUri(origin);
  const state = randomUUID();

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", GOOGLE_CALENDAR_SCOPE);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("include_granted_scopes", "true");
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google/oauth",
    maxAge: 600,
  });

  return response;
}
