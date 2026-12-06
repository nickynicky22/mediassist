import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Brand } from "../components/Brand";

const sections: Array<{ title: string; paragraphs: string[] }> = [
  {
    title: "Éditeur",
    paragraphs: [
      "MediAssist est un projet personnel, édité à titre non professionnel par une personne physique, pour tester et faire découvrir un service d'information en santé.",
      "Ce projet n'est pas exploité par une société : il n'y a ni raison sociale, ni numéro d'immatriculation (RCCM ou SIRET), ni siège social, ni capital social à mentionner. Ces informations ne sont donc pas publiées ici, et leur absence n'est pas une omission.",
      "Contact de l'éditeur : [adresse email de contact].",
    ],
  },
  {
    title: "Hébergement et prestataires techniques",
    paragraphs: [
      "Application et serveur : Render Services, Inc. (États-Unis), instance hébergée en Europe, région de Francfort.",
      "Base de données : TiDB Cloud, édité par PingCAP (États-Unis).",
      "Envoi des emails de compte (vérification d'adresse, réinitialisation de mot de passe) : Brevo, édité par Sendinblue SAS, 7 rue de Madrid, 75008 Paris, France.",
      "Les journaux techniques sont conservés sans contenu médical, conformément à la page « Confidentialité et documents ».",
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
      "Le détail des données collectées, des finalités, des durées de conservation et des droits est décrit page « Confidentialité et documents », accessible à tout compte connecté.",
      "Aucun nom complet, aucune donnée bancaire, aucun identifiant de santé national et aucun dossier médical ne sont demandés.",
      "Pour exercer vos droits (accès, rectification, suppression, export) : [adresse email de contact].",
      "Ce traitement est décrit conformément à la loi ivoirienne n° 2013-450 relative à la protection des données à caractère personnel.",
    ],
  },
  {
    title: "Sources et propriété",
    paragraphs: [
      "Les fiches du corpus sont des reformulations de publications officielles (OMS, OMS Afrique, portails gouvernementaux), avec attribution de la source d'origine dans chaque réponse.",
      "Le code, l'identité visuelle et les textes propres à MediAssist appartiennent à l'éditeur ; les contenus repris du corpus restent soumis aux droits de leurs sources.",
      "Le service est mis à disposition gratuitement et sans engagement de disponibilité.",
    ],
  },
  {
    title: "Responsabilité",
    paragraphs: [
      "L'éditeur ne peut garantir l'exhaustivité ni l'actualité permanente des informations diffusées, ni la détection de toutes les situations d'urgence. L'utilisateur reste responsable de la décision de consulter un professionnel de santé.",
      "Projet personnel et non professionnel : il peut être interrompu, modifié ou fermé à tout moment, sans préavis.",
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
          MediAssist, un projet personnel à but non commercial.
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
          Dernière mise à jour : décembre 2026. À actualiser en cas de changement d'éditeur,
          d'hébergeur ou de finalité de traitement — notamment si le projet devient professionnel
          (société, monétisation, ouverture commerciale).
        </p>
      </main>
    </div>
  );
}
