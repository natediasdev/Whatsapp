"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Info, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { splitContactLead } from "@/lib/supabase/relations";
import { ConversationList } from "@/components/chat/conversation-list";
import { AiControlBanner } from "@/components/chat/ai-control-banner";
import { MessageThread } from "@/components/chat/message-thread";
import { ChatComposer } from "@/components/chat/chat-composer";
import { CustomerProfileSidebar } from "@/components/chat/customer-profile-sidebar";
import { cn } from "@/lib/utils";
import type {
  Conversation,
  ConversationWithRelations,
  Message,
} from "@/lib/types/database";

interface ConversationsWorkspaceProps {
  initialConversations: ConversationWithRelations[];
  /** Conversa já selecionada (atalho vindo do CRM via `?contact=`). */
  initialSelectedId?: string | null;
  /** Mensagens da conversa inicial, carregadas no servidor. */
  initialMessages?: Message[];
}

const FALLBACK_REFRESH_MS = 15000;
const CONVERSATION_QUERY =
  "*, contact:contacts(*, lead:leads(*))" as const;

function sortConversations(
  list: ConversationWithRelations[]
): ConversationWithRelations[] {
  return [...list].sort((a, b) => {
    if (a.is_urgent !== b.is_urgent) return a.is_urgent ? -1 : 1;
    return (
      new Date(b.last_message_at).getTime() -
      new Date(a.last_message_at).getTime()
    );
  });
}

function hydrateConversation(row: unknown): ConversationWithRelations {
  const record = row as Record<string, unknown>;
  const { contact, lead } = splitContactLead(record.contact);
  return { ...record, contact, lead } as unknown as ConversationWithRelations;
}

export function ConversationsWorkspace({
  initialConversations,
  initialSelectedId = null,
  initialMessages = [],
}: ConversationsWorkspaceProps) {
  const [conversations, setConversations] =
    useState<ConversationWithRelations[]>(initialConversations);
  // Sem atalho, a tela abre na lista; com `?contact=`, já abre a conversa.
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId
  );
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const messagesRequestRef = useRef(0);

  // Mobile state: lista vs chat vs perfil
  const [mobileShowChat, setMobileShowChat] = useState(
    Boolean(initialSelectedId)
  );
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  const fetchMessages = useCallback(
    async (conversationId: string, options?: { silent?: boolean }) => {
      const requestId = messagesRequestRef.current + 1;
      messagesRequestRef.current = requestId;

      if (!options?.silent) {
        setLoadingMessages(true);
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        if (error) {
          console.error("Falha ao carregar mensagens:", error);
          return;
        }

        // Ignora resposta de uma conversa que já não está selecionada.
        if (messagesRequestRef.current !== requestId) return;

        setMessages((data as Message[]) ?? []);
      } finally {
        if (
          messagesRequestRef.current === requestId &&
          !options?.silent
        ) {
          setLoadingMessages(false);
        }
      }
    },
    []
  );

  const refreshConversations = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("conversations")
      .select(CONVERSATION_QUERY)
      .order("is_urgent", { ascending: false })
      .order("last_message_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Falha ao atualizar conversas:", error);
      return;
    }

    setConversations(sortConversations((data ?? []).map(hydrateConversation)));
  }, []);

  // Fallback do Realtime: se o WebSocket cair (comum em rede móvel/plano free),
  // a lista e o chat ainda se atualizam ao voltar o foco e a cada 15 segundos.
  useEffect(() => {
    function refreshNow() {
      if (document.visibilityState !== "visible") return;
      void refreshConversations();
      if (selectedId) {
        void fetchMessages(selectedId, { silent: true });
      }
    }

    const interval = window.setInterval(refreshNow, FALLBACK_REFRESH_MS);
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", refreshNow);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", refreshNow);
    };
  }, [selectedId, refreshConversations, fetchMessages]);

  // Supabase Realtime: atualizações de conversas e novas mensagens
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("inbox-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        async (payload) => {
          const updated = payload.new as Conversation;
          if (!updated?.id) return;

          // Se for INSERT de uma nova conversa, busca com contact e lead populados
          if (payload.eventType === "INSERT") {
            const { data: fullConv, error } = await supabase
              .from("conversations")
              .select(CONVERSATION_QUERY)
              .eq("id", updated.id)
              .single();

            if (error) {
              console.error("Falha ao hidratar conversa:", error);
              return;
            }

            if (!fullConv) return;

            const hydrated = hydrateConversation(fullConv);

            setConversations((prev) => {
              if (prev.some((c) => c.id === hydrated.id)) {
                return sortConversations(
                  prev.map((c) => (c.id === hydrated.id ? hydrated : c))
                );
              }
              return sortConversations([hydrated, ...prev]);
            });
            return;
          }

          setConversations((prev) => {
            const exists = prev.some((c) => c.id === updated.id);
            if (!exists) return prev;
            return sortConversations(
              prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
            );
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new as Message;
          if (newMsg.conversation_id === selectedId) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(
            "Realtime do inbox indisponível; usando atualização periódica:",
            status
          );
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedId]);

  function handleSelectConversation(id: string) {
    setSelectedId(id);
    setMessages([]);
    setMobileShowChat(true);
    setShowProfileDrawer(false);
    void fetchMessages(id);
  }

  function handleCloseConversation() {
    // Remove o atalho `?contact=` da URL sem recarregar a página.
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    messagesRequestRef.current += 1;
    setSelectedId(null);
    setMobileShowChat(false);
    setShowProfileDrawer(false);
    setMessages([]);
    setLoadingMessages(false);
  }

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Coluna Esquerda: Lista de Contatos */}
      <div
        className={cn(
          "w-full md:w-80 lg:w-84 shrink-0 h-full",
          mobileShowChat ? "hidden md:block" : "block"
        )}
      >
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={handleSelectConversation}
        />
      </div>

      {/* Coluna Centro: Chat + Controle da IA */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 h-full",
          !mobileShowChat ? "hidden md:flex" : "flex"
        )}
      >
        {selectedConversation ? (
          <>
            {/* Header do Chat */}
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/50 px-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleCloseConversation}
                  title="Fechar conversa"
                  aria-label="Fechar conversa"
                  className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold">
                    {selectedConversation.contact?.name ||
                      selectedConversation.contact?.phone}
                  </h1>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {selectedConversation.contact?.phone}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowProfileDrawer((v) => !v)}
                aria-expanded={showProfileDrawer}
                aria-label={showProfileDrawer ? "Fechar perfil do lead" : "Abrir perfil do lead"}
                className="lg:hidden inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-accent"
              >
                <Info className="h-3.5 w-3.5" />
                Lead
              </button>
            </header>

            {/* Barra de Controle Humano vs IA (Extremamente Visível) */}
            <AiControlBanner
              conversationId={selectedConversation.id}
              agentEnabled={selectedConversation.agent_enabled}
              isUrgent={selectedConversation.is_urgent}
              escalationReason={selectedConversation.escalation_reason}
              onOptimisticToggle={(nextEnabled) => {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === selectedConversation.id
                      ? { ...c, agent_enabled: nextEnabled }
                      : c
                  )
                );
              }}
              onOptimisticResolveUrgency={() => {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === selectedConversation.id
                      ? {
                          ...c,
                          is_urgent: false,
                          escalation_reason: null,
                        }
                      : c
                  )
                );
              }}
            />

            {/* Histórico de Mensagens */}
            <MessageThread messages={messages} loading={loadingMessages} />

            {/* Composer */}
            <ChatComposer
              conversationId={selectedConversation.id}
              agentEnabled={selectedConversation.agent_enabled}
              onSent={() => fetchMessages(selectedConversation.id)}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            <MessageSquare className="h-8 w-8 opacity-40" />
            <p className="text-sm font-medium text-foreground">
              Selecione uma conversa
            </p>
            <p className="text-xs max-w-xs">
              As mensagens recebidas via WhatsApp aparecerão aqui em tempo real
              com controle total entre IA e humano.
            </p>
          </div>
        )}
      </div>

      {/* Coluna Direita: Perfil do Cliente */}
      {selectedConversation && (
        <div
          className={cn(
            "w-80 shrink-0 h-full",
            showProfileDrawer
              ? "fixed inset-y-0 right-0 z-50 bg-background shadow-2xl lg:static lg:shadow-none"
              : "hidden lg:block"
          )}
        >
          <CustomerProfileSidebar
            conversation={selectedConversation}
            onCloseMobile={() => setShowProfileDrawer(false)}
          />
        </div>
      )}
    </div>
  );
}
