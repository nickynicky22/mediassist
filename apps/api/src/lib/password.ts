import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

/** Coût réduit uniquement pour la suite de tests, 12 en développement et en production. */
const BCRYPT_COST = process.env.NODE_ENV === "test" ? 4 : 12;

/**
 * bcrypt ne lit que les 72 premiers octets. On pré-hache donc le mot de passe
 * pour que la limite de 128 caractères de l'API soit réellement couverte.
 */
function prehash(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("base64");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(prehash(password), BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(prehash(password), hash);
  } catch {
    return false;
  }
}
