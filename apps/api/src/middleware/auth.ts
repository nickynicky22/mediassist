import type { RequestHandler, Response } from "express";
import { AppError } from "../errors";
import { verifyAccessToken } from "../lib/auth";
import { findDemoSessionById } from "../repositories/demo";
import { findUserById } from "../repositories/users";
import type { AuthContext, DemoMode } from "../types";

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

    // Jeton de démonstration : la session en base est la seule preuve acceptée.
    // Elle doit exister, ne pas être révoquée ni expirée, appartenir au compte
    // démo et conserver le même mode (libre ou compte démo) que le jeton.
    if (payload.demo) {
      const session = payload.demoSessionId
        ? await findDemoSessionById(payload.demoSessionId)
        : null;
      const sessionMode: DemoMode = session?.mode === "quick" ? "quick" : "free";
      const userMode: DemoMode = user?.demo_mode === "quick" ? "quick" : "free";
      const valid =
        Boolean(session) &&
        !session?.revoked_at &&
        new Date(session!.expires_at).getTime() > Date.now() &&
        String(session?.user_id) === payload.sub &&
        Boolean(user) &&
        user?.status === "active" &&
        Number(user?.is_demo) === 1 &&
        Number(user?.is_demo_template ?? 0) === 0 &&
        sessionMode === payload.demoMode &&
        userMode === payload.demoMode;

      if (!valid) {
        throw new AppError(
          401,
          "DEMO_EXPIRED",
          "La session de démonstration a expiré. Relancez la démonstration.",
        );
      }

      _res.locals.auth = {
        userId: payload.sub,
        role: "patient",
        demo: true,
        demoMode: payload.demoMode,
        demoSessionId: payload.demoSessionId,
      } satisfies AuthContext;
      next();
      return;
    }

    if (!user || user.status === "deleted" || Number(user.is_demo) === 1) {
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

    _res.locals.auth = {
      userId: String(user.id),
      role: user.role,
      demo: false,
      demoMode: null,
      demoSessionId: null,
    } satisfies AuthContext;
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

/** Bloque côté serveur les actions interdites aux deux modes de démonstration. */
export const requireNotDemo: RequestHandler = (_req, res, next) => {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) {
    next(new AppError(401, "AUTH_REQUIRED", "Authentification requise."));
    return;
  }
  if (auth.demo) {
    next(
      new AppError(
        403,
        "DEMO_FORBIDDEN",
        "Cette action est indisponible en mode démonstration.",
      ),
    );
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (_req, res, next) => {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) {
    next(new AppError(401, "AUTH_REQUIRED", "Authentification requise."));
    return;
  }
  if (auth.demo) {
    next(
      new AppError(
        403,
        "DEMO_FORBIDDEN",
        "Cette action est indisponible en mode démonstration.",
      ),
    );
    return;
  }
  if (auth.role !== "admin") {
    next(new AppError(403, "FORBIDDEN", "Rôle insuffisant."));
    return;
  }
  next();
};
