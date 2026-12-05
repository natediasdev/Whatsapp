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
