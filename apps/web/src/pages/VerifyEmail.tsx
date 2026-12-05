import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailCheck, TriangleAlert } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { ApiError, api } from "../lib/api";
import { buttonClass } from "../components/ui/Button";

type State = "ready" | "checking" | "verified" | "invalid" | "pending";

/**
 * Consomme le lien reçu par email. La confirmation est un clic explicite :
 * certains clients mail préchargent les liens, et une consommation automatique
 * au chargement de la page brûlerait le jeton avant l'utilisateur.
 *
 * Le jeton vit dans le fragment : il n'est jamais envoyé au serveur ni
 * journalisé. L'ancien paramètre `?token=` reste accepté.
 */
export function VerifyEmail() {
  const [params] = useSearchParams();
  const location = useLocation();
  const hashToken = new URLSearchParams(location.hash.replace(/^#/, "")).get("token");
  const token = params.get("token") ?? hashToken;
  const pending = params.get("pending") === "1";
  // L'API signale `email_verification_sent=false` : l'inscription redirige ici
  // pour le dire, au lieu de laisser croire qu'un email est arrivé.
  const deliveryFailed = params.get("delivery") === "failed";
  const [state, setState] = useState<State>(token ? "ready" : pending ? "pending" : "invalid");
  const [message, setMessage] = useState<string | null>(null);

  async function confirm() {
    if (!token || state === "checking") return;
    setState("checking");
    setMessage(null);
    try {
      await api.verifyEmail(token);
      setState("verified");
    } catch (caught) {
      setState("invalid");
      setMessage(
        caught instanceof ApiError
          ? caught.message
          : "La vérification a échoué. Réessayez depuis l'application.",
      );
    }
  }

  const title =
    state === "verified"
      ? "Adresse confirmée."
      : state === "invalid"
        ? "Lien inutilisable."
        : state === "checking"
          ? "Vérification en cours…"
          : pending
            ? deliveryFailed
              ? "Email non envoyé."
              : "Vérifiez votre boîte email."
            : "Confirmez votre adresse email.";

  const subtitle =
    state === "verified"
      ? "Votre compte est complet. Vous pouvez poser votre première question."
      : state === "invalid"
        ? (message ?? "Ce lien est incomplet, déjà utilisé ou expiré.")
        : state === "checking"
          ? "Nous vérifions le lien reçu par email."
          : pending
            ? deliveryFailed
              ? "Votre compte est créé, mais l'email de confirmation n'a pas pu être envoyé."
              : "Un lien de confirmation vient de vous être envoyé. Il reste valable 24 heures."
            : "Cliquez sur le bouton ci-dessous pour confirmer que cette adresse vous appartient. Le lien ne peut être utilisé qu'une fois.";

  return (
    <AuthLayout
      title={title}
      subtitle={subtitle}
      footer={
        <Link to="/login" className="text-small font-medium text-primary hover:underline">
          Retour à la connexion
        </Link>
      }
    >
      <div className="space-y-4">
        {state === "verified" && (
          <p className="flex items-start gap-2 rounded-md bg-primary-mist p-3 text-small leading-5 text-primary-deep">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Aucune autre action n'est nécessaire.
          </p>
        )}

        {state === "invalid" && pending && deliveryFailed && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-warn-soft p-3 text-small leading-5 text-warn"
          >
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Aucun email ne peut partir pour le moment : l'envoi n'est pas configuré sur le serveur.
            Ouvrez l'application, puis utilisez « Renvoyer le lien » dès que l'envoi fonctionne.
          </p>
        )}

        {state === "invalid" && !pending && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-danger-soft p-3 text-small leading-5 text-danger"
          >
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Ouvrez l'application et utilisez « Renvoyer le lien » dans le bandeau en haut de
            l'écran.
          </p>
        )}

        {(state === "ready" || state === "checking" || pending) && (
          <p className="flex items-start gap-2 rounded-md border border-line bg-surface p-3 text-small leading-5 text-muted">
            <MailCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            Pensez à regarder les indésirables. Le lien ne fonctionne qu'une seule fois.
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          {state === "verified" ? (
            <Link to="/app/chat" className={buttonClass("primary", "md")}>
              Poser une question
            </Link>
          ) : state === "ready" || state === "checking" ? (
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={state === "checking"}
              className={buttonClass("primary", "md")}
            >
              {state === "checking" ? "Vérification…" : "Confirmer mon adresse email"}
            </button>
          ) : pending ? (
            <Link to="/app/chat" className={buttonClass("primary", "md")}>
              Ouvrir l'application
            </Link>
          ) : (
            <Link to="/login" className={buttonClass("outline", "md")}>
              Se connecter
            </Link>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
