import { Link } from "react-router-dom";
import { cn } from "../lib/cn";

/**
 * Symbole maison : une bulle de parole dont le trait est un pouls.
 * La bulle reste lisible à 16 px ; le pouls ne sert qu'aux grandes tailles,
 * c'est pourquoi l'icône d'application reprend la version pleine.
 */
const BUBBLE_PATH =
  "M20 12 H44 A12 12 0 0 1 56 24 V34 A12 12 0 0 1 44 46 H32 L20 55 V46 A12 12 0 0 1 8 34 V24 A12 12 0 0 1 20 12 Z";
const PULSE_PATH = "M17 31 H24 L28 23 L34 39 L38 31 H47";

export function BrandSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <path
        d={BUBBLE_PATH}
        stroke="currentColor"
        strokeWidth="6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={PULSE_PATH}
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md bg-primary-deep text-white",
        className,
      )}
    >
      <BrandSymbol className="size-7" />
    </span>
  );
}

export function Brand({
  to = "/",
  compact = false,
  tone = "ink",
  className,
}: {
  to?: string;
  compact?: boolean;
  tone?: "ink" | "inverse";
  className?: string;
}) {
  const inverse = tone === "inverse";

  return (
    <Link
      to={to}
      className={cn("inline-flex items-center gap-2.5 rounded-md", className)}
      aria-label="MediAssist, accueil"
    >
      <BrandMark className={inverse ? "bg-white/10 text-white" : undefined} />
      {!compact && (
        <span className="flex flex-col justify-center leading-none">
          <span
            className={cn(
              "font-display text-title font-medium tracking-[-0.03em]",
              inverse ? "text-white" : "text-primary-deep",
            )}
          >
            MediAssist
          </span>
          <span
            className={cn(
              "mt-1 text-caption font-medium tracking-[0.14em] uppercase",
              inverse ? "text-white/60" : "text-muted",
            )}
          >
            Information santé
          </span>
        </span>
      )}
    </Link>
  );
}
