import "dotenv/config";
import { z } from "zod";

const isUrl = (value: string): boolean => URL.canParse(value);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  // Une variable PORT vide ou à 0 (injectée par certains terminaux et outils)
  // doit valoir « non définie » : sinon le serveur comme les scripts refusent
  // de démarrer alors que l'application n'a pas besoin de ce port.
  PORT: z.preprocess(
    (value) => (value === "" || value === "0" ? undefined : value),
    z.coerce.number().int().min(1).max(65535).default(3000),
  ),
  DATABASE_URL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  // Dossier du build frontend servi par l'API (déploiement « tout-en-un »).
  // Absent en développement : Vite sert alors le front sur son propre port.
  WEB_DIST_DIR: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  // Connexion MySQL chiffrée (TLS) : obligatoire dès que la base n'est plus locale.
  DATABASE_SSL: z
    .preprocess((value) => (value === undefined || value === "" ? "false" : value), z.enum(["true", "false"]))
    .transform((value) => value === "true"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit contenir au moins 32 caractères"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET doit contenir au moins 32 caractères"),
  // Clé de chiffrement au repos (messages, titres, avis, secrets TOTP).
  // Obligatoire en production ; absente en développement, le contenu reste en clair.
  CONTENT_ENCRYPTION_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(32, "CONTENT_ENCRYPTION_KEY doit contenir au moins 32 caractères").optional(),
  ),
  INTERNAL_SERVICE_TOKEN: z.string().min(16, "INTERNAL_SERVICE_TOKEN doit contenir au moins 16 caractères"),
  AI_SERVICE_URL: z.string().refine(isUrl, "AI_SERVICE_URL doit être une URL valide"),
  CORS_ORIGIN: z.string().default("*"),
  // Jeton de scrape des métriques. Sans lui, /api/v1/metrics répond 404.
  METRICS_TOKEN: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(16, "METRICS_TOKEN doit contenir au moins 16 caractères").optional(),
  ),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  APP_PUBLIC_URL: z.string().refine(isUrl, "APP_PUBLIC_URL doit être une URL valide").default("http://localhost:5173"),
  MAIL_FROM: z.string().default("MediAssist <no-reply@mediassist.local>"),
  // Envoi par API HTTPS (Resend) : indispensable sur Render gratuit, qui bloque
  // le trafic sortant vers les ports SMTP 25, 465 et 587.
  MAIL_API_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  // Envoi par API HTTPS (Brevo) : alternative gratuite sans domaine propre,
  // qui accepte un expéditeur vérifié et envoie à n'importe quel destinataire.
  BREVO_API_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  // Boîte d'envoi locale, explicitement activée en développement
  // (`EMAIL_OUTBOX_DIR=tmp/outbox`) : jamais active par défaut.
  EMAIL_OUTBOX_DIR: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  SMTP_HOST: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional()),
  SMTP_PORT: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().min(1).max(65535).optional(),
  ),
  SMTP_SECURE: z
    .preprocess(
      (value) => (value === "" ? undefined : value),
      z.enum(["true", "false"]).default("false"),
    )
    .transform((value) => value === "true"),
  SMTP_USER: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional()),
  SMTP_PASSWORD: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  // Derrière un reverse proxy, `req.ip` vaut l'IP du proxy sans ce réglage :
  // les quotas par IP et le hachage d'IP deviennent alors inopérants.
  TRUST_PROXY: z
    .string()
    .regex(/^(?:false|true|[1-9]\d?)$/, "TRUST_PROXY doit valoir false, true ou un nombre de sauts")
    .default("false")
    .transform((value) => (value === "false" ? false : value === "true" ? true : Number(value))),
});

/** Valeur d'exemple d'un fichier `.env.*.example`, jamais acceptable en réel. */
const PLACEHOLDER_PATTERN = /change-me|changeme|remplacer|placeholder/i;

function rejectPlaceholder(value: string | undefined, name: string, ctx: z.RefinementCtx): void {
  if (!value || !PLACEHOLDER_PATTERN.test(value)) return;
  ctx.addIssue({
    code: "custom",
    path: [name],
    message: `${name} reprend une valeur d'exemple : générez un secret aléatoire.`,
  });
}

const parsed = envSchema
  .superRefine((value, ctx) => {
    // Le staging reçoit de vraies données : il applique les mêmes règles que la
    // production. Seuls le développement et les tests restent souples.
    if (value.NODE_ENV !== "production" && value.NODE_ENV !== "staging") return;

    if (value.CORS_ORIGIN.trim() === "*") {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message:
          "CORS_ORIGIN=* est interdit en staging et en production : indiquez l'origine exacte du frontend.",
      });
    } else {
      for (const origin of value.CORS_ORIGIN.split(",")) {
        const trimmed = origin.trim();
        if (trimmed && !trimmed.startsWith("https://")) {
          ctx.addIssue({
            code: "custom",
            path: ["CORS_ORIGIN"],
            message: `Origine non HTTPS refusée en staging et en production : ${trimmed}`,
          });
        }
      }
    }

    if (!value.APP_PUBLIC_URL.startsWith("https://")) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_PUBLIC_URL"],
        message: "APP_PUBLIC_URL doit être en HTTPS en staging et en production.",
      });
    }

    if (!value.CONTENT_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["CONTENT_ENCRYPTION_KEY"],
        message: "CONTENT_ENCRYPTION_KEY est obligatoire en production (chiffrement au repos).",
      });
    }

    if (value.JWT_SECRET === value.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_REFRESH_SECRET"],
        message: "JWT_REFRESH_SECRET doit différer de JWT_SECRET en production.",
      });
    }

    // Un secret d'exemple est public : quiconque lit le dépôt pourrait signer
    // un jeton ou déchiffrer les contenus au repos.
    rejectPlaceholder(value.JWT_SECRET, "JWT_SECRET", ctx);
    rejectPlaceholder(value.JWT_REFRESH_SECRET, "JWT_REFRESH_SECRET", ctx);
    rejectPlaceholder(value.INTERNAL_SERVICE_TOKEN, "INTERNAL_SERVICE_TOKEN", ctx);
    rejectPlaceholder(value.CONTENT_ENCRYPTION_KEY, "CONTENT_ENCRYPTION_KEY", ctx);
  })
  .safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Configuration invalide :\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
