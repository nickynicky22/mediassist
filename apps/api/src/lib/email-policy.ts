/**
 * Politique d'adresses email à l'inscription.
 *
 * L'inscription est libre : sans barrière, les domaines jetables servent à créer
 * des comptes en série (spam, quotas, réinitialisations perdues). Cette liste
 * n'est pas une vérité absolue — elle couvre les services les plus utilisés et
 * peut être étendue sans toucher au reste du code.
 */
const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "discard.email",
  "dispostable.com",
  "getnada.com",
  "guerrillamail.com",
  "guerrillamail.info",
  "guerrillamail.net",
  "jetable.org",
  "maildrop.cc",
  "mailinator.com",
  "mailnesia.com",
  "sharklasers.com",
  "spam4.me",
  "temp-mail.org",
  "tempmail.com",
  "tempmailo.com",
  "throwawaymail.com",
  "trashmail.com",
  "yopmail.com",
  "yopmail.fr",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.split("@").pop()?.trim().toLowerCase();
  return domain ? DISPOSABLE_DOMAINS.has(domain) : false;
}
