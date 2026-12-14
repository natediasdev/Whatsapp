import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/layout/app-sidebar";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("full_name, company_id, companies(name, whatsapp_connected)")
    .eq("id", user.id)
    .single();

  const companyData = Array.isArray(profile?.companies)
    ? profile?.companies[0]
    : profile?.companies;

  const { count: urgentCount } = await supabase
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("is_urgent", true)
    .neq("status", "closed");

  const { data: aiSettings } = profile?.company_id
    ? await supabase
        .from("ai_settings")
        .select("is_enabled")
        .eq("company_id", profile.company_id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <AppSidebar
        companyName={companyData?.name ?? "Minha Empresa"}
        userName={profile?.full_name ?? user.email ?? "Operador"}
        whatsappConnected={Boolean(companyData?.whatsapp_connected)}
        aiEnabled={aiSettings?.is_enabled === true}
        urgentCount={urgentCount ?? 0}
      />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </main>
    </div>
  );
}
