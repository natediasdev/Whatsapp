/**
 * Contatos públicos da landing.
 *
 * O número abaixo é o mesmo da instância de desenvolvimento. Quando existir um
 * número comercial dedicado, troque só aqui: nav, hero, fechamento e FAQ usam
 * esta constante.
 */
export const SALES_WHATSAPP_NUMBER = "5521967792123";

export const SALES_WHATSAPP_MESSAGE = "Olá! Quero conhecer o Workfork.";

export const SALES_WHATSAPP_HREF = `https://wa.me/${SALES_WHATSAPP_NUMBER}?text=${encodeURIComponent(
  SALES_WHATSAPP_MESSAGE
)}`;

export interface MarketingNavItem {
  href: string;
  label: string;
}

export const MARKETING_NAV: MarketingNavItem[] = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#produto", label: "O produto" },
  { href: "#controle", label: "Controle humano" },
  { href: "#agenda", label: "Agenda" },
  { href: "#seguranca", label: "Segurança" },
  { href: "#perguntas", label: "Perguntas" },
];
