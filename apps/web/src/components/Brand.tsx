import { Link } from "react-router-dom";
import { cn } from "../lib/cn";

/**
 * Logo MediAssist : monogramme « M » dont la barre centrale est un tracé de pouls.
 * Source : image fournie en 1024 px, détourée en deux variantes seulement
 * (encre pour les fonds clairs, blanc pour les fonds sombres). Les icônes
 * d'application (favicon, PWA) sont dérivées de la même image, voir /public/brand.
 */
const MARK_INK = "/brand/logo-mark.png";
const MARK_WHITE = "/brand/logo-mark-white.png";

export function BrandSymbol({
  className,
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "inverse";
}) {
  return (
    <img
      src={tone === "inverse" ? MARK_WHITE : MARK_INK}
      alt=""
      aria-hidden="true"
      width={512}
      height={512}
      decoding="async"
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

export function BrandMark({
  className,
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "inverse";
}) {
  return <BrandSymbol tone={tone} className={cn("size-9", className)} />;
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
      <BrandMark tone={inverse ? "inverse" : "ink"} />
      {!compact && (
        <span
          className={cn(
            "font-display text-title font-medium tracking-[-0.03em]",
            inverse ? "text-white" : "text-primary-deep",
          )}
        >
          MediAssist
        </span>
      )}
    </Link>
  );
}
