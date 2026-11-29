import { Link } from "react-router-dom";
import { cn } from "../lib/cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-primary text-white shadow-soft",
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="size-6" fill="none">
        <path
          d="M5 17h5.2l2.1-5.4 3.5 10.2 2.6-6.3 1.7 3.1H27"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24.4 9.6c1.7 1.7 1.7 4.5 0 6.2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
      <span className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/10" />
    </span>
  );
}

export function Brand({
  to = "/",
  compact = false,
  className,
}: {
  to?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "group inline-flex items-center gap-3 rounded-xl text-ink transition-opacity hover:opacity-90",
        className,
      )}
      aria-label="MediAssist, accueil"
    >
      <BrandMark className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105" />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[19px] font-extrabold tracking-tight text-primary-deep">
            MediAssist
          </span>
          <span className="mt-1 text-[11px] font-medium tracking-[0.14em] text-muted uppercase">
            Information santé
          </span>
        </span>
      )}
    </Link>
  );
}
