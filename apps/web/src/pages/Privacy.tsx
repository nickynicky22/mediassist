import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpenCheck, Database, Download, FileText, UserRound } from "lucide-react";
import { PrivacyLock } from "../components/icons";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatDate } from "../lib/format";
import type { Consent } from "../lib/types";

const sections = [
  {
    icon: Database,
    title: "Données collectées",
    body: [
      "Pseudonyme, email, rôle, conversations et documents acceptés.",
      "Journaux techniques sans contenu médical : action, identifiant, adresse IP hachée.",
    ],
  },
  {
    icon: UserRound,
    title: "Ce qui n'est pas demandé",
    body: [
      "Aucun nom complet, téléphone, adresse, photo, donnée bancaire, identifiant de santé ni géolocalisation.",
    ],
  },
  {
    icon: FileText,
    title: "Usage des échanges",
    body: [
      "En mode simulé, par défaut, aucune question n'est envoyée à un fournisseur d'IA.",
      "En mode réel, la question et le contexte récent sont transmis. Aucun texte n'entraîne un modèle.",
    ],
  },
  {
    icon: PrivacyLock,
    title: "Sécurité et session",
    body: [
      "Mots de passe hachés, jamais en clair ; accès aux conversations filtré côté serveur.",
      "Aucun système ne garantit le risque zéro.",
    ],
  },
  {
    icon: Download,
    title: "Vos droits",
    body: [
      "Exporter vos données en JSON depuis votre profil.",
      "Supprimer une conversation ou votre compte, immédiatement et définitivement.",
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
        <h1 className="text-heading text-primary-deep">Confidentialité et documents</h1>
        <p className="mt-2 max-w-xl text-body leading-6 text-muted">
          Ce que MediAssist collecte réellement, et ce qu'il ne collecte pas.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {sections.map((section) => (
            <section key={section.title} className="surface p-5">
              <span className="grid size-9 place-items-center rounded-md bg-primary-mist text-primary-deep">
                <section.icon aria-hidden="true" className="size-4" />
              </span>
              <h2 className="mt-3 font-display text-base font-bold text-ink">{section.title}</h2>
              <ul className="mt-2 space-y-1.5">
                {section.body.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-small leading-5 text-muted">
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
            <span className="grid size-9 place-items-center rounded-md bg-primary-mist text-primary-deep">
              <FileText aria-hidden="true" className="size-4" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">Documents en vigueur</h2>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md bg-danger-soft px-4 py-3 text-small text-danger"
            >
              {error}
            </p>
          )}

          {!consents && !error && (
            <div className="mt-4 space-y-2" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-16 animate-pulse rounded-md bg-line/40" />
              ))}
            </div>
          )}

          <ul className="mt-4 space-y-2">
            {consents?.map((document) => {
              const accepted = document.accepted_version === document.current_version;
              return (
                <li
                  key={document.document_type}
                  className="rounded-md border border-line bg-canvas/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpenCheck aria-hidden="true" className="size-4 text-primary" />
                      <span className="text-body font-semibold text-ink">{document.title}</span>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-caption text-muted">
                        v{document.current_version}
                      </span>
                    </div>
                    <span
                      className={
                        accepted
                          ? "rounded-full bg-primary-soft px-2.5 py-0.5 text-caption font-semibold text-primary-deep"
                          : "rounded-full bg-warn-soft px-2.5 py-0.5 text-caption font-semibold text-warn"
                      }
                    >
                      {accepted
                        ? `Acceptée le ${formatDate(document.accepted_at)}`
                        : "Non acceptée"}
                    </span>
                  </div>
                  {!accepted && (
                    <Link
                      to="/app/chat"
                      className="mt-2 inline-block text-caption font-semibold text-primary hover:underline"
                    >
                      Lire et accepter avant de poser une question
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
