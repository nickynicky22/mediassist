import pino from "pino";
import { env } from "../config/env";

/**
 * Logger structuré.
 * Les contenus médicaux, emails, mots de passe et jetons ne doivent jamais apparaître.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "mediassist-api" },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "*.password",
      "token",
      "*.token",
      "email",
      "*.email",
      "content",
      "*.content",
    ],
    censor: "[redacted]",
  },
});
