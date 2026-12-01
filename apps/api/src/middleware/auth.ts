import type { RequestHandler, Response } from "express";
import { AppError } from "../errors";
import { verifyAccessToken } from "../lib/auth";
import { findUserById } from "../repositories/users";
import type { AuthContext } from "../types";

export const requireAuth: RequestHandler = (req, _res, next) => {
  void (async () => {
    const header = req.header("authorization");
    if (!header?.startsWith("Bearer ")) {
      throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
    }

    const payload = verifyAccessToken(header.slice(7).trim());
    if (!payload) {
      throw new AppError(401, "TOKEN_EXPIRED", "Session expirée. Reconnectez-vous.");
    }

    const user = await findUserById(payload.sub);
    if (!user || user.status === "deleted") {
      throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
    }
    if (user.status === "suspended") {
      throw new AppError(403, "FORBIDDEN", "Ce compte est suspendu.");
    }

    // La déconnexion et le changement de mot de passe incrémentent cette version :
    // un jeton volé cesse d'être utile immédiatement, sans attendre ses 15 minutes.
    if (Number(user.token_version ?? 0) !== payload.tokenVersion) {
      throw new AppError(401, "TOKEN_EXPIRED", "Session expirée. Reconnectez-vous.");
    }

    _res.locals.auth = { userId: String(user.id), role: user.role } satisfies AuthContext;
    next();
  })().catch(next);
};

export function getAuth(res: Response): AuthContext {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }
  return auth;
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) {
    next(new AppError(401, "AUTH_REQUIRED", "Authentification requise."));
    return;
  }
  if (auth.role !== "admin") {
    next(new AppError(403, "FORBIDDEN", "Rôle insuffisant."));
    return;
  }
  next();
};
