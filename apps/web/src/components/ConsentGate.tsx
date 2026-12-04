import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { ConsentShield } from "./icons";
import { Stagger, StaggerItem } from "./motion/Reveal";
import { Button } from "./ui/Button";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import type { Consent } from "../lib/types";
import { cn } from "../lib/cn";

export function ConsentGate({ children }: { children: ReactNode }) {
  const [consents, setConsents] = useState<Consent[] | null>(null);
  const [checked, setChecked] = useState<Set<Consent["document_type"]>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const documents = await api.consents();
      setConsents(documents);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function accept() {
    if (!consents) return;
    setSaving(true);
    setError(null);
    try {
      for (const document of consents) {
        if (document.accepted_version !== document.current_version) {
          await api.acceptConsent(document.document_type, document.current_version);
        }
      }
      setConsents(
        consents.map((document) => ({
          ...document,
          accepted_version: document.current_version,
          accepted_at: new Date().toISOString(),
        })),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 px-5 py-10" aria-busy="true">
        <div className="h-6 w-40 animate-pulse rounded-lg bg-line/60" />
        <div className="h-52 animate-pulse rounded-card bg-line/40" />
      </div>
    );
  }

  if (error && !consents) {
    return (
      <div className="mx-auto w-full max-w-xl px-5 py-14">
        <div className="surface p-6 text-center">
          <p className="text-body text-muted">{error}</p>
          <Button className="mt-4" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  const pending = (consents ?? []).filter(
    (document) => document.accepted_version !== document.current_version,
  );

  if (pending.length === 0) return <>{children}</>;

  const allChecked = pending.every((document) => checked.has(document.document_type));

  return (
    <div className="h-full overflow-y-auto px-5 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-2xl">
        <img
          src="/illustrations/consent.jpg"
          alt=""
          width={1024}
          height={1024}
          className="mb-4 size-32 object-contain"
        />
        <p className="section-label">Avant votre première question</p>
        <h1 className="mt-4 font-display text-heading leading-tight font-extrabold tracking-tight text-primary-deep sm:text-display">
          Prenez connaissance du cadre.
        </h1>
        <p className="mt-3 max-w-xl text-body leading-7 text-muted">
          MediAssist est un outil d'information et d'orientation. Il ne pose pas de diagnostic, ne
          prescrit rien et ne remplace pas une consultation. Votre acceptation est horodatée et
          versionnée.
        </p>

        <Stagger className="mt-6 space-y-3">
          {pending.map((document) => {
            const isChecked = checked.has(document.document_type);
            return (
              <StaggerItem
                as="section"
                key={document.document_type}
                className="surface overflow-hidden"
              >
                <div className="flex items-start gap-3 p-5">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md bg-primary-mist text-primary-deep">
                    <ConsentShield className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-ink">
                        {document.title}
                      </h2>
                      <span className="rounded-full bg-canvas px-2 py-0.5 text-caption font-medium text-muted">
                        v{document.current_version}
                      </span>
                    </div>
                    <p className="mt-1.5 text-body leading-6 text-muted">{document.text}</p>
                    <details className="group mt-2">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-small font-semibold text-primary hover:underline">
                        Lire le texte complet
                        <ChevronDown
                          aria-hidden="true"
                          className="size-3.5 transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <p className="mt-2 rounded-md bg-canvas p-3 text-small leading-5 text-muted">
                        {document.text}
                      </p>
                    </details>
                  </div>
                </div>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-3 border-t border-line px-5 py-3.5 text-body transition-colors",
                    isChecked ? "bg-primary-mist text-primary-deep" : "bg-surface text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                      isChecked
                        ? "border-primary bg-primary text-white"
                        : "border-line bg-surface text-transparent",
                    )}
                  >
                    <CheckCircle2 aria-hidden="true" className="size-3.5" />
                  </span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={isChecked}
                    onChange={(event) => {
                      setChecked((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(document.document_type);
                        else next.delete(document.document_type);
                        return next;
                      });
                    }}
                  />
                  J'ai lu et j'accepte ce document.
                </label>
              </StaggerItem>
            );
          })}
        </Stagger>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md bg-danger-soft px-4 py-3 text-body text-danger"
          >
            {error}
          </p>
        )}

        <Button
          size="lg"
          className="mt-5 w-full"
          disabled={!allChecked}
          loading={saving}
          onClick={() => void accept()}
        >
          Accepter et continuer
        </Button>
        <p className="mt-3 text-center text-caption leading-5 text-muted">
          Vous pourrez retrouver ces documents dans Confidentialité.
        </p>
      </div>
    </div>
  );
}
