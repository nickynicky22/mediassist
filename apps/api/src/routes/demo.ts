import { Router } from "express";
import { AppError } from "../errors";
import { getAuth, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit, rateLimit } from "../middleware/rate-limit";
import { endDemoSession, startDemoSession } from "../services/demo-service";

export const demoRouter = Router();

/** Une création de session crée un compte jetable : dix essais par heure et par IP. */
const demoStartLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `demo:start:ip:${req.ip ?? "unknown"}`,
  message: "Trop de démarrages de démonstration. Réessayez plus tard.",
});

demoRouter.post("/session", demoStartLimit, async (_req, res) => {
  const session = await startDemoSession();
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
