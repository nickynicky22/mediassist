import { Router } from "express";
import { hashIp } from "../lib/auth";
import { getAuth, requireAdmin, requireAuth, requireNotDemo } from "../middleware/auth";
import { authenticatedRateLimit, rateLimit } from "../middleware/rate-limit";
import {
  adminAiConfigSchema,
  adminInvitationSchema,
  adminListQuerySchema,
  adminMfaResetSchema,
  adminUsageQuerySchema,
  adminUserStatusSchema,
  conversationParamsSchema,
} from "../schemas";
import {
  createInvitation,
  getAiConfig,
  getUsers,
  logs,
  metrics,
  resetUserMfa,
  setUserStatus,
  updateAiConfig,
  usage,
} from "../services/admin-service";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireNotDemo, requireAdmin, authenticatedRateLimit);

/** Une récupération de compte est rare : cinq essais par quart d'heure suffisent. */
const mfaResetLimit = rateLimit({
  limit: 5,
  windowMs: 15 * 60 * 1000,
  key: (_req, res) => `admin:mfa-reset:${(res.locals.auth as { userId?: string })?.userId ?? "anon"}`,
  message: "Trop de réinitialisations de 2FA. Réessayez plus tard.",
});

adminRouter.get("/users", async (req, res) => {
  const query = adminListQuerySchema.parse(req.query);
  const items = await getUsers(query.limit);
  res.status(200).json(items);
});

adminRouter.post("/invitations", async (req, res) => {
  const auth = getAuth(res);
  const body = adminInvitationSchema.parse(req.body);
  const invitation = await createInvitation(auth.userId, body, hashIp(req.ip));
  res.status(201).json(invitation);
});

adminRouter.post("/users/:id/mfa-reset", mfaResetLimit, async (req, res) => {
  const auth = getAuth(res);
  const params = conversationParamsSchema.parse(req.params);
  const body = adminMfaResetSchema.parse(req.body);
  const user = await resetUserMfa(auth.userId, params.id, body.password, hashIp(req.ip));
  res.status(200).json(user);
});

adminRouter.put("/users/:id/status", async (req, res) => {
  const auth = getAuth(res);
  const params = conversationParamsSchema.parse(req.params);
  const body = adminUserStatusSchema.parse(req.body);
  const user = await setUserStatus(auth.userId, params.id, body.status, hashIp(req.ip));
  res.status(200).json(user);
});

adminRouter.get("/metrics", async (_req, res) => {
  res.status(200).json(await metrics());
});

adminRouter.get("/usage", async (req, res) => {
  const query = adminUsageQuerySchema.parse(req.query);
  res.status(200).json(await usage(query.date, query.limit));
});

adminRouter.get("/logs", async (req, res) => {
  const query = adminListQuerySchema.parse(req.query);
  res.status(200).json(await logs(query.limit));
});

adminRouter.get("/ai-config", async (_req, res) => {
  res.status(200).json(await getAiConfig());
});

adminRouter.put("/ai-config", async (req, res) => {
  const auth = getAuth(res);
  const body = adminAiConfigSchema.parse(req.body);
  const config = await updateAiConfig(auth.userId, body, hashIp(req.ip));
  res.status(200).json(config);
});
