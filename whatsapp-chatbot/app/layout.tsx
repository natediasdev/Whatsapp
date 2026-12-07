import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI WORKFORK OS — Colaboradora Digital no WhatsApp",
  description:
    "Plataforma SaaS B2B para empresas controlarem agentes de IA no WhatsApp com controle humano total.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark h-full antialiased">
      <body className="min-h-full bg-background text-foreground font-sans flex flex-col">
        {children}
      </body>
    </html>
  );
}
