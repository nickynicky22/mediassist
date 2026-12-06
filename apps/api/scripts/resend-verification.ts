import { closeDatabase } from "../src/lib/db";
import { listUnverifiedUsers } from "../src/repositories/users";
import { resendVerification } from "../src/services/auth-service";

/**
 * Rattrapage : renvoie un lien de vérification aux comptes qui n'en ont jamais
 * reçu (inscriptions créées pendant une panne d'envoi, par exemple).
 *
 * Usage :
 *   npm run db:resend-verification -- --limit 25                 # simulation
 *   npm run db:resend-verification -- --confirm --limit 25       # envoi réel
 *   npm run db:resend-verification -- --confirm --before 2026-12-06T11:18:00Z
 *
 * Sans `--confirm`, rien n'est envoyé : la commande liste seulement les comptes
 * concernés. Chaque envoi consomme un email du fournisseur (≈ 300/jour chez
 * Brevo en offre gratuite) et réutilise le même chemin que l'API : nouveau
 * jeton à usage unique, 24 h de validité, adresse d'expédition configurée.
 *
 * Options :
 *   --confirm        envoie réellement les emails (sans lui : simulation)
 *   --limit N        nombre de comptes traités (défaut 25, maximum 250)
 *   --before ISO     ne traiter que les comptes créés avant cette date
 *   --delay MS       pause entre deux envois (défaut 1200 ms)
 */

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 250;
const DEFAULT_DELAY_MS = 1200;

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function intOption(name: string, fallback: number, max: number): number {
  const raw = argValue(name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    console.error(`${name} attend un entier positif.`);
    process.exit(1);
  }
  return Math.min(value, max);
}

/** Adresse partiellement masquée : les journaux ne sont pas un annuaire. */
function mask(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return "***";
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      "Usage : npm run db:resend-verification -- [--confirm] [--limit 25] [--before ISO] [--delay 1200]",
    );
    return;
  }

  const confirmed = process.argv.includes("--confirm");
  const limit = intOption("--limit", DEFAULT_LIMIT, MAX_LIMIT);
  const delay = intOption("--delay", DEFAULT_DELAY_MS, 10_000);
  const beforeRaw = argValue("--before");
  const before = beforeRaw ? new Date(beforeRaw) : undefined;

  if (before && Number.isNaN(before.getTime())) {
    console.error("--before attend une date ISO, par exemple 2026-12-06T11:18:00Z.");
    process.exit(1);
  }

  const users = await listUnverifiedUsers(limit, before);
  if (users.length === 0) {
    console.log("Aucun compte en attente de vérification : rien à envoyer.");
    return;
  }

  console.log(
    `${users.length} compte(s) non vérifié(s)` +
      `${before ? ` créés avant le ${before.toISOString()}` : ""}` +
      `${confirmed ? " — envoi réel" : " — simulation, rien ne sera envoyé"}.`,
  );

  let sent = 0;
  let skipped = 0;

  for (const user of users) {
    if (!confirmed) {
      console.log(`[simulation] ${mask(user.email)} (créé le ${new Date(user.created_at).toISOString().slice(0, 10)})`);
      continue;
    }

    // `resendVerification` revérifie que le compte est toujours non vérifié et
    // actif : un compte confirmé entre-temps est ignoré sans erreur.
    const delivered = await resendVerification(user.email);
    if (delivered) {
      sent += 1;
      console.log(`envoyé   ${mask(user.email)}`);
    } else {
      skipped += 1;
      console.log(`ignoré   ${mask(user.email)} (déjà vérifié, inactif, ou envoi refusé)`);
    }

    if (delay > 0) await sleep(delay);
  }

  if (!confirmed) {
    console.log("Simulation terminée. Relancez avec --confirm pour envoyer réellement.");
    return;
  }

  console.log(`Terminé : ${sent} envoyé(s), ${skipped} ignoré(s).`);
  if (sent === 0) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error("Échec du rattrapage :", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
