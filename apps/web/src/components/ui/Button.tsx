import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-55 active:translate-y-px motion-safe:active:scale-[0.99]";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-deep",
  secondary: "bg-primary-soft text-primary-deep hover:bg-[#cfe9e3]",
  outline: "border border-line bg-surface text-ink hover:border-primary/40 hover:bg-primary-mist",
  ghost: "text-muted hover:bg-primary-mist hover:text-primary-deep",
  danger: "bg-danger text-white hover:bg-[#981f18]",
  /* Pour les fonds profonds : le bouton devient la surface claire. */
  inverse: "bg-white text-primary-deep hover:bg-primary-soft",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-body",
  md: "min-h-11 px-4 text-body",
  lg: "min-h-12 px-6 text-base",
};

export function buttonClass(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
