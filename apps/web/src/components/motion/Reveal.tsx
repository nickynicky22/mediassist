import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DURATION, EASE, fadeUp, listItem, listStagger } from "../../lib/motion";

type Tag = "div" | "ul" | "ol" | "section" | "li" | "p" | "h1" | "h2" | "figure" | "dl";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Retard en secondes, pour une cascade manuelle. */
  delay?: number;
  as?: Tag;
  /** Part du bloc qui doit être visible pour déclencher (0 → 1). */
  amount?: number;
}

/**
 * Apparition au défilement, une seule fois.
 * Le contenu reste lisible sans JavaScript : l'état final est le contenu réel.
 */
export function Reveal({ children, className, delay = 0, as = "div", amount = 0.2 }: RevealProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    if (as === "ul") return <ul className={className}>{children}</ul>;
    if (as === "ol") return <ol className={className}>{children}</ol>;
    if (as === "section") return <section className={className}>{children}</section>;
    if (as === "li") return <li className={className}>{children}</li>;
    if (as === "p") return <p className={className}>{children}</p>;
    if (as === "h1") return <h1 className={className}>{children}</h1>;
    if (as === "h2") return <h2 className={className}>{children}</h2>;
    if (as === "figure") return <figure className={className}>{children}</figure>;
    if (as === "dl") return <dl className={className}>{children}</dl>;
    return <div className={className}>{children}</div>;
  }

  const common = {
    className,
    initial: "hidden" as const,
    whileInView: "show" as const,
    viewport: { once: true, amount },
    variants: fadeUp,
    transition: { duration: DURATION.slow, ease: EASE, delay },
  };

  if (as === "ul") return <motion.ul {...common}>{children}</motion.ul>;
  if (as === "ol") return <motion.ol {...common}>{children}</motion.ol>;
  if (as === "section") return <motion.section {...common}>{children}</motion.section>;
  if (as === "li") return <motion.li {...common}>{children}</motion.li>;
  if (as === "p") return <motion.p {...common}>{children}</motion.p>;
  if (as === "h1") return <motion.h1 {...common}>{children}</motion.h1>;
  if (as === "h2") return <motion.h2 {...common}>{children}</motion.h2>;
  if (as === "figure") return <motion.figure {...common}>{children}</motion.figure>;
  if (as === "dl") return <motion.dl {...common}>{children}</motion.dl>;
  return <motion.div {...common}>{children}</motion.div>;
}

/** Conteneur d'une liste : chaque enfant arrive juste après le précédent. */
export function Stagger({
  children,
  className,
  as = "div",
  amount = 0.15,
}: Omit<RevealProps, "delay">) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    if (as === "ul") return <ul className={className}>{children}</ul>;
    if (as === "ol") return <ol className={className}>{children}</ol>;
    if (as === "section") return <section className={className}>{children}</section>;
    if (as === "dl") return <dl className={className}>{children}</dl>;
    return <div className={className}>{children}</div>;
  }

  const common = {
    className,
    initial: "hidden" as const,
    whileInView: "show" as const,
    viewport: { once: true, amount },
    variants: listStagger,
  };

  if (as === "ul") return <motion.ul {...common}>{children}</motion.ul>;
  if (as === "ol") return <motion.ol {...common}>{children}</motion.ol>;
  if (as === "section") return <motion.section {...common}>{children}</motion.section>;
  if (as === "dl") return <motion.dl {...common}>{children}</motion.dl>;
  return <motion.div {...common}>{children}</motion.div>;
}

export function StaggerItem({
  children,
  className,
  as = "div",
}: Pick<RevealProps, "children" | "className" | "as">) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    if (as === "li") return <li className={className}>{children}</li>;
    if (as === "section") return <section className={className}>{children}</section>;
    if (as === "p") return <p className={className}>{children}</p>;
    if (as === "h1") return <h1 className={className}>{children}</h1>;
    if (as === "h2") return <h2 className={className}>{children}</h2>;
    return <div className={className}>{children}</div>;
  }

  const common = { className, variants: listItem };

  if (as === "li") return <motion.li {...common}>{children}</motion.li>;
  if (as === "section") return <motion.section {...common}>{children}</motion.section>;
  if (as === "p") return <motion.p {...common}>{children}</motion.p>;
  if (as === "h1") return <motion.h1 {...common}>{children}</motion.h1>;
  if (as === "h2") return <motion.h2 {...common}>{children}</motion.h2>;
  return <motion.div {...common}>{children}</motion.div>;
}
