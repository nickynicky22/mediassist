import type { Urgency } from "./types";

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value: string | null): string {
  if (!value) return "Date inconnue";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  const today = new Date();
  const sameDay =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();

  if (sameDay) return `Aujourd'hui à ${timeFormatter.format(date)}`;
  return dateFormatter.format(date);
}

export function formatTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : timeFormatter.format(date);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export interface UrgencyMeta {
  label: string;
  description: string;
  tone: "neutral" | "info" | "warn" | "danger";
}

export const URGENCY_META: Record<Urgency, UrgencyMeta> = {
  none: { label: "Information", description: "", tone: "neutral" },
  information: {
    label: "Information générale",
    description: "Réponse informative. Elle ne constitue pas un diagnostic.",
    tone: "info",
  },
  consultation: {
    label: "Avis recommandé",
    description:
      "Ces éléments peuvent justifier un avis professionnel, surtout s'ils persistent ou s'aggravent.",
    tone: "warn",
  },
  urgent: {
    label: "Avis rapide",
    description:
      "MediAssist a repéré un signe qui nécessite un avis professionnel rapide. Ce n'est pas un diagnostic.",
    tone: "danger",
  },
  emergency: {
    label: "Orientation urgente",
    description:
      "MediAssist a repéré un signe potentiellement grave. Contactez immédiatement les secours de votre pays.",
    tone: "danger",
  },
};

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
