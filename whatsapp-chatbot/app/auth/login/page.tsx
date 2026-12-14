"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError("E-mail ou senha inválidos.");
        return;
      }

      router.push("/dashboard/conversations");
      router.refresh();
    } catch {
      setError("Erro ao conectar ao servidor de autenticação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.12),transparent_55%)]"
      />

      <div className="relative w-full max-w-sm space-y-4">
        <Card className="border-border bg-card shadow-2xl shadow-black/20">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg">AI WORKFORK OS</CardTitle>
            <p className="text-xs text-muted-foreground">
              Controle humano total sobre sua colaboradora digital no WhatsApp
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="email"
                  className="text-xs font-medium text-muted-foreground"
                >
                  E-mail
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="voce@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="password"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Senha
                </label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/15 px-3 py-2 text-xs text-red-400"
                >
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Entrar no painel
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="px-2 text-center text-[11px] leading-relaxed text-muted-foreground">
          Acesso restrito à equipe. Ao entrar, você concorda com a{" "}
          <Link
            href="/politica-de-privacidade"
            className="text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
          >
            Política de Privacidade
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
