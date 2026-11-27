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

  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Données invalides.",
        request_id: requestIdValue,
        details: error.issues,
      },
    });
    return;
  }

  if (error instanceof AppError) {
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
