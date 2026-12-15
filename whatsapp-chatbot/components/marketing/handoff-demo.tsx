"use client";

import { useState } from "react";
import { ArrowRight, Bot, Hand, MousePointerClick } from "lucide-react";
import { TakeoverFrame } from "@/components/marketing/product-previews";
import { cn } from "@/lib/utils";

const steps = [
  {
    title: "Cliente pede uma pessoa",
    detail:
      "A IA registra o motivo, marca a conversa como urgente e avisa a equipe.",
  },
  {
    title: "Você assume",
    detail:
      "Um clique pausa a IA, libera o campo de resposta e mantém o histórico.",
  },
  {
    title: "A IA fica em pausa",
    detail:
      "Ela só volta quando alguém da equipe devolve a conversa para ela.",
  },
];

export function HandoffDemo() {
  const [takenOver, setTakenOver] = useState(false);

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-4">
        <ol aria-label="Etapas do transbordo" className="space-y-5">
          {steps.map((step, index) => {
            const done = takenOver && index < 2;
            const current = takenOver ? index === 2 : index === 0;

            return (
              <li key={step.title} className="flex gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums transition-colors",
                    done
                      ? "border-forest bg-forest text-forest-ink"
                      : current
                        ? "border-ink text-ink"
                        : "border-line text-graphite"
                  )}
                  aria-hidden="true"
                >
                  {done ? "✓" : `0${index + 1}`}
                </span>
                <div>
                  <p
                    className={cn(
                      "text-sm font-medium transition-colors",
                      done || current ? "text-ink" : "text-graphite"
                    )}
                  >
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-graphite">
                    {step.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        <p className="mt-7 flex items-start gap-2 border-t border-line pt-4 text-[12.5px] leading-relaxed text-graphite">
          <MousePointerClick
            className="mt-0.5 h-4 w-4 shrink-0 text-forest"
            aria-hidden="true"
          />
          <span>
            {takenOver ? (
              <>
                Clique em{" "}
                <span className="font-medium text-ink">Devolver para IA</span>{" "}
                para encerrar o transbordo.
              </>
            ) : (
              <>
                Clique em{" "}
                <span className="font-medium text-ink">Assumir conversa</span>.
                É o mesmo botão do painel.
              </>
            )}
          </span>
        </p>
      </div>

      <div className="min-w-0 lg:col-span-8">
        <TakeoverFrame
          takenOver={takenOver}
          actions={
            takenOver ? (
              <button
                type="button"
                onClick={() => setTakenOver(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-transparent px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
              >
                <Bot className="h-3 w-3" aria-hidden="true" />
                Devolver para IA
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTakenOver(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-3 text-[11px] font-semibold text-primary-foreground transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 sm:h-8"
              >
                <Hand className="h-3 w-3" aria-hidden="true" />
                Assumir conversa
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )
          }
        />
        <p className="sr-only" aria-live="polite">
          {takenOver
            ? "Conversa assumida pela equipe. A IA está em pausa."
            : "A IA está ativa e o cliente pediu atendimento humano."}
        </p>
      </div>
    </div>
  );
}
