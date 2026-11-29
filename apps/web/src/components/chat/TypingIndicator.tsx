import { motion, useReducedMotion } from "framer-motion";
import { BrandMark } from "../Brand";

export function TypingIndicator() {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="flex items-start gap-3"
      role="status"
      aria-label="MediAssist prépare une réponse"
    >
      <BrandMark className="size-9 rounded-xl" />
      <div className="rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 shadow-soft">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((index) => (
            <motion.span
              key={index}
              className="size-1.5 rounded-full bg-primary/60"
              animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25], y: [0, -3, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: index * 0.14 }}
            />
          ))}
          <span className="ml-1.5 text-[11.5px] font-medium text-muted">
            Réponse prudente en préparation…
          </span>
        </div>
      </div>
    </div>
  );
}
