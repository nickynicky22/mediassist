/**
 * Icônes maison — dessin propriétaire, grille 24 × 24, trait 1,5 px,
 * bouts et jointures arrondis, couleur héritée du texte.
 * Aucune dépendance : le tracé, rien d'autre.
 */
import type { SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Bouclier dont le centre est une page de document pliée. */
export function ConsentShield(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 2.5L4.5 5.8v5.7c0 5.1 3.2 8.7 7.5 10 4.3-1.3 7.5-4.9 7.5-10V5.8L12 2.5z" />
      <path d="M9.5 8.5h3.5l1.5 1.5v5.5h-5v-7z" />
      <path d="M13 8.5v1.5h1.5" />
    </Icon>
  );
}

/** Jauge demi-cercle à cinq crans, aiguille en place de barre. */
export function QuotaGauge(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3.5 16.5a8.5 8.5 0 0 1 17 0" />
      <path d="M6.2 10.5l1.1 1.1" />
      <path d="M12 8v1.6" />
      <path d="M17.8 10.5l-1.1 1.1" />
      <path d="M12 16.5l3.6-4.2" />
      <circle cx="12" cy="16.5" r="1.4" />
    </Icon>
  );
}

/** Livre ouvert dont la page de droite est un lien sortant. */
export function SourceBook(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 6.5C10.3 5.2 7.8 4.8 4.5 5.2v12.6c3.3-.4 5.8 0 7.5 1.3" />
      <path d="M12 6.5c1.7-1.3 4.2-1.7 7.5-1.3v4.2" />
      <path d="M12 6.5v12.6" />
      <path d="M15.5 16.5l4-4" />
      <path d="M16.5 12.5h3v3" />
    </Icon>
  );
}

/** Horloge dont le cadran porte une bulle de dialogue. */
export function HistoryClock(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="11" cy="12" r="7.5" />
      <path d="M11 8v4l2.5 1.8" />
      <path d="M16.5 5.5h3.5a2 2 0 0 1 2 2v1.5a2 2 0 0 1-2 2h-1l-1.5 1.5v-1.5h-1a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z" />
    </Icon>
  );
}

/** Cadenas dont l'anse est un arc continu, comme le tracé du symbole. */
export function PrivacyLock(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7" />
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <circle cx="12" cy="15.2" r="1.1" />
    </Icon>
  );
}

/** Ligne de pouls terminée par un point plein, sans triangle d'alerte. */
export function UrgencyPulse(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M2.5 12.5H7l2-5.5 2.5 11 2-5.5H17" />
      <circle cx="20.5" cy="12.5" r="1.5" fill="currentColor" stroke="none" />
    </Icon>
  );
}
