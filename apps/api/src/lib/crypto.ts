import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../config/env";

/**
 * Chiffrement applicatif des contenus sensibles (messages, titres, avis,
 * métadonnées de réponse, secrets TOTP) avant écriture en base.
 *
 * AES-256-GCM : confidentialité + intégrité. Chaque valeur porte son IV et son
 * tag d'authentification ; la clé vient de CONTENT_ENCRYPTION_KEY et n'est
 * jamais stockée en base. Sans clé (développement), le texte reste en clair.
 */
const PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

let cachedKey: Buffer | null | undefined;

function encryptionKey(): Buffer | null {
  if (cachedKey !== undefined) return cachedKey;
  cachedKey = env.CONTENT_ENCRYPTION_KEY
    ? createHash("sha256").update(env.CONTENT_ENCRYPTION_KEY, "utf8").digest()
    : null;
  return cachedKey;
}

export function isEncrypted(value: string): boolean {
  return value.startsWith(PREFIX);
}

export function encryptionEnabled(): boolean {
  return encryptionKey() !== null;
}

export function encryptText(plain: string): string {
  const key = encryptionKey();
  if (!key) return plain;

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const payload = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);

  return `${PREFIX}${payload.toString("base64url")}`;
}

export function decryptText(value: string): string {
  // Les anciennes lignes (ou un déploiement sans clé) restent lisibles.
  if (!isEncrypted(value)) return value;

  const key = encryptionKey();
  if (!key) {
    throw new Error("CONTENT_ENCRYPTION_KEY est requise pour déchiffrer les données au repos.");
  }

  const payload = Buffer.from(value.slice(PREFIX.length), "base64url");
  if (payload.length <= IV_BYTES + TAG_BYTES) {
    throw new Error("Contenu chiffré invalide.");
  }

  const iv = payload.subarray(0, IV_BYTES);
  const tag = payload.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES + TAG_BYTES);

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
