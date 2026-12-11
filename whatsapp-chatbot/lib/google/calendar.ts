const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API_URL = "https://www.googleapis.com/calendar/v3";

export const GOOGLE_CALENDAR_TIME_ZONE = "America/Sao_Paulo";
export const GOOGLE_CALENDAR_SCOPE =
  "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.events.freebusy https://www.googleapis.com/auth/calendar.calendarlist.readonly";
export const DEFAULT_GOOGLE_CALENDAR_ID = "primary";

const GOOGLE_REQUEST_TIMEOUT_MS = 8000;

export interface GoogleBusyInterval {
  start: string;
  end: string;
}

export interface GoogleCalendarEvent {
  id: string;
  htmlLink: string | null;
  start: string | null;
  end: string | null;
}

export interface GoogleCalendarEntry {
  id: string;
  summary: string;
  primary: boolean;
  accessRole: string;
}

export interface GoogleCalendarInfo {
  id: string;
  summary: string;
  timeZone: string | null;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface FreeBusyResponse {
  calendars?: Record<
    string,
    {
      busy?: Array<{ start?: string; end?: string }>;
      errors?: Array<{ reason?: string }>;
    }
  >;
  error?: { message?: string };
}

interface CalendarEventResponse {
  id?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  error?: { message?: string };
}

interface CalendarListResponse {
  items?: Array<{
    id?: string;
    summary?: string;
    primary?: boolean;
    accessRole?: string;
    deleted?: boolean;
  }>;
  error?: { message?: string };
}

interface CalendarInfoResponse {
  id?: string;
  summary?: string;
  timeZone?: string;
  error?: { message?: string };
}

export function isGoogleCalendarConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
}

/**
 * Redirect URI usado no OAuth. Prefira configurar `GOOGLE_REDIRECT_URI` em
 * produção; sem ela, deriva do origin da requisição.
 */
export function resolveGoogleRedirectUri(origin: string): string {
  const configured = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${origin.replace(/\/$/, "")}/api/google/oauth/callback`;
}

function getClientCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configurados.");
  }

  return { clientId, clientSecret };
}

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Resposta inválida do Google (${response.status}).`);
  }
}

function tokenErrorMessage(data: TokenResponse): string {
  return (
    data.error_description ||
    data.error ||
    "Falha ao obter token de acesso do Google."
  );
}

export async function exchangeGoogleCodeForTokens(input: {
  code: string;
  redirectUri: string;
}): Promise<{ refreshToken: string; accessToken: string }> {
  const { clientId, clientSecret } = getClientCredentials();

  const response = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = await parseJson<TokenResponse>(response);

  if (!response.ok || !data.access_token) {
    throw new Error(tokenErrorMessage(data));
  }

  if (!data.refresh_token) {
    throw new Error(
      "O Google não retornou refresh token. Revogue o acesso e conecte novamente."
    );
  }

  return {
    refreshToken: data.refresh_token,
    accessToken: data.access_token,
  };
}

export async function refreshGoogleAccessToken(
  refreshToken: string
): Promise<string> {
  const { clientId, clientSecret } = getClientCredentials();

  const response = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  const data = await parseJson<TokenResponse>(response);

  if (!response.ok || !data.access_token) {
    throw new Error(tokenErrorMessage(data));
  }

  return data.access_token;
}

function calendarPath(calendarId: string): string {
  return encodeURIComponent(calendarId || DEFAULT_GOOGLE_CALENDAR_ID);
}

/**
 * Lista os calendários em que a conta conectada pode criar eventos (writer ou
 * owner). Usado no seletor de calendário da agenda — calendários somente
 * leitura ficam de fora.
 */
export async function listGoogleCalendars(
  accessToken: string
): Promise<GoogleCalendarEntry[]> {
  const response = await fetch(
    `${CALENDAR_API_URL}/users/me/calendarList?minAccessRole=writer&maxResults=250`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS),
    }
  );

  const data = await parseJson<CalendarListResponse>(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message ?? "Falha ao listar os calendários do Google."
    );
  }

  return (data.items ?? [])
    .filter((item) => Boolean(item.id) && !item.deleted)
    .map((item) => ({
      id: item.id as string,
      summary: item.summary || (item.id as string),
      primary: Boolean(item.primary),
      accessRole: item.accessRole ?? "writer",
    }));
}

/** Lê os metadados do calendário; valida token e acesso numa só chamada. */
export async function getGoogleCalendarInfo(input: {
  accessToken: string;
  calendarId: string;
}): Promise<GoogleCalendarInfo> {
  const response = await fetch(
    `${CALENDAR_API_URL}/calendars/${calendarPath(input.calendarId)}?fields=id,summary,timeZone`,
    {
      headers: { Authorization: `Bearer ${input.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS),
    }
  );

  const data = await parseJson<CalendarInfoResponse>(response);

  if (!response.ok || !data.id) {
    throw new Error(
      data.error?.message ?? "Falha ao acessar o calendário do Google."
    );
  }

  return {
    id: data.id,
    summary: data.summary ?? data.id,
    timeZone: data.timeZone ?? null,
  };
}

/** Consulta os intervalos ocupados (freeBusy) da agenda no período. */
export async function getGoogleCalendarBusyIntervals(input: {
  accessToken: string;
  calendarId: string;
  timeMin: string;
  timeMax: string;
}): Promise<GoogleBusyInterval[]> {
  const response = await fetch(`${CALENDAR_API_URL}/freeBusy`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: input.timeMin,
      timeMax: input.timeMax,
      timeZone: GOOGLE_CALENDAR_TIME_ZONE,
      items: [{ id: input.calendarId || DEFAULT_GOOGLE_CALENDAR_ID }],
    }),
  });

  const data = await parseJson<FreeBusyResponse>(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message ?? "Falha ao consultar a disponibilidade da agenda."
    );
  }

  const calendar =
    data.calendars?.[input.calendarId || DEFAULT_GOOGLE_CALENDAR_ID];

  return (calendar?.busy ?? [])
    .map((interval) => ({
      start: interval.start ?? "",
      end: interval.end ?? "",
    }))
    .filter((interval) => interval.start && interval.end);
}

/** Cria um evento na agenda do Google. */
export async function createGoogleCalendarEvent(input: {
  accessToken: string;
  calendarId: string;
  title: string;
  description?: string | null;
  startTime: string;
  endTime: string;
}): Promise<GoogleCalendarEvent> {
  const response = await fetch(
    `${CALENDAR_API_URL}/calendars/${calendarPath(input.calendarId)}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: input.title,
        description: input.description ?? undefined,
        start: {
          dateTime: input.startTime,
          timeZone: GOOGLE_CALENDAR_TIME_ZONE,
        },
        end: {
          dateTime: input.endTime,
          timeZone: GOOGLE_CALENDAR_TIME_ZONE,
        },
      }),
    }
  );

  const data = await parseJson<CalendarEventResponse>(response);

  if (!response.ok || !data.id) {
    throw new Error(
      data.error?.message ?? "Falha ao criar o evento no Google Calendar."
    );
  }

  return {
    id: data.id,
    htmlLink: data.htmlLink ?? null,
    start: data.start?.dateTime ?? data.start?.date ?? null,
    end: data.end?.dateTime ?? data.end?.date ?? null,
  };
}

/** Remove um evento da agenda do Google (usado ao cancelar um agendamento). */
export async function deleteGoogleCalendarEvent(input: {
  accessToken: string;
  calendarId: string;
  eventId: string;
}): Promise<void> {
  const response = await fetch(
    `${CALENDAR_API_URL}/calendars/${calendarPath(input.calendarId)}/events/${encodeURIComponent(input.eventId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${input.accessToken}` },
    }
  );

  if (!response.ok && response.status !== 404 && response.status !== 410) {
    const text = await response.text();
    throw new Error(`Falha ao remover evento do Google: ${text}`);
  }
}
