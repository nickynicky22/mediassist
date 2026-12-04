import type { Transition, Variants } from "framer-motion";

/**
 * Un seul vocabulaire d'animation pour toute l'application.
 *
 * Règles tenues partout :
 * - 240 à 460 ms : perceptible, jamais gênant ;
 * - déplacement de 6 à 14 px, pas de zoom ni de rebond ;
 * - une seule courbe, celle qui ralentit en arrivant ;
 * - `useReducedMotion` coupe tout, mouvement et opacité.
 */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const DURATION = {
  quick: 0.22,
  base: 0.34,
  slow: 0.46,
} as const;

/** Ressort des indicateurs qui glissent d'un élément à l'autre (navigation). */
export const SPRING: Transition = { type: "spring", stiffness: 420, damping: 34, mass: 0.7 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE } },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DURATION.quick, ease: EASE } },
};

/** Conteneur : ses enfants apparaissent en cascade courte. */
export const listStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.03 } },
};

export const listItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.quick, ease: EASE } },
};
