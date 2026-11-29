/**
 * Règles de validation côté client.
 *
 * Elles reprennent volontairement les contraintes du serveur (`apps/api/src/schemas.ts`) pour
 * éviter un aller-retour inutile, sans jamais s'y substituer : le serveur reste l'autorité.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type FieldErrors = Record<string, string | null | undefined>;

export function emailError(value: string): string | null {
  const email = value.trim();
  if (!email) return "Indiquez votre adresse email.";
  if (email.length > 190) return "190 caractères maximum.";
  if (!EMAIL_PATTERN.test(email)) return "Cette adresse email n'est pas valide.";
  return null;
}

export function usernameError(value: string): string | null {
  const username = value.trim();
  if (!username) return "Indiquez un nom ou un pseudonyme.";
  if (username.length < 2) return "2 caractères minimum.";
  if (username.length > 60) return "60 caractères maximum.";
  return null;
}

export function invitationError(value: string): string | null {
  const code = value.trim();
  if (!code) return "Saisissez le code fourni par l'administrateur.";
  if (code.length < 8) return "Ce code est trop court.";
  if (code.length > 64) return "Ce code est trop long.";
  return null;
}

export function newPasswordError(value: string): string | null {
  if (!value) return "Choisissez un mot de passe.";
  if (value.length < 12) return "12 caractères minimum.";
  if (value.length > 128) return "128 caractères maximum.";
  return null;
}

export function requiredError(value: string, message = "Ce champ est obligatoire."): string | null {
  return value.length === 0 ? message : null;
}

export function confirmationError(password: string, confirmation: string): string | null {
  if (!confirmation) return "Répétez le mot de passe.";
  if (password !== confirmation) return "Les deux mots de passe ne correspondent pas.";
  return null;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** Place le focus sur le premier champ en erreur, pour les lecteurs d'écran comme au clavier. */
export function focusFirstInvalid(form: HTMLFormElement | null, errors: FieldErrors): void {
  if (!form) return;
  const name = Object.keys(errors).find((key) => errors[key]);
  if (!name) return;
  form.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
}
