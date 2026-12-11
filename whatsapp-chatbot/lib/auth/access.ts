import type { UserRole } from "@/lib/types/database";

/**
 * Integrações da empresa (Google Calendar, WhatsApp) são configuração do
 * tenant, não operação do atendente. `agent` vê o status, mas não altera a
 * conexão. Não é um sistema de roles: usa o `users.role` que já existe.
 */
export function canManageCompanyIntegrations(
  role: UserRole | string | null | undefined
): boolean {
  return role === "owner" || role === "admin";
}
