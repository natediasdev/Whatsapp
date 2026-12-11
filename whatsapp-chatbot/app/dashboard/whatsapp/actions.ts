"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  getEvolutionConnectionState,
  getEvolutionQrCode,
  logoutEvolutionInstance,
  type EvolutionConnectionState,
} from "@/lib/evolution/client";

type CompanyInstanceResult =
  | {
      ok: true;
      companyId: string;
      instanceName: string;
      apiKey: string | null;
      whatsappConnected: boolean;
    }
  | { ok: false; error: string };

async function loadCompanyInstance(): Promise<CompanyInstanceResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sessão expirada. Entre novamente." };
  }

  const { data: profile } = await supabase
    .from("users")
    .select("company_id")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    return { ok: false, error: "Empresa não encontrada para o usuário." };
  }

  const { data: company } = await supabase
    .from("companies")
    .select(
      "evolution_instance_name, evolution_instance_token, whatsapp_connected"
    )
    .eq("id", profile.company_id)
    .maybeSingle();

  if (!company?.evolution_instance_name) {
    return {
      ok: false,
      error: "A empresa ainda não tem uma instância da Evolution configurada.",
    };
  }

  return {
    ok: true,
    companyId: profile.company_id,
    instanceName: company.evolution_instance_name,
    apiKey: company.evolution_instance_token,
    whatsappConnected: Boolean(company.whatsapp_connected),
  };
}

async function syncConnectionFlag(
  companyId: string,
  state: EvolutionConnectionState,
  current: boolean
): Promise<void> {
  if (state === "unknown") return;

  const connected = state === "open";
  if (connected === current) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ whatsapp_connected: connected, updated_at: new Date().toISOString() })
    .eq("id", companyId);

  if (error) {
    console.error("[WhatsApp] Falha ao sincronizar whatsapp_connected", error);
    return;
  }

  revalidatePath("/dashboard", "layout");
}

export async function refreshWhatsAppStatusAction(): Promise<
  | { ok: true; state: EvolutionConnectionState }
  | { ok: false; error: string }
> {
  const loaded = await loadCompanyInstance();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    const state = await getEvolutionConnectionState({
      instanceName: loaded.instanceName,
      apiKey: loaded.apiKey,
    });

    await syncConnectionFlag(loaded.companyId, state, loaded.whatsappConnected);

    return { ok: true, state };
  } catch (error) {
    console.error("[WhatsApp] Falha ao consultar estado", error);
    return {
      ok: false,
      error: "Não foi possível consultar a Evolution API agora.",
    };
  }
}

export async function generateWhatsAppQrAction(): Promise<
  | {
      ok: true;
      state: EvolutionConnectionState;
      qrBase64: string | null;
      pairingCode: string | null;
    }
  | { ok: false; error: string }
> {
  const loaded = await loadCompanyInstance();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    const currentState = await getEvolutionConnectionState({
      instanceName: loaded.instanceName,
      apiKey: loaded.apiKey,
    });

    if (currentState === "open") {
      await syncConnectionFlag(loaded.companyId, currentState, loaded.whatsappConnected);
      return { ok: true, state: "open", qrBase64: null, pairingCode: null };
    }

    const qr = await getEvolutionQrCode({
      instanceName: loaded.instanceName,
      apiKey: loaded.apiKey,
    });

    if (!qr.base64) {
      return {
        ok: false,
        error:
          "A Evolution API não retornou um QR Code. Verifique se a instância existe e tente novamente.",
      };
    }

    return {
      ok: true,
      state: "connecting",
      qrBase64: qr.base64,
      pairingCode: qr.pairingCode,
    };
  } catch (error) {
    console.error("[WhatsApp] Falha ao gerar QR", error);
    return {
      ok: false,
      error:
        "Não foi possível gerar o QR Code. A Evolution API pode estar hibernando; tente novamente em alguns segundos.",
    };
  }
}

export async function disconnectWhatsAppAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const loaded = await loadCompanyInstance();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    await logoutEvolutionInstance({
      instanceName: loaded.instanceName,
      apiKey: loaded.apiKey,
    });
  } catch (error) {
    console.error("[WhatsApp] Falha ao desconectar", error);
    return {
      ok: false,
      error: "Não foi possível desconectar o WhatsApp agora. Tente novamente.",
    };
  }

  await syncConnectionFlag(loaded.companyId, "close", loaded.whatsappConnected);
  revalidatePath("/dashboard/whatsapp");
  revalidatePath("/dashboard", "layout");

  return { ok: true };
}
