"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bot,
  Calendar,
  Kanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageSquare,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { setCompanyAiEnabledAction } from "@/app/dashboard/agent/actions";

interface AppSidebarProps {
  companyName: string;
  userName: string;
  whatsappConnected: boolean;
  aiEnabled: boolean;
  urgentCount?: number;
}

const navItems = [
  {
    href: "/dashboard/conversations",
    label: "Conversas",
    mobileLabel: "Inbox",
    icon: MessageSquare,
  },
  {
    href: "/dashboard",
    label: "Dashboard",
    mobileLabel: "Painel",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/crm",
    label: "CRM Kanban",
    mobileLabel: "CRM",
    icon: Kanban,
  },
  {
    href: "/dashboard/agenda",
    label: "Agenda",
    mobileLabel: "Agenda",
    icon: Calendar,
  },
  {
    href: "/dashboard/agent",
    label: "Configurar IA",
    mobileLabel: "IA",
    icon: Bot,
  },
  {
    href: "/dashboard/whatsapp",
    label: "WhatsApp",
    mobileLabel: "WhatsApp",
    icon: Smartphone,
  },
];

export function AppSidebar({
  companyName,
  userName,
  whatsappConnected,
  aiEnabled,
  urgentCount = 0,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [aiOn, setAiOn] = useState(aiEnabled);
  const [aiPending, setAiPending] = useState(false);

  async function handleToggleAi() {
    if (aiPending) return;

    const next = !aiOn;
    setAiOn(next);
    setAiPending(true);

    try {
      const result = await setCompanyAiEnabledAction(next);

      if (!result.ok) {
        console.error("[AppSidebar] Falha ao alternar IA:", result.error);
        setAiOn(!next);
        return;
      }

      router.refresh();
    } catch (error) {
      console.error("[AppSidebar] Falha ao alternar IA:", error);
      setAiOn(!next);
    } finally {
      setAiPending(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col border-r border-border bg-card/60 shrink-0">
        <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary border border-primary/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold tracking-tight">
              AI WORKFORK OS
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {companyName}
            </p>
          </div>
        </div>

        <div className="px-3 pt-3 space-y-2">
          <div className="flex items-center justify-between rounded-lg border border-border bg-background/60 px-2.5 py-1.5 text-xs">
            <span className="text-muted-foreground">WhatsApp</span>
            <Badge variant={whatsappConnected ? "ai" : "destructive"}>
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  whatsappConnected ? "bg-emerald-400" : "bg-red-400"
                )}
              />
              {whatsappConnected ? "Conectado" : "Offline"}
            </Badge>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={aiOn}
            aria-label={aiOn ? "Desligar IA da empresa" : "Ligar IA da empresa"}
            onClick={handleToggleAi}
            disabled={aiPending}
            title="Liga/desliga a IA para toda a empresa"
            className={cn(
              "flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer disabled:opacity-60",
              aiOn
                ? "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15"
                : "border-border bg-background/60 hover:bg-accent/60"
            )}
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Bot
                className={cn(
                  "h-3.5 w-3.5",
                  aiOn ? "text-emerald-400" : "text-muted-foreground"
                )}
              />
              IA
            </span>
            <span
              className={cn(
                "flex items-center gap-1.5 font-medium",
                aiOn ? "text-emerald-300" : "text-muted-foreground"
              )}
            >
              {aiPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    aiOn ? "bg-emerald-400" : "bg-red-400"
                  )}
                />
              )}
              {aiOn ? "Ligada" : "Desligada"}
            </span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            const showUrgent =
              item.href === "/dashboard/conversations" && urgentCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "border-primary/25 bg-primary/15 text-primary"
                    : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {showUrgent && (
                  <Badge variant="urgent">{urgentCount}</Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">{userName}</p>
              <p className="text-[11px] text-muted-foreground">Operador</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sair"
              aria-label="Sair da conta"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-bottom))] items-center justify-around border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <span className="relative">
                <Icon className="h-4 w-4" />
                {item.href === "/dashboard/agent" && (
                  <span
                    aria-hidden="true"
                    title={aiOn ? "IA ligada" : "IA desligada"}
                    className={cn(
                      "absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full",
                      aiOn ? "bg-emerald-400" : "bg-red-400"
                    )}
                  />
                )}
              </span>
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
