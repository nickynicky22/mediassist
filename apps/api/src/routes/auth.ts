import { Router, type Response } from "express";
import { AppError } from "../errors";
import {
  clearRefreshCookie,
  parseCookies,
  REFRESH_COOKIE,
  setCsrfCookie,
  setRefreshCookie,
} from "../lib/cookies";
import { getAuth, requireAuth } from "../middleware/auth";
import { ensureCsrfToken, issueCsrfToken, requireCsrf } from "../middleware/csrf";
import { rateLimit } from "../middleware/rate-limit";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../schemas";
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  resetPassword,
  type AuthSession,
} from "../services/auth-service";

export const authRouter = Router();

function bodyEmail(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  const email = (body as { email?: unknown }).email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * Le refresh token ne quitte jamais le cookie HttpOnly : le corps de la réponse
 * ne contient que le jeton d'accès, conservé en mémoire par le frontend.
 */
function sendSession(res: Response, session: AuthSession, status = 200): void {
  setRefreshCookie(res, session.refresh_token);
  setCsrfCookie(res, issueCsrfToken());

  res.status(status).json({
    access_token: session.access_token,
    expires_in: session.expires_in,
    user: session.user,
  });
}

const loginIpLimit = rateLimit({
  limit: 5,
  windowMs: 15 * 60 * 1000,
  key: (req) => `login:ip:${req.ip ?? "unknown"}`,
  message: "Trop de tentatives de connexion. Réessayez dans quelques minutes.",
});

const loginAccountLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `login:account:${bodyEmail(req.body)}`,
  message: "Trop de tentatives sur ce compte. Réessayez plus tard.",
});

const forgotLimit = rateLimit({
  limit: 3,
  windowMs: 60 * 60 * 1000,
  key: (req) => `forgot:${bodyEmail(req.body)}`,
  message: "Trop de demandes. Réessayez plus tard.",
});

authRouter.get("/csrf", (req, res) => {
  res.status(200).json({ csrf_token: ensureCsrfToken(req, res) });
});

authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);
  const session = await register(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  sendSession(res, session, 201);
});

authRouter.post("/login", loginIpLimit, loginAccountLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const session = await login(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  sendSession(res, session);
});

authRouter.post("/refresh", requireCsrf, async (req, res) => {
  const token = parseCookies(req.headers.cookie)[REFRESH_COOKIE];
  if (!token) {
    throw new AppError(401, "TOKEN_EXPIRED", "Session expirée. Reconnectez-vous.");
  }

  const session = await refreshSession(token, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  sendSession(res, session);
});

authRouter.post("/logout", requireAuth, requireCsrf, async (_req, res) => {
  const auth = getAuth(res);
  const token = parseCookies(_req.headers.cookie)[REFRESH_COOKIE];

  if (token) {
    await logout(auth.userId, token);
  }

  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.post("/forgot-password", forgotLimit, async (req, res) => {
  const body = forgotPasswordSchema.parse(req.body);
  await forgotPassword(body.email);
  res.status(202).json({ status: "accepted" });
});

authRouter.post("/reset-password", async (req, res) => {
  const body = resetPasswordSchema.parse(req.body);
  await resetPassword(body.token, body.new_password);
  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (_req, res) => {
  const auth = getAuth(res);
  const user = await getCurrentUser(auth.userId);
  res.status(200).json(user);
});
