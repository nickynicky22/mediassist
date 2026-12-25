import { Router, type NextFunction, type Request, type Response } from "express";
import { AppError } from "../errors";
import {
  clearRefreshCookie,
  parseCookies,
  REFRESH_COOKIE,
  setCsrfCookie,
  setRefreshCookie,
} from "../lib/cookies";
import { canSendMail } from "../lib/mailer";
import { getAuth, requireAuth, requireNotDemo } from "../middleware/auth";
import { ensureCsrfToken, issueCsrfToken, requireCsrf } from "../middleware/csrf";
import { rateLimit } from "../middleware/rate-limit";
import {
  forgotPasswordSchema,
  loginSchema,
  mfaCodeSchema,
  mfaVerifySchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../schemas";
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
  type AuthSession,
} from "../services/auth-service";
import {
  disableMfa,
  enableMfa,
  startMfaSetup,
  verifyMfaLogin,
} from "../services/mfa-service";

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
function sendSession(
  res: Response,
  session: AuthSession,
  status = 200,
  extra: Record<string, unknown> = {},
): void {
  setRefreshCookie(res, session.refresh_token);
  setCsrfCookie(res, issueCsrfToken());

  res.status(status).json({
    access_token: session.access_token,
    expires_in: session.expires_in,
    user: session.user,
    ...extra,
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

/** Sans limite par IP, un script envoie des emails à des adresses différentes en boucle. */
const forgotIpLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `forgot:ip:${req.ip ?? "unknown"}`,
  message: "Trop de demandes. Réessayez plus tard.",
});

/**
 * L'inscription et la réinitialisation calculent un hash bcrypt (coût 12) avant
 * toute vérification : sans limite, un attaquant peut saturer le CPU sans compte.
 */
const registerLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `register:ip:${req.ip ?? "unknown"}`,
  message: "Trop de demandes d'inscription. Réessayez plus tard.",
});

const resetLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `reset:ip:${req.ip ?? "unknown"}`,
  message: "Trop de demandes de réinitialisation. Réessayez plus tard.",
});

const verifyEmailLimit = rateLimit({
  limit: 15,
  windowMs: 15 * 60 * 1000,
  key: (req) => `verify-email:ip:${req.ip ?? "unknown"}`,
  message: "Trop de tentatives de vérification. Réessayez dans quelques minutes.",
});

const resendVerificationLimit = rateLimit({
  limit: 3,
  windowMs: 60 * 60 * 1000,
  key: (req) => `resend-verification:${bodyEmail(req.body)}`,
  message: "Trop de demandes d'envoi. Réessayez plus tard.",
});

const resendVerificationIpLimit = rateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  key: (req) => `resend-verification:ip:${req.ip ?? "unknown"}`,
  message: "Trop de demandes d'envoi. Réessayez plus tard.",
});

/**
 * Sans transport configuré, aucun renvoi ne peut aboutir : répondre `202`
 * laisserait croire qu'un email est parti. Le défaut est global au serveur (il
 * ne révèle pas l'existence d'un compte) et le limiteur n'est pas consommé.
 */
function requireMailTransport(_req: Request, _res: Response, next: NextFunction): void {
  if (canSendMail()) {
    next();
    return;
  }

  next(
    new AppError(
      503,
      "MAIL_UNAVAILABLE",
      "L'envoi d'email n'est pas configuré sur le serveur. Réessayez plus tard.",
    ),
  );
}

/** Un code TOTP se devine en quelques essais : la vérification est strictement limitée. */
const mfaLimit = rateLimit({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  key: (req) => `mfa:ip:${req.ip ?? "unknown"}`,
  message: "Trop de tentatives de vérification. Réessayez plus tard.",
});

/** Activation, désactivation et génération de secret : bornées par compte. */
const mfaAccountLimit = rateLimit({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  key: (_req, res) =>
    `mfa:account:${(res.locals.auth as { userId?: string } | undefined)?.userId ?? "anonymous"}`,
  message: "Trop de tentatives de vérification. Réessayez plus tard.",
});

authRouter.get("/csrf", (req, res) => {
  res.status(200).json({ csrf_token: ensureCsrfToken(req, res) });
});

authRouter.post("/register", registerLimit, async (req, res) => {
  const body = registerSchema.parse(req.body);
  const { session, emailSent } = await register(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  // L'inscription réussit même sans email : le drapeau permet au frontend de le dire.
  sendSession(res, session, 201, { email_verification_sent: emailSent });
});

authRouter.post("/login", loginIpLimit, loginAccountLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const result = await login(body, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });

  if (result.mfa_required) {
    res.status(200).json({
      mfa_required: true,
      challenge_token: result.challenge_token,
      expires_in: result.expires_in,
    });
    return;
  }

  sendSession(res, result.session);
});

authRouter.post("/mfa/verify", mfaLimit, async (req, res) => {
  const body = mfaVerifySchema.parse(req.body);
  const session = await verifyMfaLogin(body.challenge_token, body.code, {
    ip: req.ip,
    userAgent: req.header("user-agent"),
  });
  sendSession(res, session);
});

authRouter.post("/mfa/setup", requireAuth, requireNotDemo, mfaAccountLimit, async (_req, res) => {
  const auth = getAuth(res);
  res.status(200).json(await startMfaSetup(auth.userId));
});

authRouter.post("/mfa/enable", requireAuth, requireNotDemo, mfaAccountLimit, async (req, res) => {
  const auth = getAuth(res);
  const body = mfaCodeSchema.parse(req.body);
  res.status(200).json(await enableMfa(auth.userId, body.code));
});

authRouter.post("/mfa/disable", requireAuth, requireNotDemo, mfaAccountLimit, async (req, res) => {
  const auth = getAuth(res);
  const body = mfaCodeSchema.parse(req.body);
  await disableMfa(auth.userId, body.code);
  res.status(204).end();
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

authRouter.post("/logout", requireAuth, requireNotDemo, requireCsrf, async (_req, res) => {
  const auth = getAuth(res);
  const token = parseCookies(_req.headers.cookie)[REFRESH_COOKIE];

  if (token) {
    await logout(auth.userId, token);
  }

  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.post("/verify-email", verifyEmailLimit, async (req, res) => {
  const body = verifyEmailSchema.parse(req.body);
  await verifyEmail(body.token);
  res.status(200).json({ status: "verified" });
});

authRouter.post(
  "/resend-verification",
  resendVerificationIpLimit,
  requireMailTransport,
  resendVerificationLimit,
  async (req, res) => {
    const body = forgotPasswordSchema.parse(req.body);
    await resendVerification(body.email);
    // Réponse volontairement identique que l'adresse existe ou non :
    // aucun champ ne révèle l'existence d'un compte non vérifié.
    res.status(202).json({ status: "accepted" });
  },
);

authRouter.post("/forgot-password", forgotIpLimit, forgotLimit, async (req, res) => {
  const body = forgotPasswordSchema.parse(req.body);
  await forgotPassword(body.email);
  res.status(202).json({ status: "accepted" });
});

authRouter.post("/reset-password", resetLimit, async (req, res) => {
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
