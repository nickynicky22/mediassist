import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";
import { logger } from "./logger";

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST) return null;

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  return transporter;
}

export function isMailConfigured(): boolean {
  return Boolean(env.SMTP_HOST);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function send(to: string, subject: string, text: string, html: string): Promise<boolean> {
  const transport = getTransporter();
  if (!transport) {
    logger.warn("mail_not_configured");
    return false;
  }

  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return true;
  } catch (error) {
    // Aucun email, jeton ou contenu médical dans le log.
    logger.error({ err: error }, "mail_send_failed");
    return false;
  }
}

export async function sendPasswordResetEmail(
  to: string,
  username: string,
  token: string,
): Promise<boolean> {
  const link = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  const name = escapeHtml(username);

  return send(
    to,
    "MediAssist — réinitialisation de votre mot de passe",
    `Bonjour ${username},

Une réinitialisation de mot de passe a été demandée pour votre compte MediAssist.
Ce lien est valable 30 minutes et ne peut être utilisé qu'une fois :
${link}

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    `<p>Bonjour ${name},</p>
<p>Une réinitialisation de mot de passe a été demandée pour votre compte MediAssist.
Ce lien est valable <strong>30 minutes</strong> et ne peut être utilisé qu'une fois.</p>
<p><a href="${escapeHtml(link)}">Réinitialiser mon mot de passe</a></p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
  );
}

export async function sendVerificationEmail(
  to: string,
  username: string,
  token: string,
): Promise<boolean> {
  const link = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}`;
  const name = escapeHtml(username);

  return send(
    to,
    "MediAssist — confirmez votre adresse email",
    `Bonjour ${username},

Votre compte MediAssist a été créé. Confirmez votre adresse email pour pouvoir poser des questions.
Ce lien est valable 24 heures et ne peut être utilisé qu'une fois :
${link}

Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email : aucun compte ne sera utilisé sans cette confirmation.`,
    `<p>Bonjour ${name},</p>
<p>Votre compte MediAssist a été créé. Confirmez votre adresse email pour pouvoir poser des questions.</p>
<p><a href="${escapeHtml(link)}">Confirmer mon adresse email</a></p>
<p>Ce lien est valable <strong>24 heures</strong> et ne peut être utilisé qu'une fois.</p>
<p>Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.</p>`,
  );
}

export async function sendInvitationEmail(
  to: string,
  code: string,
  expiresAt: Date,
): Promise<boolean> {
  return send(
    to,
    "MediAssist — votre invitation",
    `Vous êtes invité à créer votre compte MediAssist.

Code d'invitation : ${code}
Valable jusqu'au : ${expiresAt.toISOString()}

Ce code est à usage unique et ne doit pas être partagé.`,
    `<p>Vous êtes invité à créer votre compte MediAssist.</p>
<p>Code d'invitation : <strong>${escapeHtml(code)}</strong><br />
Valable jusqu'au : ${escapeHtml(expiresAt.toISOString())}</p>
<p>Ce code est à usage unique et ne doit pas être partagé.</p>`,
  );
}
