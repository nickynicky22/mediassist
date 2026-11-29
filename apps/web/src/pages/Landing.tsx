import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Clock3,
  Compass,
  HeartPulse,
  History,
  LockKeyhole,
  MessageSquare,
  Quote,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Brand } from "../components/Brand";
import { buttonClass } from "../components/ui/Button";
import { cn } from "../lib/cn";

const sampleQuestions = [
  "Qu'est-ce que le paludisme ?",
  "Comment reconnaître les symptômes de la déshydratation ?",
  "Comment prévenir l'hypertension ?",
  "Pourquoi est-il important de dormir suffisamment ?",
];

const features = [
  {
    icon: MessageSquare,
    title: "Des réponses structurées",
    text: "Un résumé, des sections lisibles et un avertissement clair, plutôt qu'un bloc de texte.",
  },
  {
    icon: TriangleAlert,
    title: "Une orientation prudente",
    text: "Les signaux préoccupants sont repérés par des règles déterministes, avant tout appel au modèle.",
  },
  {
    icon: BookOpenCheck,
    title: "Des sources vérifiables",
    text: "Seules les sources approuvées en base sont affichées. Aucune référence n'est inventée.",
  },
  {
    icon: LockKeyhole,
    title: "Vos conversations à vous",
    text: "Chaque échange est rattaché à votre compte. Une conversation étrangère reste inaccessible.",
  },
  {
    icon: History,
    title: "Un historique maîtrisé",
    text: "Retrouvez, rouvrez ou supprimez vos conversations. La suppression est définitive.",
  },
  {
    icon: Clock3,
    title: "Un quota transparent",
    text: "Le nombre de questions restantes est affiché, sans surprise ni promesse de disponibilité.",
  },
];

const steps = [
  {
    number: "01",
    title: "Posez votre question",
    text: "En langage naturel, comme vous le feriez avec un professionnel. Deux à deux mille caractères.",
  },
  {
    number: "02",
    title: "MediAssist vérifie le contexte",
    text: "Les règles d'urgence, votre consentement et votre quota sont contrôlés avant toute réponse.",
  },
  {
    number: "03",
    title: "Lisez, puis décidez",
    text: "La réponse informe et oriente. Elle ne remplace jamais un avis médical ni un examen.",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

export function Landing() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-dvh overflow-x-hidden bg-canvas">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>

      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/60 bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between px-5 lg:px-8">
          <Brand />
          <nav aria-label="Sections de présentation" className="hidden items-center gap-7 md:flex">
            <a
              className="text-[13.5px] font-medium text-muted hover:text-primary-deep"
              href="#fonctionnement"
            >
              Fonctionnement
            </a>
            <a
              className="text-[13.5px] font-medium text-muted hover:text-primary-deep"
              href="#limites"
            >
              Limites
            </a>
            <a
              className="text-[13.5px] font-medium text-muted hover:text-primary-deep"
              href="#confidentialite"
            >
              Confidentialité
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="hidden min-h-10 items-center rounded-xl px-3 text-[13.5px] font-semibold text-ink hover:bg-white sm:inline-flex"
            >
              Se connecter
            </Link>
            <Link to="/register" className={buttonClass("primary", "sm")}>
              Rejoindre le pilote
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu" className="ambient-glow">
        <section className="mx-auto grid w-full max-w-6xl gap-14 px-5 pt-32 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:px-8 lg:pt-40 lg:pb-28">
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
          >
            <motion.span variants={fadeUp} className="eyebrow">
              <Sparkles aria-hidden="true" className="size-3.5" />
              Assistant d'information santé
            </motion.span>
            <motion.h1
              variants={fadeUp}
              className="mt-6 max-w-xl font-display text-[42px] leading-[1.05] font-extrabold tracking-[-0.03em] text-primary-deep sm:text-[58px]"
            >
              Votre santé,
              <br />
              mieux comprise.
            </motion.h1>
            <motion.p
              variants={fadeUp}
              className="mt-6 max-w-lg text-[16.5px] leading-7 text-muted"
            >
              MediAssist aide à comprendre les maladies, les symptômes et la prévention grâce à un
              assistant d'information encadré. Des réponses calmes, structurées et prudentes —
              jamais un diagnostic.
            </motion.p>

            <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className={buttonClass("primary", "lg", "gap-2")}>
                Poser une question
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <a href="#fonctionnement" className={buttonClass("outline", "lg")}>
                Découvrir MediAssist
              </a>
            </motion.div>

            <motion.ul variants={fadeUp} className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
              {[
                "Aucun diagnostic",
                "Aucune source inventée",
                "Suppression définitive possible",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-[13px] font-medium text-muted"
                >
                  <span className="grid size-5 place-items-center rounded-full bg-primary-soft text-primary-deep">
                    <Check aria-hidden="true" className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </motion.ul>
          </motion.div>

          <div className="relative mx-auto w-full max-w-[470px]">
            <div
              aria-hidden="true"
              className="absolute inset-x-6 top-10 h-[340px] rounded-[36px] bg-primary/15 blur-3xl"
            />
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 28, rotate: 1.5 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
              className="relative rounded-[28px] border border-white bg-surface/95 p-4 shadow-float backdrop-blur sm:p-5"
            >
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="relative grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-deep">
                    <HeartPulse aria-hidden="true" className="size-4" />
                    <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-brand ring-2 ring-surface" />
                  </span>
                  <div>
                    <p className="font-display text-[13.5px] font-bold text-ink">MediAssist</p>
                    <p className="text-[11px] text-muted">Assistant d'information</p>
                  </div>
                </div>
                <span className="rounded-full bg-primary-mist px-2.5 py-1 text-[10.5px] font-semibold text-primary">
                  Mode prudent
                </span>
              </div>

              <div className="mt-4 flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[13.5px] leading-6 text-white">
                  Quels sont les symptômes du paludisme et quand consulter ?
                </p>
              </div>

              <div className="mt-3 rounded-2xl border border-line bg-canvas/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-primary-deep">
                    Information générale
                  </span>
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
                    Réponse structurée
                  </span>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-5 text-muted">
                  MediAssist présente des repères généraux, distingue ce qui est incertain et
                  rappelle quand demander un avis professionnel.
                </p>
                <div className="mt-3 space-y-2">
                  {["Ce qu'il faut savoir", "Quand consulter", "À retenir"].map((title, index) => (
                    <div
                      key={title}
                      className="flex items-center gap-2.5 rounded-xl bg-surface p-2.5"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-primary-mist text-[10px] font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="text-[12px] font-medium text-ink">{title}</span>
                      <span className="ml-auto h-1.5 w-10 rounded-full bg-line" />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[10.5px] text-muted">
                  <ShieldCheck aria-hidden="true" className="size-3.5 text-brand" />
                  Sources affichées uniquement si validées en base
                </div>
              </div>

              <p className="mt-3 px-1 text-[10.5px] leading-4 text-muted">
                Cette réponse est informative et ne constitue pas un diagnostic.
              </p>
            </motion.div>

            <motion.div
              aria-hidden="true"
              animate={reduceMotion ? undefined : { y: [0, -9, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-11 left-4 hidden items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-float sm:flex"
            >
              <span className="grid size-7 place-items-center rounded-lg bg-danger-soft text-danger">
                <TriangleAlert className="size-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-ink">Urgence repérée</p>
                <p className="text-[10px] text-muted">Orientation immédiate</p>
              </div>
            </motion.div>

            <motion.div
              aria-hidden="true"
              animate={reduceMotion ? undefined : { y: [0, 8, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
              className="absolute right-4 -bottom-9 hidden items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-float sm:flex"
            >
              <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary-deep">
                <BookOpenCheck className="size-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-ink">Sources vérifiées</p>
                <p className="text-[10px] text-muted">Aucune référence inventée</p>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="fonctionnement" className="border-y border-line/70 bg-surface/60 py-20">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="max-w-2xl">
              <span className="eyebrow">Fonctionnement</span>
              <h2 className="mt-4 font-display text-[32px] leading-tight font-bold tracking-tight text-primary-deep sm:text-[38px]">
                Trois étapes, aucune promesse excessive.
              </h2>
              <p className="mt-4 text-[15.5px] leading-7 text-muted">
                MediAssist ne devine pas votre état de santé. Il met à disposition une information
                générale, dans un cadre explicite et vérifiable.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => (
                <motion.article
                  key={step.number}
                  initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.4, delay: index * 0.06 }}
                  className="surface p-6"
                >
                  <span className="font-display text-[28px] font-extrabold text-primary-soft">
                    {step.number}
                  </span>
                  <h3 className="mt-3 font-display text-[17px] font-bold text-ink">{step.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-6 text-muted">{step.text}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <span className="eyebrow">Conçu pour être utile</span>
                <h2 className="mt-4 font-display text-[32px] leading-tight font-bold tracking-tight text-primary-deep sm:text-[38px]">
                  Une expérience calme, du premier mot à la source.
                </h2>
              </div>
              <p className="max-w-xs text-[13.5px] leading-6 text-muted">
                Chaque composant sert la compréhension : rien n'est ajouté pour impressionner.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, index) => (
                <motion.article
                  key={feature.title}
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.36, delay: (index % 3) * 0.05 }}
                  className="group rounded-card border border-line bg-surface p-6 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-float"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary-mist text-primary-deep transition-colors group-hover:bg-primary-soft">
                    <feature.icon aria-hidden="true" className="size-5" />
                  </span>
                  <h3 className="mt-4 font-display text-[16px] font-bold text-ink">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-6 text-muted">{feature.text}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-primary-deep py-20 text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-semibold tracking-wide text-white/90 uppercase">
                <Compass aria-hidden="true" className="size-3.5" />
                Exemples de questions
              </span>
              <h2 className="mt-5 font-display text-[32px] leading-tight font-bold tracking-tight sm:text-[38px]">
                Par où commencer ?
              </h2>
              <p className="mt-4 max-w-md text-[14.5px] leading-7 text-white/70">
                Vous pouvez poser une question sur une maladie, un symptôme, la prévention ou un
                terme médical. Les exemples ci-dessous ouvrent l'assistant avec la question
                pré-remplie.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {sampleQuestions.map((question, index) => (
                <li key={question}>
                  <Link
                    to={`/app/chat?prompt=${encodeURIComponent(question)}`}
                    className="group flex h-full items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4 transition-colors hover:border-white/25 hover:bg-white/[0.1]"
                  >
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-[11px] font-bold text-white/80">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[13.5px] leading-6 font-medium text-white/90">
                      {question}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="limites" className="py-20">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="rounded-[28px] border border-line bg-surface p-6 shadow-soft sm:p-10">
              <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <span className="eyebrow">Ce que MediAssist ne fait pas</span>
                  <h2 className="mt-4 font-display text-[30px] leading-tight font-bold tracking-tight text-primary-deep">
                    Les limites font partie du produit.
                  </h2>
                  <p className="mt-4 text-[14px] leading-7 text-muted">
                    Un assistant d'information ne remplace ni un examen, ni un avis médical. Ces
                    limites sont explicites à chaque étape.
                  </p>
                </div>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Aucun diagnostic", "Il ne confirme ni n'écarte une maladie."],
                    ["Aucune prescription", "Il ne donne ni traitement ni posologie."],
                    [
                      "Pas un service d'urgence",
                      "Il ne garantit pas détecter tous les signes graves.",
                    ],
                    ["Pas un avis personnalisé", "Il ne remplace pas un professionnel de santé."],
                  ].map(([title, text]) => (
                    <li key={title} className="rounded-2xl bg-canvas p-4">
                      <p className="flex items-center gap-2 text-[13px] font-bold text-ink">
                        <span className="grid size-5 place-items-center rounded-full bg-danger-soft text-danger">
                          <span aria-hidden="true" className="text-[11px] font-bold">
                            ×
                          </span>
                        </span>
                        {title}
                      </p>
                      <p className="mt-1.5 pl-7 text-[12.5px] leading-5 text-muted">{text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="confidentialite" className="pb-20">
          <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 lg:grid-cols-2 lg:px-8">
            <div className="rounded-[28px] bg-primary-mist p-7 sm:p-9">
              <span className="grid size-11 place-items-center rounded-2xl bg-surface text-primary-deep shadow-soft">
                <ShieldCheck aria-hidden="true" className="size-5" />
              </span>
              <h2 className="mt-5 font-display text-[25px] leading-tight font-bold text-primary-deep">
                Vos données restent votre sujet.
              </h2>
              <p className="mt-3 text-[14px] leading-7 text-muted">
                Vos conversations servent à vous répondre et à vous permettre de les retrouver. Vous
                pouvez les supprimer, exporter vos données ou supprimer votre compte.
              </p>
              <a
                href="#confidentialite"
                className="mt-6 inline-flex items-center gap-2 text-[13.5px] font-semibold text-primary-deep hover:underline"
              >
                Lire la notice de confidentialité
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>
            <div className="rounded-[28px] border border-line bg-surface p-7 sm:p-9">
              <span className="grid size-11 place-items-center rounded-2xl bg-canvas text-primary-deep">
                <Quote aria-hidden="true" className="size-5" />
              </span>
              <h2 className="mt-5 font-display text-[25px] leading-tight font-bold text-primary-deep">
                Un ton qui ne dramatise pas.
              </h2>
              <p className="mt-3 text-[14px] leading-7 text-muted">
                MediAssist dit l'incertitude, oriente sans alarmer et réserve l'urgence aux signaux
                qui la justifient. Aucune formule ne prétend garantir votre santé.
              </p>
              <p className="mt-6 rounded-xl border border-line bg-canvas px-4 py-3 text-[12.5px] leading-5 text-muted">
                MediAssist informe et oriente. Il ne remplace pas un professionnel de santé.
              </p>
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="relative overflow-hidden rounded-[32px] bg-primary px-6 py-12 text-center text-white shadow-glow sm:px-12">
              <div
                aria-hidden="true"
                className="absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-24 -left-10 size-64 rounded-full bg-primary-soft/20 blur-2xl"
              />
              <h2 className="relative font-display text-[32px] leading-tight font-extrabold tracking-tight sm:text-[40px]">
                Comprendre votre santé, simplement.
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-[14.5px] leading-7 text-white/80">
                L'accès se fait sur invitation pendant le pilote. Trois comptes sont disponibles.
              </p>
              <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  to="/register"
                  className={buttonClass(
                    "secondary",
                    "lg",
                    "bg-white text-primary-deep hover:bg-white/90",
                  )}
                >
                  Créer mon compte
                </Link>
                <Link
                  to="/login"
                  className={buttonClass(
                    "outline",
                    "lg",
                    "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white",
                  )}
                >
                  J'ai déjà un compte
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <Brand />
          <p className={cn("max-w-md text-[12px] leading-5 text-muted")}>
            Projet pilote. MediAssist est un outil d'information et d'orientation, sans diagnostic
            ni prescription. En cas d'urgence, contactez les secours de votre pays.
          </p>
        </div>
      </footer>
    </div>
  );
}
