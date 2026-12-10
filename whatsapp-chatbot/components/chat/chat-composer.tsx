"use client";

import { useRef, useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { generateAiDraftAction } from "@/app/dashboard/conversations/actions";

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
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  async function handleGenerateDraft() {
    if (generatingDraft || sending) return;

    if (
      content.trim() &&
      !window.confirm("Substituir o texto atual pelo rascunho da IA?")
    ) {
      return;
    }

    setGeneratingDraft(true);
    setError(null);

    try {
      const result = await generateAiDraftAction(conversationId);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setContent(result.text);
      textareaRef.current?.focus();
    } catch (err) {
      console.error("[ChatComposer] Falha ao gerar rascunho", err);
      setError("Não foi possível gerar o rascunho agora. Tente novamente.");
    } finally {
      setGeneratingDraft(false);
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

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          Rascunho é só uma sugestão: revise antes de enviar.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleGenerateDraft}
          disabled={generatingDraft || sending}
          className="shrink-0"
          title="Gerar um rascunho de resposta com IA (não envia)"
        >
          {generatingDraft ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-primary" />
          )}
          {generatingDraft ? "Gerando..." : "Sugerir com IA"}
        </Button>
      </div>

      <div className="flex items-end gap-2">
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Digite uma mensagem para o WhatsApp... (Enter envia)"
          className={cn("min-h-[44px] max-h-32 resize-none text-sm")}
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
