"use client";

import { useEffect, useRef } from "react";
import { Bot, MessageSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { ClockTime } from "@/components/ui/client-time";
import { Skeleton } from "@/components/ui/skeleton";
import type { Message } from "@/lib/types/database";

interface MessageThreadProps {
  messages: Message[];
  loading?: boolean;
}

export function MessageThread({ messages, loading }: MessageThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialScrollRef = useRef(true);

  useEffect(() => {
    if (loading) {
      initialScrollRef.current = true;
      return;
    }

    // Primeiro carregamento é instantâneo; mensagens novas descem suave.
    bottomRef.current?.scrollIntoView({
      behavior: initialScrollRef.current ? "auto" : "smooth",
    });
    initialScrollRef.current = false;
  }, [messages.length, loading]);

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/40">
        <div className="flex flex-col items-start max-w-[70%] space-y-2">
          <Skeleton className="h-14 w-56 rounded-2xl rounded-tl-sm" />
          <Skeleton className="h-3 w-16" />
        </div>
        <div className="flex flex-col items-end max-w-[70%] ml-auto space-y-2">
          <Skeleton className="h-16 w-64 rounded-2xl rounded-tr-sm" />
          <Skeleton className="h-3 w-20" />
        </div>
        <div className="flex flex-col items-start max-w-[70%] space-y-2">
          <Skeleton className="h-10 w-44 rounded-2xl rounded-tl-sm" />
          <Skeleton className="h-3 w-14" />
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-background/40 p-6 text-center text-muted-foreground">
        <MessageSquare className="h-7 w-7 opacity-40" />
        <p className="text-xs font-medium text-foreground">
          Nenhuma mensagem nesta conversa ainda
        </p>
        <p className="max-w-xs text-[11px]">
          As mensagens enviadas e recebidas pelo WhatsApp aparecerão aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/40">
      {messages.map((msg) => {
        if (msg.sender_type === "system") {
          return (
            <div key={msg.id} className="flex justify-center">
              <span className="rounded-full border border-border bg-secondary/70 px-3 py-1 text-[11px] text-muted-foreground">
                {msg.content} · <ClockTime date={msg.created_at} />
              </span>
            </div>
          );
        }

        const isContact = msg.sender_type === "contact";
        const isAi = msg.sender_type === "ai";

        return (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col max-w-[82%] md:max-w-[70%]",
              isContact ? "items-start mr-auto" : "items-end ml-auto"
            )}
          >
            {!isContact && (
              <span className="mb-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                {isAi ? (
                  <>
                    <Bot className="h-3 w-3 text-emerald-400" />
                    IA Workfork
                  </>
                ) : (
                  <>
                    <User className="h-3 w-3 text-amber-400" />
                    Atendente
                  </>
                )}
              </span>
            )}

            <div
              className={cn(
                "rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm",
                isContact &&
                  "bg-secondary text-foreground rounded-tl-sm border border-border",
                isAi &&
                  "bg-emerald-500/15 text-emerald-50 rounded-tr-sm border border-emerald-500/30",
                !isContact &&
                  !isAi &&
                  "bg-amber-500/15 text-amber-50 rounded-tr-sm border border-amber-500/30"
              )}
            >
              {msg.content}
            </div>

            <span className="mt-1 text-[10px] text-muted-foreground">
              <ClockTime date={msg.created_at} />
            </span>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
