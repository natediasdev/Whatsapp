"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[App] Erro não tratado:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-destructive/30 bg-card p-6 text-center shadow-2xl shadow-black/20">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/15 text-red-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">
            Algo deu errado
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Não foi possível carregar esta parte do painel. Tente novamente; se
            o problema continuar, recarregue a página.
          </p>
          {error.digest && (
            <p className="pt-1 font-mono text-[10px] text-muted-foreground/70">
              Código: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Button onClick={reset} className="w-full">
            <RotateCcw className="h-4 w-4" />
            Tentar novamente
          </Button>
          <Link
            href="/dashboard/conversations"
            className="inline-flex h-9 w-full items-center justify-center rounded-md border border-border bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Ir para as conversas
          </Link>
        </div>
      </div>
    </div>
  );
}
