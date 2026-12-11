interface SendTextParams {
  instanceName: string;
  phone: string;
  text: string;
  apiKey?: string | null;
}

interface EvolutionSendResponse {
  key?: {
    id?: string;
    remoteJid?: string;
  };
}

export type EvolutionConnectionState =
  | "open"
  | "connecting"
  | "close"
  | "unknown";

export interface EvolutionQrCode {
  base64: string | null;
  code: string | null;
  pairingCode: string | null;
}

const EVOLUTION_TIMEOUT_MS = 8000;

function getEvolutionConfig(apiKey?: string | null): {
  baseUrl: string;
  token: string;
} {
  const baseUrl = process.env.EVOLUTION_API_URL;
  const token = apiKey || process.env.EVOLUTION_API_KEY;

  if (!baseUrl || !token) {
    throw new Error("EVOLUTION_API_URL ou EVOLUTION_API_KEY não configurados.");
  }

  return { baseUrl: baseUrl.replace(/\/$/, ""), token };
}

export async function sendEvolutionTextMessage({
  instanceName,
  phone,
  text,
  apiKey,
}: SendTextParams): Promise<{ externalMessageId: string | null }> {
  const baseUrl = process.env.EVOLUTION_API_URL;
  const token = apiKey || process.env.EVOLUTION_API_KEY;

  if (!baseUrl || !token) {
    throw new Error("EVOLUTION_API_URL ou EVOLUTION_API_KEY não configurados.");
  }

  const cleanPhone = phone.replace(/\D/g, "");
  const url = `${baseUrl.replace(/\/$/, "")}/message/sendText/${encodeURIComponent(
    instanceName
  )}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: token,
    },
    body: JSON.stringify({
      number: cleanPhone,
      text,
      delay: 600,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Erro Evolution API (${response.status}): ${body}`);
  }

  const data = (await response.json()) as EvolutionSendResponse;
  return {
    externalMessageId: data?.key?.id ?? null,
  };
}

interface EvolutionConnectionStateResponse {
  instance?: { state?: string };
  state?: string;
}

/** Lê o estado atual da instância na Evolution API. */
export async function getEvolutionConnectionState({
  instanceName,
  apiKey,
}: {
  instanceName: string;
  apiKey?: string | null;
}): Promise<EvolutionConnectionState> {
  const { baseUrl, token } = getEvolutionConfig(apiKey);

  const response = await fetch(
    `${baseUrl}/instance/connectionState/${encodeURIComponent(instanceName)}`,
    {
      headers: { apikey: token },
      cache: "no-store",
      signal: AbortSignal.timeout(EVOLUTION_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    return "unknown";
  }

  const data = (await response
    .json()
    .catch(() => null)) as EvolutionConnectionStateResponse | null;
  const state = data?.instance?.state ?? data?.state;

  if (state === "open" || state === "connecting" || state === "close") {
    return state;
  }

  return "unknown";
}

interface EvolutionQrResponse {
  base64?: string;
  code?: string;
  pairingCode?: string;
  qrcode?: {
    base64?: string;
    code?: string;
  };
}

/**
 * Solicita à Evolution API um novo QR Code de pareamento. Se a instância já
 * estiver aberta, a API pode não devolver um QR — trate `base64` nulo.
 */
export async function getEvolutionQrCode({
  instanceName,
  apiKey,
}: {
  instanceName: string;
  apiKey?: string | null;
}): Promise<EvolutionQrCode> {
  const { baseUrl, token } = getEvolutionConfig(apiKey);

  const response = await fetch(
    `${baseUrl}/instance/connect/${encodeURIComponent(instanceName)}`,
    {
      headers: { apikey: token },
      cache: "no-store",
      signal: AbortSignal.timeout(EVOLUTION_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Erro Evolution API (${response.status}): ${body}`);
  }

  const data = (await response
    .json()
    .catch(() => null)) as EvolutionQrResponse | null;

  return {
    base64: data?.base64 ?? data?.qrcode?.base64 ?? null,
    code: data?.code ?? data?.qrcode?.code ?? null,
    pairingCode: data?.pairingCode ?? null,
  };
}

/** Desconecta o WhatsApp da instância (logout). */
export async function logoutEvolutionInstance({
  instanceName,
  apiKey,
}: {
  instanceName: string;
  apiKey?: string | null;
}): Promise<void> {
  const { baseUrl, token } = getEvolutionConfig(apiKey);

  const response = await fetch(
    `${baseUrl}/instance/logout/${encodeURIComponent(instanceName)}`,
    {
      method: "DELETE",
      headers: { apikey: token },
      signal: AbortSignal.timeout(EVOLUTION_TIMEOUT_MS),
    }
  );

  if (!response.ok && response.status !== 404) {
    const body = await response.text();
    throw new Error(`Erro Evolution API (${response.status}): ${body}`);
  }
}
