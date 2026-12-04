import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Plus, RefreshCw } from "lucide-react";
import { QuotaGauge } from "../components/icons";
import { AnswerCard } from "../components/chat/AnswerCard";
import { Composer } from "../components/chat/Composer";
import { TypingIndicator } from "../components/chat/TypingIndicator";
import { UrgencyNotice } from "../components/chat/UrgencyNotice";
import { ConsentGate } from "../components/ConsentGate";
import { Button } from "../components/ui/Button";
import { MessageSkeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useConversations } from "../context/ConversationsContext";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatTime, initials } from "../lib/format";
import type { Message } from "../lib/types";
import { cn } from "../lib/cn";

const SUGGESTIONS = [
  "Qu'est-ce que le paludisme ?",
  "Comment reconnaître les symptômes de la déshydratation ?",
  "Comment prévenir l'hypertension ?",
  "Pourquoi est-il important de dormir suffisamment ?",
];

const QUOTA_KEY = "mediassist.quota";

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function readQuota(): number | null {
  try {
    const raw = window.localStorage.getItem(QUOTA_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { date?: string; remaining?: number };
    if (value.date !== utcToday() || typeof value.remaining !== "number") return null;
    return value.remaining;
  } catch {
    return null;
  }
}

function writeQuota(remaining: number): void {
  try {
    window.localStorage.setItem(QUOTA_KEY, JSON.stringify({ date: utcToday(), remaining }));
  } catch {
    // Le quota reste affiché en mémoire si le stockage est indisponible.
  }
}

function EmptyState({ username, onAsk }: { username: string; onAsk: (question: string) => void }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-12">
      <p className="text-small text-muted">Bonjour {username}</p>
      <h1 className="mt-1 text-heading text-primary-deep">Posez votre question</h1>
      <p className="mt-3 max-w-lg text-body leading-6 text-muted">
        La réponse cite ses sources et rappelle quand consulter.
      </p>

      <ul className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2 text-body">
        {SUGGESTIONS.map((question, index) => (
          <li key={question} className="flex items-center gap-2">
            {index > 0 && (
              <span aria-hidden="true" className="text-line">
                ·
              </span>
            )}
            <button
              type="button"
              onClick={() => onAsk(question)}
              className="text-left text-primary-deep underline decoration-line underline-offset-4 hover:decoration-primary"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-10 max-w-lg border-t border-line pt-4 text-caption leading-5 text-muted">
        MediAssist ne détecte pas toutes les urgences et ne remplace pas un professionnel de santé.
        En cas de signe grave, contactez les secours de votre pays.
      </p>
    </div>
  );
}

function ChatScreen() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { refresh } = useConversations();
  const reduceMotion = useReducedMotion();

  const [messages, setMessages] = useState<Message[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [composer, setComposer] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [quota, setQuota] = useState<number | null>(readQuota);
  const [emergencyNumbers, setEmergencyNumbers] = useState<string[]>([]);

  const endRef = useRef<HTMLDivElement>(null);
  const skipLoad = useRef<string | null>(null);
  const pending = useRef<{ text: string; clientId: string; conversationId: string | null } | null>(
    null,
  );
  const hydratedPrompt = useRef(false);

  const promptParam = searchParams.get("prompt");

  useEffect(() => {
    if (promptParam && !hydratedPrompt.current) {
      setComposer(promptParam);
      hydratedPrompt.current = true;
    }
  }, [promptParam]);

  useEffect(() => {
    if (!id) {
      setMessages([]);
      setTitle("");
      setLoading(false);
      setLoadError(null);
      return;
    }

    if (skipLoad.current === id) {
      skipLoad.current = null;
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError(null);

    api
      .conversation(id)
      .then((conversation) => {
        if (!active) return;
        setMessages(conversation.messages);
        setTitle(conversation.title);
      })
      .catch((caught) => {
        if (active) setLoadError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "end",
    });
  }, [messages.length, sending, loading, reduceMotion]);

  async function send(rawText: string, reusePending = false) {
    const text = rawText.trim();
    if (text.length < 2 || sending) return;

    const previous = pending.current;
    const clientId = reusePending && previous ? previous.clientId : crypto.randomUUID();
    const conversationId = reusePending && previous ? previous.conversationId : (id ?? null);

    pending.current = { text, clientId, conversationId };
    setSendError(null);
    setSending(true);

    const tempId = `temp-${clientId}`;
    const optimistic: Message = {
      id: tempId,
      role: "user",
      content: text,
      summary: null,
      sections: [],
      urgency: "information",
      created_at: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);

    try {
      const response = await api.sendMessage({
        conversation_id: conversationId,
        client_message_id: clientId,
        message: text,
      });

      setMessages((current) => [
        ...current.filter((message) => message.id !== tempId),
        response.user_message,
        { ...response.assistant_message, sources: response.sources },
      ]);
      setComposer("");
      setEmergencyNumbers(response.emergency_numbers ?? []);
      setQuota(response.usage.questions_remaining_today);
      writeQuota(response.usage.questions_remaining_today);
      pending.current = null;
      void refresh();

      if (!id) {
        skipLoad.current = response.conversation_id;
        setTitle(text.length > 64 ? `${text.slice(0, 61)}…` : text);
        navigate(`/app/chat/${response.conversation_id}`, { replace: true });
      }
    } catch (caught) {
      setMessages((current) => current.filter((message) => message.id !== tempId));
      setSendError(errorMessage(caught));
      if (caught instanceof Error && "code" in caught && caught.code === "QUOTA_EXCEEDED") {
        setQuota(0);
        writeQuota(0);
      }
    } finally {
      setSending(false);
    }
  }

  const quotaReached = quota !== null && quota <= 0;
  const lastAssistantId = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.id;

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-body font-semibold text-ink">
            {title || "Nouvelle question"}
          </h1>
          <p className="mt-0.5 truncate text-caption text-muted">
            Information encadrée · urgence évaluée par des règles
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {quota !== null && (
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-caption font-semibold",
                quotaReached ? "bg-danger-soft text-danger" : "bg-canvas text-muted",
              )}
            >
              <QuotaGauge className="mr-1 inline size-3.5 align-[-0.15em]" />
              {quota} restante{quota > 1 ? "s" : ""}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setComposer("");
              setSendError(null);
              navigate("/app/chat");
            }}
            aria-label="Nouvelle question"
            title="Nouvelle question"
            className="grid size-9 place-items-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-primary/40 hover:text-primary-deep"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite" aria-relevant="additions">
        {loading ? (
          <div className="mx-auto w-full max-w-3xl px-5 py-8">
            <MessageSkeleton />
          </div>
        ) : loadError ? (
          <div className="mx-auto w-full max-w-lg px-5 py-14">
            <div className="surface p-6 text-center">
              <span className="mx-auto grid size-10 place-items-center rounded-md bg-danger-soft text-danger">
                <AlertCircle aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-3 text-body font-semibold text-ink">
                Cette conversation est inaccessible
              </p>
              <p className="mt-1.5 text-body leading-6 text-muted">{loadError}</p>
              <div className="mt-4 flex justify-center gap-2">
                <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
                  Réessayer
                </Button>
                <Button onClick={() => navigate("/app/chat")}>Nouvelle question</Button>
              </div>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <EmptyState username={user?.username ?? ""} onAsk={(question) => void send(question)} />
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
            {messages.map((message) =>
              message.role === "user" ? (
                <motion.div
                  key={message.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="flex items-end justify-end gap-2 pl-8"
                >
                  <div className="flex max-w-[85%] flex-col items-end sm:max-w-[75%]">
                    <div className="rounded-lg rounded-br-sm bg-primary px-4 py-3 text-body leading-6 text-white">
                      {message.content}
                    </div>
                    <span className="mt-1 mr-1 text-caption text-muted">
                      {message.id.startsWith("temp-") ? "Envoi…" : formatTime(message.created_at)}
                    </span>
                  </div>
                  <span className="mb-4 grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-caption font-bold text-primary-deep">
                    {initials(user?.username ?? "?")}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={message.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26 }}
                  className="space-y-3"
                >
                  <UrgencyNotice
                    urgency={message.urgency}
                    numbers={message.id === lastAssistantId ? emergencyNumbers : []}
                  />
                  <AnswerCard message={message} conversationId={id ?? null} />
                </motion.div>
              ),
            )}

            {sending && <TypingIndicator />}
            <div ref={endRef} className="h-1" />
          </div>
        )}
      </div>

      {sendError && (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <div
            role="alert"
            className="mb-2 flex flex-col gap-2 rounded-md border border-danger/20 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
              <p className="text-small leading-5 text-danger">{sendError}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const pendingMessage = pending.current;
                  if (pendingMessage) void send(pendingMessage.text, true);
                }}
                disabled={!pending.current || sending}
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                Réessayer
              </Button>
              <button
                type="button"
                onClick={() => setSendError(null)}
                className="text-small font-medium text-danger/80 hover:underline"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {quotaReached && (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <div className="mb-2 flex items-start gap-3 rounded-md bg-warn-soft p-3">
            <img
              src="/illustrations/quota.jpg"
              alt=""
              aria-hidden="true"
              width={1024}
              height={1024}
              className="size-14 shrink-0 rounded-md object-cover mix-blend-multiply"
            />
            <p className="py-1 text-small leading-5 text-warn">
              Votre quota quotidien est atteint. Il se réinitialise à 00:00 UTC. En cas de signe
              grave, contactez les secours sans attendre.
            </p>
          </div>
        </div>
      )}

      <Composer
        value={composer}
        onChange={setComposer}
        onSubmit={() => void send(composer)}
        sending={sending}
        quotaReached={quotaReached}
      />
    </div>
  );
}

export function Chat() {
  return (
    <ConsentGate>
      <ChatScreen />
    </ConsentGate>
  );
}
