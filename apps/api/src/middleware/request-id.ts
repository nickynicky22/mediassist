import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

/** Seuls ces caractères sont repris : un identifiant client ne peut pas injecter de log. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.header("x-request-id");
  const id = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  res.locals.requestId = id;
  res.setHeader("x-request-id", id);
  next();
};
