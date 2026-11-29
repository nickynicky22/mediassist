import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpenCheck,
  Database,
  Download,
  FileText,
  LockKeyhole,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatDate } from "../lib/format";
import type { Consent } from "../lib/types";

const sections = [
  {
    icon: Database,
    title: "Données collectées",
    body: [
      "Votre pseudonyme, votre adresse email et votre rôle dans le pilote.",
      "Vos conversations, les réponses reçues et les avis que vous laissez.",
      "Les versions de documents acceptées, avec leur date.",
      "Des journaux techniques sans contenu médical : action, identifiant, adresse IP hachée.",
    ],
  },
  {
    icon: UserRound,
    title: "Ce qui n'est pas demandé",
    body: [
      "Aucun nom complet, numéro de téléphone, adresse postale, photo ou donnée bancaire.",
      "Aucun identifiant de santé national ou dossier médical.",
      "Aucune géolocalisation.",
    ],
  },
  {
    icon: Sparkles,
    title: "Usage des échanges",
    body: [
      "Vos messages servent à produire la réponse, à afficher l'historique et à respecter les quotas.",
      "Par défaut, le chat est en mode simulé : aucune question n'est envoyée à un fournisseur d'IA.",
      "Si l'administrateur active le mode réel, la question et le contexte récent sont transmis au fournisseur retenu. Ce choix doit être documenté et conforme aux engagements de non-entraînement et de rétention.",
      "Aucune donnée n'est utilisée pour entraîner un modèle par MediAssist.",
    ],
  },
  {
    icon: LockKeyhole,
    title: "Sécurité et session",
    body: [
      "Les mots de passe sont stockés sous forme de hash, jamais en clair.",
      "Le jeton de session est conservé dans le stockage local de ce navigateur pour maintenir la connexion. La déconnexion le supprime.",
      "L'accès aux conversations est filtré côté serveur : une conversation appartenant à un autre compte renvoie une erreur d'introuvable.",
      "Aucun système ne peut garantir un risque zéro. MediAssist ne prétend pas être invulnérable.",
    ],
  },
  {
    icon: Trash2,
    title: "Conservation et suppression",
    body: [
      "Les conversations restent jusqu'à leur suppression ou celle du compte.",
      "La suppression d'une conversation est immédiate et définitive en base.",
      "La suppression du compte efface les conversations, messages, consentements et jetons associés. Les sauvegardes suivent la procédure de purge du pilote.",
    ],
  },
  {
    icon: Download,
    title: "Vos droits",
    body: [
      "Exporter vos données depuis votre profil, au format JSON.",
      "Supprimer une conversation ou votre compte à tout moment.",
      "Demander une correction via l'administrateur du pilote.",
      "Les obligations locales (loi ivoirienne n° 2013-450, RGPD si des utilisateurs européens sont concernés) doivent être vérifiées par le responsable du projet avant toute diffusion au-delà du pilote.",
    ],
  },
];

export function Privacy() {
  const [consents, setConsents] = useState<Consent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .consents()
      .then((documents) => {
        if (active) setConsents(documents);
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 sm:py-10">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-brand uppercase">
          Transparence
        </p>
        <h1 className="mt-1.5 font-display text-[28px] leading-tight font-extrabold tracking-tight text-primary-deep">
          Confidentialité et documents
        </h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-muted">
          Cette page décrit ce que MediAssist fait réellement, sans badge de sécurité trompeur. Elle
          ne remplace pas la politique de confidentialité validée par le responsable du projet.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/app/profile"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3.5 text-[12.5px] font-semibold text-white hover:bg-primary-deep"
          >
            <Download aria-hidden="true" className="size-3.5" />
            Exporter mes données
          </Link>
          <Link
            to="/app/profile"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-ink hover:border-primary/30"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            Gérer la suppression
          </Link>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          {sections.map((section) => (
            <section key={section.title} className="surface p-5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary-mist text-primary-deep">
                <section.icon aria-hidden="true" className="size-4" />
              </span>
              <h2 className="mt-3 font-display text-[15px] font-bold text-ink">{section.title}</h2>
              <ul className="mt-2 space-y-2">
                {section.body.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-[12.5px] leading-5 text-muted"
                  >
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-brand" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="surface mt-4 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-mist text-primary-deep">
              <FileText aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-[16px] font-bold text-ink">Documents en vigueur</h2>
              <p className="text-[11.5px] text-muted">
                Versions fournies par le serveur, avec votre statut d'acceptation.
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-[12.5px] text-danger"
            >
              {error}
            </p>
          )}

          {!consents && !error && (
            <div className="mt-4 space-y-2" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-16 animate-pulse rounded-xl bg-line/40" />
              ))}
            </div>
          )}

          <ul className="mt-4 space-y-2">
            {consents?.map((document) => {
              const accepted = document.accepted_version === document.current_version;
              return (
                <li
                  key={document.document_type}
                  className="rounded-xl border border-line bg-canvas/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpenCheck aria-hidden="true" className="size-4 text-primary" />
                      <span className="text-[13px] font-semibold text-ink">{document.title}</span>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
                        v{document.current_version}
                      </span>
                    </div>
                    <span
                      className={
                        accepted
                          ? "rounded-full bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-primary-deep"
                          : "rounded-full bg-warn-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-warn"
                      }
                    >
                      {accepted
                        ? `Acceptée le ${formatDate(document.accepted_at)}`
                        : "Non acceptée"}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] leading-5 text-muted">{document.text}</p>
                  {!accepted && (
                    <Link
                      to="/app/chat"
                      className="mt-2 inline-block text-[11.5px] font-semibold text-primary hover:underline"
                    >
                      Lire et accepter avant de poser une question
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-4 rounded-2xl border border-line bg-primary-mist/70 p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-primary-deep shadow-soft">
              <ShieldCheck aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-[14px] font-bold text-primary-deep">
                Une limite à garder en tête
              </h2>
              <p className="mt-1 text-[12.5px] leading-5 text-muted">
                MediAssist est un outil d'information et d'orientation. Il ne pose pas de
                diagnostic, ne prescrit pas de traitement et ne garantit pas la détection de toutes
                les urgences. En cas de signe grave, contactez les secours de votre pays.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-surface/60 p-4 text-[11.5px] leading-5 text-muted">
          <Server aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
          Les fournisseurs réellement utilisés (hébergement, email, fournisseur IA) doivent être
          mentionnés dans la politique de confidentialité du pilote, avec la nature des données
          transmises.
        </section>
      </div>
    </div>
  );
}
