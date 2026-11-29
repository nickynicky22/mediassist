import { useMemo, useState } from "react";
import { BookOpenCheck, Check, Copy, ExternalLink, Info, ThumbsDown, ThumbsUp } from "lucide-react";
import { BrandMark } from "../Brand";
import { useToast } from "../ui/Toast";
import { api } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { formatTime, URGENCY_META } from "../../lib/format";
import type { FeedbackRating, Message } from "../../lib/types";
import { cn } from "../../lib/cn";

function plainText(message: Message): string {
  const parts = [
    message.summary ?? "",
    ...message.sections.map((section) => `${section.title}\n${section.content}`),
  ];
  return parts.filter(Boolean).join("\n\n");
}

export function AnswerCard({
  message,
  conversationId,
}: {
  message: Message;
  conversationId: string | null;
}) {
  const { notify } = useToast();
  const [feedback, setFeedback] = useState<FeedbackRating["rating"] | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const urgency = URGENCY_META[message.urgency];
  const canonical = conversationId && /^\d+$/.test(message.id);

  const sources = useMemo(() => message.sources ?? [], [message.sources]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(plainText(message));
      setCopied(true);
      notify("Réponse copiée.", "info");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("La copie a échoué dans ce navigateur.", "error");
    }
  }

  async function sendFeedback(rating: FeedbackRating["rating"]) {
    if (!canonical || !conversationId) return;
    setFeedbackLoading(true);
    try {
      await api.feedback(conversationId, message.id, rating);
      setFeedback(rating);
      notify("Merci, votre avis a été enregistré.", "success");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setFeedbackLoading(false);
    }
  }

  return (
    <article className="flex items-start gap-3" aria-label="Réponse de MediAssist">
      <BrandMark className="mt-0.5 size-9 rounded-xl" />

      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-line bg-surface p-4 shadow-soft sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[13.5px] font-bold text-primary-deep">
                MediAssist
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                  message.urgency === "emergency" || message.urgency === "urgent"
                    ? "bg-danger-soft text-danger"
                    : message.urgency === "consultation"
                      ? "bg-warn-soft text-warn"
                      : "bg-primary-soft text-primary-deep",
                )}
              >
                {urgency.label}
              </span>
            </div>
            <span className="text-[10.5px] text-muted">{formatTime(message.created_at)}</span>
          </div>

          {message.summary && (
            <div className="mt-3 rounded-xl bg-canvas px-4 py-3">
              <p className="text-[14px] leading-6 font-medium text-ink">{message.summary}</p>
            </div>
          )}

          <div className="mt-4 space-y-4">
            {message.sections.map((section, index) => (
              <section key={`${section.title}-${index}`}>
                <h3 className="flex items-center gap-2 font-display text-[14px] font-bold text-ink">
                  <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-primary-mist text-[10.5px] font-bold text-primary-deep">
                    {index + 1}
                  </span>
                  {section.title}
                </h3>
                <p className="prose-answer mt-1.5 whitespace-pre-line pl-8">{section.content}</p>
              </section>
            ))}
          </div>

          {sources.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.12em] text-muted uppercase">
                <BookOpenCheck aria-hidden="true" className="size-3.5" />
                Sources associées
              </p>
              <ul className="mt-2 space-y-1.5">
                {sources.map((source) => (
                  <li key={`${source.label}-${source.url}`}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group flex items-start gap-2.5 rounded-xl bg-canvas p-2.5 transition-colors hover:bg-primary-mist"
                    >
                      <span className="rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {source.label}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-semibold text-ink group-hover:text-primary-deep">
                          {source.title}
                        </span>
                        <span className="block text-[11px] text-muted">{source.publisher}</span>
                      </span>
                      <ExternalLink
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0 text-muted"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-primary-mist/60 px-3 py-2.5">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <p className="text-[11px] leading-4 text-muted">
              Cette réponse est informative et ne constitue pas un diagnostic. Consultez un
              professionnel de santé pour une réponse adaptée à votre situation.
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              {message.id.startsWith("temp-") ? "Enregistrement…" : "Avis facultatif"}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void sendFeedback("helpful")}
                disabled={!canonical || feedbackLoading}
                aria-pressed={feedback === "helpful"}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50",
                  feedback === "helpful"
                    ? "bg-primary-soft text-primary-deep"
                    : "text-muted hover:bg-canvas hover:text-ink",
                )}
              >
                <ThumbsUp aria-hidden="true" className="size-3.5" />
                Utile
              </button>
              <button
                type="button"
                onClick={() => void sendFeedback("not_helpful")}
                disabled={!canonical || feedbackLoading}
                aria-pressed={feedback === "not_helpful"}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50",
                  feedback === "not_helpful"
                    ? "bg-danger-soft text-danger"
                    : "text-muted hover:bg-canvas hover:text-ink",
                )}
              >
                <ThumbsDown aria-hidden="true" className="size-3.5" />
                Pas utile
              </button>
              <span aria-hidden="true" className="mx-1 h-4 w-px bg-line" />
              <button
                type="button"
                onClick={() => void copy()}
                aria-label="Copier la réponse"
                title="Copier la réponse"
                className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-primary-deep"
              >
                {copied ? (
                  <Check aria-hidden="true" className="size-3.5" />
                ) : (
                  <Copy aria-hidden="true" className="size-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
