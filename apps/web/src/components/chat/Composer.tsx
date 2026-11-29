import { useEffect, useRef, type KeyboardEvent } from "react";
import { ArrowUp, Info, LockKeyhole } from "lucide-react";
import { cn } from "../../lib/cn";

const MAX_LENGTH = 2000;

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  sending: boolean;
  disabled?: boolean;
  quotaReached?: boolean;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  sending,
  disabled = false,
  quotaReached = false,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const canSend = value.trim().length >= 2 && !sending && !disabled && !quotaReached;

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) onSubmit();
    }
  }

  return (
    <div className="border-t border-line bg-canvas/80 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-5">
      <div className="mx-auto w-full max-w-3xl">
        <div
          className={cn(
            "rounded-2xl border bg-surface p-2 shadow-soft transition-all duration-200 focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/10",
            quotaReached ? "border-line opacity-80" : "border-line",
          )}
        >
          <label htmlFor="chat-composer" className="sr-only">
            Votre question
          </label>
          <textarea
            id="chat-composer"
            ref={textareaRef}
            rows={1}
            value={value}
            maxLength={MAX_LENGTH}
            disabled={disabled || quotaReached}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={
              quotaReached
                ? "Quota atteint — réessayez après 00:00 UTC."
                : "Posez votre question sur la santé…"
            }
            className="max-h-40 min-h-11 w-full resize-none bg-transparent px-2.5 py-2.5 text-[15px] leading-6 text-ink placeholder:text-muted/60 focus:outline-none disabled:cursor-not-allowed"
          />
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
            <div className="flex min-w-0 items-center gap-1.5 text-[10.5px] leading-4 text-muted">
              <Info aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate">
                {value.length > 1600
                  ? `${value.length} / ${MAX_LENGTH}`
                  : "Informatif, sans diagnostic"}
              </span>
            </div>
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSend}
              aria-label="Envoyer la question"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white transition-all duration-200 hover:bg-primary-deep disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
            >
              {sending ? (
                <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <ArrowUp aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-col items-center justify-between gap-1 px-1 sm:flex-row">
          <p className="flex items-center gap-1.5 text-[10.5px] leading-4 text-muted">
            <LockKeyhole aria-hidden="true" className="size-3" />
            MediAssist informe et oriente. Il ne remplace pas un professionnel de santé.
          </p>
          <p className="hidden text-[10.5px] text-muted sm:block">
            Entrée pour envoyer · Maj + Entrée pour une ligne
          </p>
        </div>
      </div>
    </div>
  );
}
