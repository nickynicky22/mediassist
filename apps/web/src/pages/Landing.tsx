import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Brand } from "../components/Brand";
import { Reveal, Stagger, StaggerItem } from "../components/motion/Reveal";
import { PrivacyLock, UrgencyPulse } from "../components/icons";
import { buttonClass } from "../components/ui/Button";

const steps = [
  {
    title: "Votre question est enregistrée",
    text: "De deux à deux mille caractères, rattachés à votre compte et à cette conversation seule.",
  },
  {
    title: "Les règles d'urgence passent d'abord",
    text: "Des règles déterministes, exécutées avant tout appel au modèle, repèrent les signaux qui imposent une orientation immédiate.",
  },
  {
    title: "Le consentement et le quota sont vérifiés",
    text: "Le quota du jour est décompté avant la génération. Une question refusée ne consomme rien d'autre.",
  },
  {
    title: "La réponse est rédigée en sections",
    text: "Un résumé d'une phrase, trois sections au maximum. Le format est fixé par le serveur, pas improvisé par le modèle.",
  },
  {
    title: "Les sources sont filtrées",
    text: "Seules les sources approuvées en base sont affichées. Quand il n'y en a pas, la réponse le dit au lieu d'improviser une référence.",
  },
];

const answerContents = [
  [
    "Un résumé en une phrase",
    "Rédigé à partir de la réponse, jamais présenté comme un diagnostic.",
  ],
  ["Trois sections au maximum", "Structure imposée par le serveur."],
  ["Les sources citées", "Uniquement celles approuvées dans la table des sources."],
  ["Un rappel de consulter", "Texte versionné, identique d'une réponse à l'autre."],
  ["Le quota restant", "Lu dans la table des quotas, pas dans le navigateur."],
];

const limits: [string, string, typeof UrgencyPulse | null][] = [
  ["Aucun diagnostic", "MediAssist ne confirme ni n'écarte une maladie.", null],
  ["Aucune prescription", "Il ne donne ni traitement ni posologie.", null],
  ["Pas un service d'urgence", "Il ne garantit pas détecter tous les signes graves.", UrgencyPulse],
  ["Pas un avis personnalisé", "Il ne remplace pas un professionnel de santé.", PrivacyLock],
];

const figures = [
  ["05", "étapes dans l'ordre", "Aucune n'est optionnelle."],
  ["03", "sections par réponse", "Format fixé par le serveur."],
  ["00", "source inventée", "Sans source approuvée, rien ne s'affiche."],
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

function ServiceStatus() {
  const [state, setState] = useState<"idle" | "ok" | "down">("idle");
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/health")
      .then((response) => {
        if (!active) return;
        setState(response.ok ? "ok" : "down");
        setCheckedAt(
          new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        );
      })
      .catch(() => {
        if (active) setState("down");
      });
    return () => {
      active = false;
    };
  }, []);

  if (state === "idle") return null;

  return (
    <p className="flex items-center gap-2 text-caption text-muted">
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${state === "ok" ? "bg-primary" : "bg-danger"}`}
      />
      {state === "ok" ? "Service opérationnel" : "Statut indisponible"}
      {checkedAt && <span className="tnum">· vérifié à {checkedAt}</span>}
    </p>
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
              ["Réponse", "#reponse"],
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
        {/* 1 — Ouverture : un titre éditorial sur fond profond, une capture réelle. */}
        <section className="relative overflow-hidden bg-primary-deep text-white">
          <GridLines />
          <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pt-12 pb-16 lg:grid-cols-12 lg:items-center lg:gap-14 lg:px-8 lg:pt-20 lg:pb-24">
            <Stagger className="lg:col-span-7">
              <StaggerItem
                as="p"
                className="flex items-center gap-3 text-caption font-medium tracking-[0.2em] text-white/55 uppercase"
              >
                <span aria-hidden="true" className="h-px w-8 bg-white/30" />
                Information santé sourcée
              </StaggerItem>

              <StaggerItem as="h1" className="mt-6 max-w-[19ch] text-mega text-white">
                Comprendre une information de santé,{" "}
                <em className="font-light italic text-primary-soft">sans diagnostic</em>.
              </StaggerItem>

              <StaggerItem as="p" className="mt-7 max-w-md text-base leading-7 text-white/70">
                MediAssist répond en citant ses sources et rappelle quand consulter. Le reste du
                temps, il se tait : aucune promesse de guérison, aucun avis personnalisé.
              </StaggerItem>

              <StaggerItem className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
                <Link to="/register" className={buttonClass("inverse", "lg", "gap-2")}>
                  Poser une question
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <a
                  href="#fonctionnement"
                  className="text-small font-medium text-white/80 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white/60"
                >
                  Voir comment il répond
                </a>
              </StaggerItem>

              <StaggerItem>
                <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-6">
                  {[
                    ["Sources", "approuvées en base"],
                    ["Conversations", "supprimables"],
                    ["Aucun", "diagnostic"],
                  ].map(([value, label]) => (
                    <div key={value}>
                      <dt className="font-display text-title text-white">{value}</dt>
                      <dd className="mt-1 text-caption text-white/55">{label}</dd>
                    </div>
                  ))}
                </dl>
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
                  alt="Capture d'une réponse MediAssist : résumé, sections « Ce que je peux dire », « Quand consulter », « À retenir » et avertissement de consultation."
                  width={440}
                  height={382}
                  className="w-full rounded-sm bg-white"
                />
              </div>
              <figcaption className="mt-3 text-caption text-white/50">
                Réponse réelle de l'API, mode simulé : aucune donnée de santé n'a été envoyée à un
                modèle externe.
              </figcaption>
            </Reveal>
          </div>
        </section>

        {/* 2 — Trois chiffres, un filet, aucune carte. */}
        <section aria-label="Le système en trois chiffres" className="border-b border-line">
          <Stagger
            as="dl"
            className="mx-auto grid w-full max-w-6xl grid-cols-1 divide-y divide-line px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:px-8"
          >
            {figures.map(([value, label, note]) => (
              <StaggerItem key={label} className="px-0 py-8 sm:px-8 sm:first:pl-0 sm:last:pr-0">
                <dt className="font-mono text-caption tracking-[0.18em] text-muted uppercase">
                  {label}
                </dt>
                <dd className="mt-2 font-display text-[3rem] leading-none text-primary-deep">
                  {value}
                </dd>
                <p className="mt-3 text-small text-muted">{note}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* 3 — Comment il répond : cinq étapes, dans l'ordre. */}
        <section id="fonctionnement" className="bg-surface">
          <Reveal className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-4">
              <p className="section-label">Fonctionnement</p>
              <h2 className="mt-4 text-display text-primary-deep">Comment MediAssist répond</h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-muted">
                Cinq étapes, dans cet ordre, à chaque question. Aucune n'est optionnelle.
              </p>
            </div>

            <ol className="lg:col-span-8">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-6 first:border-t-0 first:pt-0"
                >
                  <span className="tnum pt-1.5 font-mono text-small text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-title text-ink">{step.title}</h3>
                    <p className="mt-1.5 max-w-xl text-body leading-6 text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* 4 — Manifeste : une seule phrase, en grand, sur fond profond. */}
        <section className="relative overflow-hidden bg-primary-deep">
          <GridLines />
          <Reveal className="relative mx-auto w-full max-w-4xl px-5 py-16 lg:px-8 lg:py-24">
            <p className="section-label text-white/40 before:bg-white/20">Principe</p>
            <blockquote className="mt-6">
              <p className="font-display text-hero leading-[1.15] text-white">
                « Un assistant qui répond à tout est un assistant qui se trompe souvent. Ici,{" "}
                <em className="italic text-primary-soft">le silence</em> fait partie de la réponse.
                »
              </p>
              <footer className="mt-7 flex items-center gap-3 text-caption text-white/50">
                <span aria-hidden="true" className="h-px w-8 bg-white/25" />
                Principe de conception, appliqué à chaque réponse
              </footer>
            </blockquote>
          </Reveal>
        </section>

        {/* 5 — Ce que contient une réponse : une table, pas six cartes. */}
        <section id="reponse" className="mx-auto w-full max-w-6xl px-5 py-16 lg:px-8 lg:py-24">
          <Reveal className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <p className="section-label">Contenu</p>
              <h2 className="mt-4 text-display text-primary-deep">Ce que contient une réponse</h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-muted">
                Cinq éléments, toujours les mêmes. Tout le reste est coupé avant l'affichage.
              </p>
            </div>

            <div className="lg:col-span-8">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  Éléments d'une réponse et leur origine dans le système
                </caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="pb-3 text-small font-semibold text-ink">
                      Élément
                    </th>
                    <th scope="col" className="pb-3 text-small font-semibold text-ink">
                      Origine
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {answerContents.map(([element, origin]) => (
                    <tr key={element} className="border-b border-line align-top">
                      <th scope="row" className="w-2/5 py-4 pr-4 text-body font-medium text-ink">
                        {element}
                      </th>
                      <td className="py-4 text-body leading-6 text-muted">{origin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <figure className="mt-10 grid gap-5 sm:grid-cols-[1.1fr_1fr] sm:items-center">
                <img
                  src="/photos/p5-salle-vide.webp"
                  alt="Pièce vide, fauteuil et lumière naturelle près d'une fenêtre"
                  width={1200}
                  height={896}
                  loading="lazy"
                  className="w-full rounded-lg border border-line object-cover"
                />
                <figcaption className="text-body leading-6 text-muted">
                  Une réponse n'occupe jamais l'écran plus longtemps que nécessaire. Pas de
                  scrolling interminable, pas de liste de recommandations.
                </figcaption>
              </figure>
            </div>
          </Reveal>
        </section>

        {/* 6 — Limites : quatre lignes, pas quatre cartes. */}
        <section id="limites" className="border-t border-line bg-surface">
          <Reveal className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-4">
              <p className="section-label">Limites</p>
              <h2 className="mt-4 text-display text-primary-deep">
                Ce qu'il ne fera pas pour vous
              </h2>
              <p className="mt-4 max-w-sm text-body leading-6 text-muted">
                Un assistant d'information ne remplace ni un examen ni un avis médical. Ces limites
                sont écrites ici, et rappelées dans chaque réponse.
              </p>
            </div>

            <dl className="lg:col-span-8">
              {limits.map(([title, text, Icon]) => (
                <div key={title} className="border-t border-line py-5 first:border-t-0 first:pt-0">
                  <dt className="flex items-center gap-2 text-body font-semibold text-ink">
                    {Icon && <Icon className="size-4 shrink-0 text-primary" />}
                    {title}
                  </dt>
                  <dd className="mt-1 text-body leading-6 text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </section>

        {/* 7 — Appel à l'action : un panneau profond, un titre, un bouton. */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 lg:px-8 lg:py-24">
          <Reveal className="relative overflow-hidden rounded-lg bg-primary-deep px-6 py-12 text-white sm:px-12 lg:px-16 lg:py-16">
            <GridLines />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl">
                <h2 className="text-display text-white">Posez votre première question.</h2>
                <p className="mt-4 text-base leading-7 text-white/70">
                  L'inscription prend quelques secondes. Votre première réponse arrive dans le même
                  écran.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link to="/register" className={buttonClass("inverse", "lg")}>
                  Créer mon compte
                </Link>
                <Link
                  to="/login"
                  className="text-small font-medium text-white/80 underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white/60"
                >
                  J'ai déjà un compte
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 lg:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="max-w-sm">
              <Brand />
              <p className="mt-3 text-small leading-5 text-muted">
                Outil d'information et d'orientation, sans diagnostic ni prescription.
              </p>
            </div>
            <nav aria-label="Informations légales" className="flex flex-col gap-2 text-small">
              <Link to="/mentions-legales" className="text-muted hover:text-primary-deep">
                Mentions légales et données
              </Link>
              <Link to="/login" className="text-muted hover:text-primary-deep">
                Accéder à mon espace
              </Link>
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <ServiceStatus />
            <p className="text-caption text-muted">
              En cas d'urgence vitale, contactez les secours de votre pays.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
