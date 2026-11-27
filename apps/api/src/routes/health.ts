import { Router } from "express";
import { checkAiService } from "../lib/ai-client";
import { checkDatabase } from "../lib/db";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const [database, aiService] = await Promise.all([checkDatabase(), checkAiService()]);
  const status = database === "down" || aiService === "degraded" ? "degraded" : "ok";

  res.status(200).json({
    status,
    version: "0.1.0",
    dependencies: {
      database,
      ai_service: aiService,
    },
  });
});
