import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Baby,
  Brain,
  HeartPulse,
  Leaf,
  Search,
  ShieldCheck,
  Stethoscope,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Category {
  title: string;
  description: string;
  icon: LucideIcon;
  question: string;
  tint: string;
}

const categories: Category[] = [
  {
    title: "Maladies infectieuses",
    description: "Infections courantes, transmission et prévention.",
    icon: ShieldCheck,
    question: "Qu'est-ce que le paludisme et comment s'en protéger ?",
    tint: "bg-[#e8f6f2] text-[#0f5f58]",
  },
  {
    title: "Santé cardiovasculaire",
    description: "Cœur, tension artérielle et facteurs de risque.",
    icon: HeartPulse,
    question: "Comment prévenir l'hypertension artérielle ?",
    tint: "bg-[#fdeeee] text-[#a8342b]",
  },
  {
    title: "Santé respiratoire",
    description: "Respiration, asthme et qualité de l'air.",
    icon: Wind,
    question: "Quels sont les signes d'une gêne respiratoire à surveiller ?",
    tint: "bg-[#eaf2fb] text-[#1d4e89]",
  },
  {
    title: "Santé digestive",
    description: "Digestion, hydratation et troubles fréquents.",
    icon: Activity,
    question: "Comment reconnaître les symptômes de la déshydratation ?",
    tint: "bg-[#fdf4e3] text-[#8a5a00]",
  },
  {
    title: "Santé mentale",
    description: "Stress, sommeil et équilibre émotionnel.",
    icon: Brain,
    question: "Pourquoi le sommeil est-il important pour la santé mentale ?",
    tint: "bg-[#f0eefb] text-[#5a4a9b]",
  },
  {
    title: "Nutrition",
    description: "Alimentation équilibrée et repères généraux.",
    icon: Leaf,
    question: "Quels sont les grands principes d'une alimentation équilibrée ?",
    tint: "bg-[#edf6e8] text-[#3f7a2a]",
  },
  {
    title: "Santé maternelle",
    description: "Grossesse, suivi et signes à signaler.",
    icon: Baby,
    question: "Quels signes pendant la grossesse doivent faire consulter rapidement ?",
    tint: "bg-[#fdeef5] text-[#9b3b6a]",
  },
  {
    title: "Santé infantile",
    description: "Fièvre, hydratation et repères chez l'enfant.",
    icon: Stethoscope,
    question: "Quand faut-il consulter pour une fièvre chez un jeune enfant ?",
    tint: "bg-[#e9f4fb] text-[#1f6c8f]",
  },
  {
    title: "Prévention",
    description: "Habitudes, dépistage et suivi régulier.",
    icon: ShieldCheck,
    question: "Quelles habitudes simples aident à prévenir les maladies chroniques ?",
    tint: "bg-[#e8f6f2] text-[#0f5f58]",
  },
  {
    title: "Hygiène et bien-être",
    description: "Hygiène quotidienne et gestes de base.",
    icon: Leaf,
    question: "Quels gestes d'hygiène réduisent le risque d'infection ?",
    tint: "bg-[#fdf4e3] text-[#8a5a00]",
  },
];

export function Explore() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return categories;
    return categories.filter(
      (category) =>
        category.title.toLowerCase().includes(needle) ||
        category.description.toLowerCase().includes(needle),
    );
  }, [query]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
        <p className="text-caption font-semibold tracking-[0.14em] text-brand uppercase">
          Explorer
        </p>
        <h1 className="mt-1.5 font-display text-heading leading-tight font-extrabold tracking-tight text-primary-deep">
          Choisir un sujet, poser une question.
        </h1>
        <p className="mt-2 max-w-2xl text-body leading-6 text-muted">
          Ces entrées ne sont pas des fiches de diagnostic. Elles ouvrent l'assistant avec une
          question pré-remplie, à laquelle vous pouvez ajouter votre propre contexte.
        </p>

        <div className="relative mt-6 max-w-md">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
          />
          <label htmlFor="explore-search" className="sr-only">
            Rechercher un sujet
          </label>
          <input
            id="explore-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un thème…"
            className="h-11 w-full rounded-md border border-line bg-surface pr-4 pl-10 text-body text-ink placeholder:text-muted/60 focus:border-brand focus:ring-4 focus:ring-brand/10 focus:outline-none"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="surface mt-6 px-6 py-12 text-center">
            <img
              src="/illustrations/empty-explore.jpg"
              alt=""
              width={1024}
              height={1024}
              className="mx-auto size-28 object-contain"
            />
            <p className="mt-2 text-title text-ink">Aucun thème trouvé</p>
            <p className="mt-1.5 text-body text-muted">
              Essayez un autre mot, ou posez directement votre question à l'assistant.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((category) => (
              <button
                key={category.title}
                type="button"
                onClick={() =>
                  navigate(`/app/chat?prompt=${encodeURIComponent(category.question)}`)
                }
                className="group flex h-full flex-col rounded-card border border-line bg-surface p-5 text-left  transition-all duration-200 hover:border-primary/30"
              >
                <span className={`grid size-10 place-items-center rounded-md ${category.tint}`}>
                  <category.icon aria-hidden="true" className="size-5" />
                </span>
                <span className="mt-4 font-display text-base font-bold text-ink">
                  {category.title}
                </span>
                <span className="mt-1.5 flex-1 text-small leading-5 text-muted">
                  {category.description}
                </span>
                <span className="mt-3 flex items-center gap-1.5 text-caption font-semibold text-primary">
                  Poser une question
                  <ArrowRight
                    aria-hidden="true"
                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 rounded-lg border border-line bg-surface/60 p-5">
          <p className="text-small font-semibold text-ink">Un principe simple</p>
          <p className="mt-1 text-small leading-5 text-muted">
            Explorer ne classe pas les maladies et ne propose pas de diagnostic automatique. Les
            réponses dépendent du corpus validé disponible et restent informatives.
          </p>
        </div>
      </div>
    </div>
  );
}
