import cors from "cors";
import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { env } from "./config/env";
import { AppError } from "./errors";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { metricsMiddleware } from "./lib/metrics";
import { requestId } from "./middleware/request-id";
import { requestLogger } from "./middleware/request-logger";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { consentsRouter } from "./routes/consents";
import { demoRouter } from "./routes/demo";
import { healthRouter } from "./routes/health";
import { metricsRouter } from "./routes/metrics";
import { profileRouter } from "./routes/profile";

const FORBIDDEN_METHODS = new Set(["TRACE", "TRACK", "CONNECT"]);

const COMMON_HEADERS = {
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "same-site" as const },
  crossOriginOpenerPolicy: { policy: "same-origin" as const },
  referrerPolicy: { policy: "no-referrer" as const },
  frameguard: { action: "deny" as const },
  hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
};

// L'API ne sert que du JSON : aucune ressource à charger, aucun cadre,
// aucun formulaire. La CSP la plus stricte est donc la bonne.
const apiHeaders = helmet({
  ...COMMON_HEADERS,
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
});

// Le front (build Vite) charge ses propres scripts et styles, ainsi que les
// polices Google : la CSP de l'API casserait l'affichage. Seul `script-src`
// reste restreint à l'origine de l'application.
const webHeaders = helmet({
  ...COMMON_HEADERS,
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "default-src": ["'self'"],
      "frame-ancestors": ["'none'"],
      "object-src": ["'none'"],
    },
  },
});

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("etag", false);
  app.set("trust proxy", env.TRUST_PROXY);

  // Déploiement « tout-en-un » : l'API sert aussi le build du front, ce qui
  // supprime le besoin d'un second service et de CORS entre deux origines.
  const webDist = env.WEB_DIST_DIR ? resolve(env.WEB_DIST_DIR) : null;
  const webIndex = webDist ? join(webDist, "index.html") : null;
  const hasWebBuild = Boolean(webIndex && existsSync(webIndex));

  const isApiPath = (path: string): boolean => path === "/api" || path.startsWith("/api/");

  const securityHeaders: RequestHandler = (req, res, next) =>
    (hasWebBuild && !isApiPath(req.path) ? webHeaders : apiHeaders)(req, res, next);

  app.use(securityHeaders);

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
  app.use(metricsMiddleware);

  app.use((req, res, next) => {
    // Le front et les fichiers statiques ont leur propre politique de cache.
    if (req.path === "/api/v1/health" || (hasWebBuild && !isApiPath(req.path))) {
      next();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Pragma", "no-cache");
    next();
  });

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/metrics", metricsRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/consents", consentsRouter);
  app.use("/api/v1/chat", chatRouter);
  app.use("/api/v1/profile", profileRouter);
  app.use("/api/v1/demo", demoRouter);
  app.use("/api/v1/admin", adminRouter);

  if (hasWebBuild && webDist && webIndex) {
    // Les fichiers de /assets portent une empreinte dans leur nom : cache long.
    app.use(
      "/assets",
      express.static(join(webDist, "assets"), {
        immutable: true,
        maxAge: "1y",
        fallthrough: false,
      }),
    );
    // Fichiers racine du build (favicon, robots.txt…).
    app.use(express.static(webDist, { index: false, maxAge: "1h" }));

    // Toute autre route est rendue par React Router : on renvoie index.html.
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }
      if (isApiPath(req.path)) {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(webIndex, (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
