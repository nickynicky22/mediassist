import type { RequestHandler } from "express";
import { logger } from "../lib/logger";
import type { AuthContext } from "../types";

export const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    const auth = res.locals.auth as AuthContext | undefined;

    logger.info(
      {
        requestId: typeof res.locals.requestId === "string" ? res.locals.requestId : undefined,
        method: req.method,
        path: req.originalUrl.split("?")[0],
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
        userId: auth?.userId,
      },
      "http_request",
    );
  });

  next();
};
