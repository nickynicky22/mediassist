import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { AppError } from "./errors";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { requestId } from "./middleware/request-id";
import { requestLogger } from "./middleware/request-logger";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { consentsRouter } from "./routes/consents";
import { healthRouter } from "./routes/health";
import { profileRouter } from "./routes/profile";

const FORBIDDEN_METHODS = new Set(["TRACE", "TRACK", "CONNECT"]);

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("etag", false);
  app.set("trust proxy", env.TRUST_PROXY);

  // L'API ne sert que du JSON : aucune ressource à charger, aucun cadre,
  // aucun formulaire. La CSP la plus stricte est donc la bonne.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "same-site" },
      crossOriginOpenerPolicy: { policy: "same-origin" },
      referrerPolicy: { policy: "no-referrer" },
      frameguard: { action: "deny" },
      hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    );
    next();
  });

  // TRACE et TRACK facilitent le vol de cookies ; CONNECT n'a rien à faire ici.
  app.use((req, _res, next) => {
    if (FORBIDDEN_METHODS.has(req.method)) {
      next(new AppError(405, "METHOD_NOT_ALLOWED", "Méthode non autorisée."));
      return;
    }
    next();
  });

  // `credentials` est nécessaire pour le cookie HttpOnly de session.
  // En développement, CORS_ORIGIN=* reflète l'origine appelante ; en production,
  // l'origine exacte du frontend est obligatoire (séparée par des virgules si besoin).
  app.use(
    cors({
      origin:
        env.CORS_ORIGIN.trim() === "*"
          ? true
          : env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type", "X-CSRF-Token", "X-Request-Id"],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: "8kb", strict: true, type: "application/json" }));
  app.use(requestId);
  app.use(requestLogger);

  app.use((req, res, next) => {
    if (req.path !== "/api/v1/health") {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Pragma", "no-cache");
    }
    next();
  });

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/consents", consentsRouter);
  app.use("/api/v1/chat", chatRouter);
  app.use("/api/v1/profile", profileRouter);
  app.use("/api/v1/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
