import { PhoneCall, ShieldAlert } from "lucide-react";
import { UrgencyPulse } from "../icons";
import type { Urgency } from "../../lib/types";
import { URGENCY_META } from "../../lib/format";
import { cn } from "../../lib/cn";

export function UrgencyNotice({ urgency, numbers = [] }: { urgency: Urgency; numbers?: string[] }) {
  if (urgency !== "consultation" && urgency !== "urgent" && urgency !== "emergency") {
    return null;
  }

  const meta = URGENCY_META[urgency];
  const critical = urgency === "urgent" || urgency === "emergency";
  const Icon = critical ? ShieldAlert : UrgencyPulse;

  return (
    <div
      role={critical ? "alert" : "status"}
      className={cn(
        "rounded-lg border p-4 sm:p-5",
        critical ? "border-danger/20 bg-danger-soft" : "border-warn/20 bg-warn-soft",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-md",
            critical ? "bg-danger text-white" : "bg-warn text-white",
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              "font-display text-body font-bold",
              critical ? "text-danger" : "text-warn",
            )}
          >
            {meta.label}
          </p>
          <p className="mt-1 text-body leading-5 text-ink/80">{meta.description}</p>

          {critical && (
            <div className="mt-3 rounded-md bg-surface/70 p-3">
              <p className="flex items-center gap-2 text-small font-semibold text-ink">
                <PhoneCall aria-hidden="true" className="size-3.5" />
                Secours
              </p>
              {numbers.length > 0 ? (
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {numbers.map((number) => (
                    <li key={number}>
                      <a
                        href={`tel:${number.replace(/[^\d+]/g, "")}`}
                        className="inline-flex min-h-9 items-center rounded-lg bg-surface px-3 text-body font-bold text-danger  hover:bg-white"
                      >
                        {number}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-small leading-5 text-muted">
                  Contactez les secours de votre pays ou rendez-vous au service d'urgence le plus
                  proche.
                </p>
              )}
              <p className="mt-2 text-caption leading-4 text-muted">
                Ce repérage automatique ne garantit pas la détection de toutes les urgences et ne
                constitue pas un diagnostic.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
