import { Router, type RequestHandler } from "express";
import { AppError } from "../errors";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit } from "../middleware/rate-limit";

export const adminRouter = Router();

const notImplemented: RequestHandler = (_req, _res, next) => {
  next(
    new AppError(
      501,
      "NOT_IMPLEMENTED",
      "L'interface d'administration n'est pas disponible dans le MVP.",
    ),
  );
};

adminRouter.use(requireAuth, requireAdmin, authenticatedRateLimit);

adminRouter.get("/users", notImplemented);
adminRouter.post("/invitations", notImplemented);
adminRouter.put("/users/:id/status", notImplemented);
adminRouter.get("/metrics", notImplemented);
adminRouter.get("/usage", notImplemented);
adminRouter.get("/logs", notImplemented);
adminRouter.put("/ai-config", notImplemented);
