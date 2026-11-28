import { Router } from "express";
import { rateLimit } from "../middleware/rate-limit";
import { getAuth, requireAuth } from "../middleware/auth";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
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
} from "../services/auth-service";

export const authRouter = Router();

function bodyEmail(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  const email = (body as { email?: unknown }).email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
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

authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);
  const session = await register(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  res.status(201).json(session);
});

authRouter.post("/login", loginIpLimit, loginAccountLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const session = await login(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  res.status(200).json(session);
});

authRouter.post("/refresh", async (req, res) => {
  const body = refreshSchema.parse(req.body);
  const session = await refreshSession(body.refresh_token, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  res.status(200).json(session);
});

authRouter.post("/logout", requireAuth, async (req, res) => {
  const body = refreshSchema.parse(req.body);
  const auth = getAuth(res);
  await logout(auth.userId, body.refresh_token);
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
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (_req, res) => {
  const auth = getAuth(res);
  const user = await getCurrentUser(auth.userId);
  res.status(200).json(user);
});
