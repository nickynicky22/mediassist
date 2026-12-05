import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";
import { logger } from "./logger";

// Render bloque le trafic sortant vers les ports SMTP 25, 465 et 587 sur les
// services gratuits. L'API Resend passe par HTTPS (443) et fonctionne partout :
// c'est le transport préféré dès que MAIL_API_KEY est défini. SMTP reste le
// repli (serveur dédié, ou service Render payant).
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const MAIL_TIMEOUT_MS = 10_000;

let transporter: Transporter | null = null;

/**
 * En développement, `EMAIL_OUTBOX_DIR` active une boîte d'envoi locale (ignorée
 * par git, permissions 600) : le lien reste utilisable sur la machine, et le
 * jeton ne passe ni par la console ni par un service externe. L'option est
 * explicite pour ne pas changer le comportement des tests et de la CI.
 */
function outboxEnabled(): boolean {
  return env.NODE_ENV === "development" && Boolean(env.EMAIL_OUTBOX_DIR);
}

type Mail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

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
  return Boolean(env.MAIL_API_KEY || env.BREVO_API_KEY || env.SMTP_HOST);
}

/** Un message peut-il partir ? En développement, la boîte locale compte. */
export function canSendMail(): boolean {
  return isMailConfigured() || outboxEnabled();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function sendViaApi(mail: Mail, apiKey: string): Promise<boolean> {
  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }),
      signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    });

    if (!response.ok) {
      // Statut seul : ni adresse, ni sujet, ni contenu dans le log.
      logger.error({ status: response.status }, "mail_send_failed");
      return false;
    }

    return true;
  } catch (error) {
    logger.error({ err: error }, "mail_send_failed");
    return false;
  }
}

function parseMailFrom(): { name: string; email: string } {
  const match = env.MAIL_FROM.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1] || "MediAssist", email: match[2] ?? env.MAIL_FROM.trim() };
  }
  return { name: "MediAssist", email: env.MAIL_FROM.trim() };
}

async function sendViaBrevo(mail: Mail, apiKey: string): Promise<boolean> {
  try {
    const sender = parseMailFrom();
    const response = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender,
        to: [{ email: mail.to }],
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    });

    if (!response.ok) {
      logger.error({ status: response.status }, "mail_send_failed");
      return false;
    }

    return true;
  } catch (error) {
    logger.error({ err: error }, "mail_send_failed");
    return false;
  }
}

async function sendViaSmtp(mail: Mail, transport: Transporter): Promise<boolean> {
  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return true;
  } catch (error) {
    // Aucun email, jeton ou contenu médical dans le log.
    logger.error({ err: error }, "mail_send_failed");
    return false;
  }
}

async function writeToOutbox(mail: Mail): Promise<boolean> {
  try {
    const directory = join(process.cwd(), env.EMAIL_OUTBOX_DIR ?? "tmp/outbox");
    await mkdir(directory, { recursive: true });
    const file = join(directory, `${Date.now()}-${randomBytes(4).toString("hex")}.txt`);
    await writeFile(file, `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`, {
      mode: 0o600,
    });
    logger.warn({ file }, "mail_written_to_outbox");
    return true;
  } catch (error) {
    logger.error({ err: error }, "mail_outbox_failed");
    return false;
  }
}

async function send(mail: Mail): Promise<boolean> {
  // Brevo est le transport HTTPS sans domaine propre : il peut envoyer à
  // n'importe quelle adresse. Resend (sans domaine vérifié) est limité à
  // l'adresse du compte ; on le garde en repli pour les envois au propriétaire.
  if (env.BREVO_API_KEY) {
    return sendViaBrevo(mail, env.BREVO_API_KEY);
  }

  if (env.MAIL_API_KEY) {
    return sendViaApi(mail, env.MAIL_API_KEY);
  }

  const transport = getTransporter();
  if (!transport) {
    if (outboxEnabled()) {
      return writeToOutbox(mail);
    }
    logger.warn("mail_not_configured");
    return false;
  }

  return sendViaSmtp(mail, transport);
}

export async function sendPasswordResetEmail(
  to: string,
  username: string,
  token: string,
): Promise<boolean> {
  // Le jeton vit dans le fragment : le navigateur ne l'envoie jamais au
  // serveur, donc il n'apparaît ni dans les journaux d'accès ni dans le Referer.
  const link = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/reset-password#token=${encodeURIComponent(token)}`;
  const name = escapeHtml(username);

  return send({
    to,
    subject: "MediAssist — réinitialisation de votre mot de passe",
    text: `Bonjour ${username},

Une réinitialisation de mot de passe a été demandée pour votre compte MediAssist.
Ce lien est valable 30 minutes et ne peut être utilisé qu'une fois :
${link}

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: `<p>Bonjour ${name},</p>
<p>Une réinitialisation de mot de passe a été demandée pour votre compte MediAssist.
Ce lien est valable <strong>30 minutes</strong> et ne peut être utilisé qu'une fois.</p>
<p><a href="${escapeHtml(link)}">Réinitialiser mon mot de passe</a></p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
  });
}

export async function sendVerificationEmail(
  to: string,
  username: string,
  token: string,
): Promise<boolean> {
  const link = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/verify-email#token=${encodeURIComponent(token)}`;
  const name = escapeHtml(username);

  return send({
    to,
    subject: "MediAssist — confirmez votre adresse email",
    text: `Bonjour ${username},

Votre compte MediAssist a été créé. Confirmez votre adresse email pour pouvoir poser des questions.
Ce lien est valable 24 heures et ne peut être utilisé qu'une fois :
${link}

Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email : aucun compte ne sera utilisé sans cette confirmation.`,
    html: `<p>Bonjour ${name},</p>
<p>Votre compte MediAssist a été créé. Confirmez votre adresse email pour pouvoir poser des questions.</p>
<p><a href="${escapeHtml(link)}">Confirmer mon adresse email</a></p>
<p>Ce lien est valable <strong>24 heures</strong> et ne peut être utilisé qu'une fois.</p>
<p>Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.</p>`,
  });
}

export async function sendInvitationEmail(
  to: string,
  code: string,
  expiresAt: Date,
): Promise<boolean> {
  return send({
    to,
    subject: "MediAssist — votre invitation",
    text: `Vous êtes invité à créer votre compte MediAssist.

Code d'invitation : ${code}
Valable jusqu'au : ${expiresAt.toISOString()}

Ce code est à usage unique et ne doit pas être partagé.`,
    html: `<p>Vous êtes invité à créer votre compte MediAssist.</p>
<p>Code d'invitation : <strong>${escapeHtml(code)}</strong><br />
Valable jusqu'au : ${escapeHtml(expiresAt.toISOString())}</p>
<p>Ce code est à usage unique et ne doit pas être partagé.</p>`,
  });
}
