import { ApiError } from "./api";

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Une erreur inattendue est survenue. Réessayez dans un instant.";
  }

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return "Email ou mot de passe incorrect.";
    case "INVITATION_INVALID":
      return "Ce code d'invitation est invalide, déjà utilisé ou expiré.";
    case "ACCOUNT_LIMIT_REACHED":
      return "Les trois comptes du pilote sont déjà créés.";
    case "CONFLICT":
      return "Cette adresse email est déjà associée à un compte.";
    case "QUOTA_EXCEEDED":
      return "Votre quota quotidien est atteint. Il se réinitialise à 00:00 UTC.";
    case "RATE_LIMITED":
      return error.retryAfter
        ? `Trop de tentatives. Réessayez dans ${Math.ceil(error.retryAfter / 60)} minute(s).`
        : "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
    case "AI_UNAVAILABLE":
      return "L'assistant est momentanément indisponible. Votre question n'a pas été perdue : réessayez bientôt.";
    case "NETWORK_ERROR":
      return "Connexion impossible. Vérifiez votre réseau puis réessayez.";
    case "AUTH_REQUIRED":
    case "TOKEN_EXPIRED":
      return "Votre session a expiré. Reconnectez-vous.";
    case "FORBIDDEN":
      return "Cette action n'est pas autorisée pour ce compte.";
    case "NOT_FOUND":
      return "Cet élément est introuvable ou ne vous appartient pas.";
    case "VALIDATION_ERROR":
      return error.message || "Certaines informations sont invalides.";
    default:
      return error.status === 0
        ? "Connexion impossible. Vérifiez votre réseau puis réessayez."
        : error.message || "Une erreur est survenue. Réessayez dans un instant.";
  }
}
