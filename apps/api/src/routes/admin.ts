import { Router } from "express";
import { hashIp } from "../lib/auth";
import { getAuth, requireAdmin, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit } from "../middleware/rate-limit";
import {
  adminAiConfigSchema,
  adminInvitationSchema,
  adminListQuerySchema,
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
  setUserStatus,
  updateAiConfig,
  usage,
} from "../services/admin-service";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin, authenticatedRateLimit);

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
