import { Router } from "express";
import { getAuth, requireAuth, requireNotDemo } from "../middleware/auth";
import { authenticatedRateLimit } from "../middleware/rate-limit";
import { deleteAccountSchema, profileUpdateSchema } from "../schemas";
import {
  deleteAccount,
  exportProfile,
  getProfile,
  updateProfile,
} from "../services/profile-service";

export const profileRouter = Router();

profileRouter.use(requireAuth, authenticatedRateLimit);

profileRouter.get("/", async (_req, res) => {
  const auth = getAuth(res);
  res.status(200).json(await getProfile(auth.userId));
});

profileRouter.put("/", requireNotDemo, async (req, res) => {
  const auth = getAuth(res);
  const body = profileUpdateSchema.parse(req.body);
  res.status(200).json(await updateProfile(auth.userId, body));
});

profileRouter.get("/export", requireNotDemo, async (_req, res) => {
  const auth = getAuth(res);
  const data = await exportProfile(auth.userId);

  res.setHeader("Content-Disposition", 'attachment; filename="mediassist-export.json"');
  res.status(200).json(data);
});

profileRouter.delete("/", requireNotDemo, async (req, res) => {
  const auth = getAuth(res);
  const body = deleteAccountSchema.parse(req.body);
  await deleteAccount(auth.userId, body.password, body.confirmation);
  // Suppression physique immédiate : le statut le dit, sans laisser croire à un délai.
  res.status(200).json({ status: "deleted" });
});
