import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-2xl shadow-black/20">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
          <Compass className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Erro 404
          </p>
          <h1 className="text-lg font-semibold tracking-tight">
            Página não encontrada
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            O endereço acessado não existe ou foi movido. Volte para o painel
            para continuar o atendimento.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Link
            href="/dashboard/conversations"
            className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Ir para as conversas
          </Link>
          <Link
            href="/auth/login"
            className="inline-flex h-9 w-full items-center justify-center rounded-md border border-border bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  );
}
