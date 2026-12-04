import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Brand } from "../components/Brand";

const sections: Array<{ title: string; paragraphs: string[] }> = [
  {
    title: "Éditeur",
    paragraphs: [
      "MediAssist est édité par [À COMPLÉTER : raison sociale, forme juridique, numéro d'immatriculation, adresse du siège].",
      "Responsable de la publication : [À COMPLÉTER : nom, qualité]. Contact : [À COMPLÉTER : adresse email de contact].",
      "Ces informations doivent être renseignées avant toute diffusion publique : la loi ivoirienne n° 2013-450 et les obligations d'identification des services en ligne s'appliquent à l'éditeur, pas à l'hébergeur.",
    ],
  },
  {
    title: "Hébergement",
    paragraphs: [
      "Hébergement : [À COMPLÉTER : nom du prestataire, adresse, pays d'hébergement de la base et de l'application].",
      "Les journaux techniques de la plateforme sont conservés sans contenu médical, conformément à la page « Confidentialité et documents ».",
    ],
  },
  {
    title: "Nature du service",
    paragraphs: [
      "MediAssist est un outil d'information et d'orientation en santé. Il ne pose aucun diagnostic, ne prescrit aucun traitement, ne délivre aucune posologie et ne remplace pas une consultation.",
      "En cas de signe grave ou d'urgence vitale, contactez immédiatement les secours de votre pays.",
    ],
  },
  {
    title: "Données personnelles",
    paragraphs: [
      "Le détail des données collectées, des finalités, des durées de conservation et des droits est décrit dans l'application, page « Confidentialité et documents », accessible à tout compte connecté.",
      "Aucun nom complet, aucune donnée bancaire, aucun identifiant de santé national et aucun dossier médical ne sont demandés.",
      "Contact pour exercer vos droits : [À COMPLÉTER : adresse email dédiée aux demandes de données personnelles].",
    ],
  },
  {
    title: "Sources et propriété intellectuelle",
    paragraphs: [
      "Les fiches du corpus sont des reformulations de publications officielles (OMS, OMS Afrique, portails gouvernementaux), avec attribution et mention de la source d'origine dans chaque réponse.",
      "Le code, l'identité visuelle et les textes propres à MediAssist sont protégés. [À COMPLÉTER : régime de licence retenu pour le code et les contenus].",
    ],
  },
  {
    title: "Responsabilité",
    paragraphs: [
      "L'éditeur ne peut garantir l'exhaustivité ni l'actualité permanente des informations diffusées, ni la détection de toutes les situations d'urgence. L'utilisateur reste responsable de la décision de consulter un professionnel de santé.",
      "Ces mentions ne constituent pas un avis juridique : elles doivent être validées par un juriste avant publication.",
    ],
  },
];

export function MentionsLegales() {
  return (
    <div className="page-enter min-h-dvh bg-canvas">
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-5 lg:px-8">
          <Brand />
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-sm px-2 py-1.5 text-small text-muted hover:text-primary-deep"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Retour à l'accueil
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-12 lg:px-8 lg:py-16">
        <p className="section-label">Informations légales</p>
        <h1 className="mt-4 text-hero text-primary-deep">Mentions légales</h1>
        <p className="mt-4 max-w-2xl text-body leading-6 text-muted">
          Ce document identifie l'éditeur du service et rappelle le cadre d'utilisation de
          MediAssist. Les champs marqués « à compléter » doivent être renseignés par le responsable
          du projet avant l'ouverture au public.
        </p>

        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <section key={section.title} className="border-t border-line pt-6">
              <h2 className="font-display text-title font-bold text-ink">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-body leading-6 text-muted">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <p className="mt-10 border-t border-line pt-5 text-caption leading-5 text-muted">
          Document à faire relire par un juriste et à tenir à jour à chaque changement d'éditeur,
          d'hébergeur ou de finalité de traitement.
        </p>
      </main>
    </div>
  );
}
