import { Router } from "express";
import { AppError } from "../errors";
import { getAuth, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit, rateLimit } from "../middleware/rate-limit";
import {
  endDemoSession,
  startDemoSession,
  startQuickDemoSession,
} from "../services/demo-service";

export const demoRouter = Router();

/** Chaque démarrage crée un compte jetable : dix essais par heure et par IP et par mode. */
const demoFreeLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `demo:free:ip:${req.ip ?? "unknown"}`,
  message: "Trop de démarrages de démonstration. Réessayez plus tard.",
});

const demoQuickLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `demo:quick:ip:${req.ip ?? "unknown"}`,
  message: "Trop de démarrages de démonstration. Réessayez plus tard.",
});

demoRouter.post("/session", demoFreeLimit, async (_req, res) => {
  const session = await startDemoSession();
  res.status(201).json(session);
});

demoRouter.post("/quick", demoQuickLimit, async (_req, res) => {
  const session = await startQuickDemoSession();
  res.status(201).json(session);
});

demoRouter.post("/end", requireAuth, authenticatedRateLimit, async (_req, res) => {
  const auth = getAuth(res);
  if (!auth.demo || !auth.demoSessionId) {
    throw new AppError(
      403,
      "DEMO_FORBIDDEN",
      "Cette action est réservée à une session de démonstration.",
    );
  }

  await endDemoSession(auth.demoSessionId);
  res.status(204).end();
});
