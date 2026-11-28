import { Router } from "express";
import { hashIp } from "../lib/auth";
import { getAuth, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit } from "../middleware/rate-limit";
import { consentSchema } from "../schemas";
import { acceptConsent, listConsents } from "../services/consent-service";

export const consentsRouter = Router();

consentsRouter.use(requireAuth, authenticatedRateLimit);

consentsRouter.get("/", async (_req, res) => {
  const auth = getAuth(res);
  const consents = await listConsents(auth.userId);
  res.status(200).json(consents);
});

consentsRouter.post("/", async (req, res) => {
  const auth = getAuth(res);
  const body = consentSchema.parse(req.body);
  await acceptConsent(auth.userId, body.document_type, body.document_version, hashIp(req.ip));
  res.status(201).json({ status: "accepted" });
});
