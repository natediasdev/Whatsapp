"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ChatComposerProps {
  conversationId: string;
  agentEnabled: boolean;
  onSent: () => void;
}

export function ChatComposer({
  conversationId,
  agentEnabled,
  onSent,
}: ChatComposerProps) {
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, content: trimmed }),
      });

      if (!res.ok) {
        throw new Error("Falha ao enviar mensagem");
      }

      setContent("");
      onSent();
    } catch {
      setError("Não foi possível enviar a mensagem. Verifique a Evolution API.");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="shrink-0 border-t border-border bg-card/60 p-3 space-y-2">
      {agentEnabled && (
        <p className="text-[11px] text-emerald-400/90">
          Dica: A IA está ativa nesta conversa. Clique em{" "}
          <strong>Assumir conversa</strong> acima se quiser assumir o controle
          antes de responder.
        </p>
      )}

      {error && <p className="text-[11px] text-red-400">{error}</p>}

      <div className="flex items-end gap-2">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Digite uma mensagem para o WhatsApp... (Enter envia)"
          className="min-h-[44px] max-h-32 resize-none text-sm"
          rows={1}
        />
        <Button
          type="button"
          onClick={handleSend}
          disabled={!content.trim() || sending}
          className="h-[44px] px-4 shrink-0"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">Enviar</span>
        </Button>
      </div>
    </div>
  );
}
