import "dotenv/config";
import { z } from "zod";

const isUrl = (value: string): boolean => URL.canParse(value);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit contenir au moins 32 caractères"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET doit contenir au moins 32 caractères"),
  INTERNAL_SERVICE_TOKEN: z.string().min(16, "INTERNAL_SERVICE_TOKEN doit contenir au moins 16 caractères"),
  AI_SERVICE_URL: z.string().refine(isUrl, "AI_SERVICE_URL doit être une URL valide"),
  CORS_ORIGIN: z.string().default("*"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  APP_PUBLIC_URL: z.string().refine(isUrl, "APP_PUBLIC_URL doit être une URL valide").default("http://localhost:8081"),
  MAIL_FROM: z.string().default("MediAssist <no-reply@mediassist.local>"),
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
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Configuration invalide :\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
