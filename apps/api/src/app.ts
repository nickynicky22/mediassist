import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { requestId } from "./middleware/request-id";
import { requestLogger } from "./middleware/request-logger";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { consentsRouter } from "./routes/consents";
import { healthRouter } from "./routes/health";
import { profileRouter } from "./routes/profile";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  // `credentials` est nécessaire pour le cookie HttpOnly de session.
  // En développement, CORS_ORIGIN=* reflète l'origine appelante ; en production,
  // renseigner l'origine exacte du frontend, séparée par des virgules si besoin.
  app.use(
    cors({
      origin:
        env.CORS_ORIGIN.trim() === "*"
          ? true
          : env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "8kb" }));
  app.use(requestId);
  app.use(requestLogger);

  app.use((req, res, next) => {
    if (req.path !== "/api/v1/health") {
      res.setHeader("Cache-Control", "no-store");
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
