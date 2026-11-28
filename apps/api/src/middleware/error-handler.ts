import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors";
import { logger } from "../lib/logger";

function currentRequestId(res: Parameters<RequestHandler>[1]): string {
  return typeof res.locals.requestId === "string" ? res.locals.requestId : "";
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Ressource introuvable.",
      request_id: currentRequestId(res),
    },
  });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const requestIdValue = currentRequestId(res);

  const bodyError = error as { status?: number; type?: string };
  if (bodyError.type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Corps de requête trop volumineux (8 Ko maximum).",
        request_id: requestIdValue,
      },
    });
    return;
  }

  if (error instanceof SyntaxError && bodyError.status === 400) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Corps JSON invalide.",
        request_id: requestIdValue,
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Données invalides.",
        request_id: requestIdValue,
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    if (error.retryAfterSeconds) {
      res.setHeader("Retry-After", String(error.retryAfterSeconds));
    }
    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message, request_id: requestIdValue },
    });
    return;
  }

  logger.error({ err: error, requestId: requestIdValue }, "unhandled_error");
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Erreur interne.",
      request_id: requestIdValue,
    },
  });
};
