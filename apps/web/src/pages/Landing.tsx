import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Brand } from "../components/Brand";
import { PrivacyLock, UrgencyPulse } from "../components/icons";
import { Reveal, Stagger, StaggerItem } from "../components/motion/Reveal";
import { buttonClass } from "../components/ui/Button";

const steps = [
  {
    title: "Votre question est enregistrée",
    text: "Rattachée à votre compte et à cette conversation seule.",
  },
  {
    title: "Les règles d'urgence passent d'abord",
    text: "Des règles déterministes repèrent les signaux qui imposent une orientation immédiate.",
  },
  {
    title: "Le consentement et le quota sont vérifiés",
    text: "Une question refusée ne consomme rien.",
  },
  {
    title: "La réponse est rédigée en sections",
    text: "Un résumé, trois sections au maximum, un format fixé par le serveur.",
  },
  {
    title: "Les sources sont filtrées",
    text: "Seules les sources approuvées s'affichent ; sinon, la réponse le dit.",
  },
];

const limits: [string, string, typeof UrgencyPulse | null][] = [
  ["Aucun diagnostic", "Il ne confirme ni n'écarte une maladie.", null],
  ["Aucune prescription", "Ni traitement, ni posologie.", null],
  ["Pas un service d'urgence", "Il ne détecte pas tous les signes graves.", UrgencyPulse],
  ["Pas un avis personnalisé", "Il ne remplace pas un professionnel de santé.", PrivacyLock],
];

/** Filet vertical discret : une trame, pas un dégradé. */
function GridLines() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-[0.07]"
      style={{
        backgroundImage: "repeating-linear-gradient(to right, #ffffff 0 1px, transparent 1px 25%)",
      }}
    />
  );
}

export function Landing() {
  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-primary-deep">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 lg:h-18 lg:px-8">
          <Brand tone="inverse" />
          <nav aria-label="Sections" className="hidden items-center gap-8 md:flex">
            {[
              ["Fonctionnement", "#fonctionnement"],
              ["Limites", "#limites"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="text-small text-white/65 transition-colors hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="hidden text-small font-medium text-white/80 hover:text-white sm:block"
            >
              Se connecter
            </Link>
            <Link to="/register" className={buttonClass("inverse", "sm")}>
              Créer un compte
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu">
        {/* 1 — Ouverture : un titre, une phrase, une capture réelle. */}
        <section className="relative overflow-hidden bg-primary-deep text-white">
          <GridLines />
          <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 pt-14 pb-16 lg:grid-cols-12 lg:items-center lg:gap-14 lg:px-8 lg:pt-20 lg:pb-24">
            <Stagger className="lg:col-span-7">
              <StaggerItem as="h1" className="max-w-[19ch] text-mega text-white">
                Comprendre une information de santé,{" "}
                <em className="font-light italic text-primary-soft">sans diagnostic</em>.
              </StaggerItem>

              <StaggerItem as="p" className="mt-6 max-w-md text-base leading-7 text-white/70">
                Il répond en citant ses sources et rappelle quand consulter. Aucune promesse de
                guérison, aucun avis personnalisé.
              </StaggerItem>

              <StaggerItem className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link to="/register" className={buttonClass("inverse", "lg", "gap-2")}>
                  Poser une question
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <a
                  href="#fonctionnement"
                  className="text-small font-medium text-white/80 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white/60"
                >
                  Comment ça marche
                </a>
              </StaggerItem>
            </Stagger>

            <Reveal as="figure" className="lg:col-span-5" delay={0.1}>
              <div className="rounded-lg border border-white/15 bg-white/5 p-2">
                <div className="mb-2 flex items-center gap-1.5 px-2 py-1">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-white/25" />
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-white/25" />
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-white/25" />
                  <span className="ml-2 font-mono text-caption tracking-wide text-white/40">
                    mediassist / réponse
                  </span>
                </div>
                <img
                  src="/product/answer.png"
                  alt="Capture d'une réponse MediAssist : résumé, sections « Ce que je peux dire », « Quand consulter » et avertissement de consultation."
                  width={440}
                  height={382}
                  className="w-full rounded-sm bg-white"
                />
              </div>
              <figcaption className="mt-3 text-caption text-white/50">
                Réponse réelle de l'API, mode simulé : aucune donnée de santé envoyée à un modèle
                externe.
              </figcaption>
            </Reveal>
          </div>
        </section>

        {/* 2 — Comment il répond : cinq étapes, une ligne chacune. */}
        <section id="fonctionnement" className="bg-surface">
          <Reveal className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-4">
              <p className="section-label">Fonctionnement</p>
              <h2 className="mt-4 text-display text-primary-deep">Comment il répond</h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-muted">
                Cinq étapes, dans cet ordre, à chaque question.
              </p>
            </div>

            <ol className="lg:col-span-8">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-5 first:border-t-0 first:pt-0"
                >
                  <span className="tnum pt-1 font-mono text-small text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-title text-ink">{step.title}</h3>
                    <p className="mt-1 max-w-xl text-body leading-6 text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* 3 — Limites : quatre lignes, deux colonnes. */}
        <section id="limites" className="border-t border-line bg-primary-deep">
          <GridLines />
          <Reveal className="relative mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-4">
              <p className="section-label text-white/40 before:bg-white/20">Limites</p>
              <h2 className="mt-4 text-display text-white">Ce qu'il ne fera pas</h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-white/60">
                Un assistant d'information ne remplace ni un examen ni un avis médical.
              </p>
            </div>

            <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:col-span-8">
              {limits.map(([title, text, Icon]) => (
                <div key={title} className="border-t border-white/15 pt-4">
                  <dt className="flex items-center gap-2 text-body font-semibold text-white">
                    {Icon && <Icon className="size-4 shrink-0 text-primary-soft" />}
                    {title}
                  </dt>
                  <dd className="mt-1 text-body leading-6 text-white/60">{text}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </section>

        {/* 4 — Un seul appel à l'action. */}
        <section className="mx-auto w-full max-w-6xl px-5 py-14 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-6 border-t border-line pt-10 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-lg">
              <h2 className="text-display text-primary-deep">Posez votre première question.</h2>
              <p className="mt-3 text-body leading-6 text-muted">
                L'inscription prend quelques secondes.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/register" className={buttonClass("primary", "lg")}>
                Créer mon compte
              </Link>
              <Link
                to="/login"
                className="text-small font-medium text-primary-deep underline decoration-line underline-offset-4 hover:decoration-primary"
              >
                J'ai déjà un compte
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <Brand />
          <nav
            aria-label="Informations légales"
            className="flex flex-wrap items-center gap-6 text-small"
          >
            <Link to="/mentions-legales" className="text-muted hover:text-primary-deep">
              Mentions légales
            </Link>
            <Link to="/login" className="text-muted hover:text-primary-deep">
              Mon espace
            </Link>
            <p className="text-caption text-muted">
              Urgence vitale : contactez les secours de votre pays.
            </p>
          </nav>
        </div>
      </footer>
    </div>
  );
}
