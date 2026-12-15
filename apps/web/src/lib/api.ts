import type {
  AdminAiConfig,
  AdminInvitation,
  AdminLog,
  AdminMetrics,
  AdminUsage,
  AdminUser,
  ChatResponse,
  Consent,
  Conversation,
  HistoryResponse,
  MfaChallenge,
  MfaSetup,
  Session,
  User,
} from "./types";

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "/api/v1";

export const SESSION_EXPIRED_EVENT = "mediassist:session-expired";

const CSRF_COOKIE = "mediassist_csrf";
const DEMO_TOKEN_KEY = "mediassist_demo_token";

let accessToken: string | null = null;
let mfaChallenge: string | null = null;
let demoSession = false;

function isMfaChallenge(value: Session | MfaChallenge): value is MfaChallenge {
  return (value as MfaChallenge).mfa_required === true;
}
let csrfValue: string | null = null;
let csrfInFlight: Promise<string> | null = null;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfter: number | null;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId: string | null = null,
    retryAfter: number | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;
    try {
      return decodeURIComponent(trimmed.slice(prefix.length));
    } catch {
      return trimmed.slice(prefix.length);
    }
  }
  return null;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function storeSession(session: Session): void {
  accessToken = session.access_token;
  demoSession = Boolean(session.user.demo);
  try {
    if (demoSession) {
      sessionStorage.setItem(DEMO_TOKEN_KEY, session.access_token);
    } else {
      sessionStorage.removeItem(DEMO_TOKEN_KEY);
    }
  } catch {
    // Stockage indisponible (navigation privée stricte) : le jeton reste en mémoire.
  }
}

/** Restaure le jeton démo après un rechargement de l'onglet. */
export function restoreDemoToken(): boolean {
  try {
    const token = sessionStorage.getItem(DEMO_TOKEN_KEY);
    if (!token) return false;
    accessToken = token;
    demoSession = true;
    return true;
  } catch {
    return false;
  }
}

export function clearSession(): void {
  accessToken = null;
  mfaChallenge = null;
  csrfValue = null;
  demoSession = false;
  try {
    sessionStorage.removeItem(DEMO_TOKEN_KEY);
  } catch {
    // Rien à nettoyer si le stockage est indisponible.
  }
}

interface ErrorPayload {
  error?: { code?: string; message?: string; request_id?: string };
}

async function rawRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Connexion impossible. Vérifiez votre réseau puis réessayez.",
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = (payload as ErrorPayload | null)?.error;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ApiError(
      response.status,
      error?.code ?? "INTERNAL_ERROR",
      error?.message ?? "Une erreur est survenue. Réessayez dans un instant.",
      error?.request_id ?? null,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    );
  }

  return payload as T;
}

/** Jeton de double envoi : lisible en cookie, renvoyé en en-tête sur les actions à cookie. */
async function csrf(): Promise<string> {
  if (csrfValue) return csrfValue;

  const fromCookie = readCookie(CSRF_COOKIE);
  if (fromCookie) {
    csrfValue = fromCookie;
    return fromCookie;
  }

  if (csrfInFlight) return csrfInFlight;

  csrfInFlight = (async () => {
    try {
      const payload = await rawRequest<{ csrf_token: string }>("/auth/csrf");
      csrfValue = payload.csrf_token;
      return payload.csrf_token;
    } finally {
      csrfInFlight = null;
    }
  })();

  return csrfInFlight;
}

let refreshInFlight: Promise<boolean> | null = null;

/** Déduplique les rotations concurrentes : un refresh token ne doit être consommé qu'une fois. */
function refreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const token = await csrf();
      const session = await rawRequest<Session>("/auth/refresh", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
      });
      storeSession(session);
      return true;
    } catch {
      clearSession();
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await rawRequest<T>(path, init);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      // Pas de refresh en démo : session expirée ou révoquée → retour à la connexion.
      if (demoSession || error.code === "DEMO_EXPIRED") {
        clearSession();
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        throw error;
      }
      if (error.code === "TOKEN_EXPIRED" || error.code === "AUTH_REQUIRED") {
        const refreshed = await refreshTokens();
        if (refreshed) return rawRequest<T>(path, init);
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
    }

    if (error instanceof ApiError && error.status === 403 && error.code === "CSRF_INVALID") {
      // Le cookie CSRF a expiré ou a été renouvelé : on le relit et on réessaie une fois.
      csrfValue = null;
      const token = await csrf();
      const headers = new Headers(init.headers);
      headers.set("X-CSRF-Token", token);
      return rawRequest<T>(path, { ...init, headers });
    }

    throw error;
  }
}

function jsonBody(body: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(body) };
}

async function cookieAction<T>(path: string, body?: unknown): Promise<T> {
  const token = await csrf();
  return request<T>(path, {
    method: "POST",
    headers: { "X-CSRF-Token": token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const api = {
  /** Renvoie `true` quand un code de double authentification est nécessaire. */
  async login(email: string, password: string): Promise<boolean> {
    const result = await request<Session | MfaChallenge>(
      "/auth/login",
      jsonBody({ email, password }),
    );

    if (isMfaChallenge(result)) {
      mfaChallenge = result.challenge_token;
      return true;
    }

    storeSession(result);
    return false;
  },
  async verifyMfa(code: string) {
    if (!mfaChallenge) throw new ApiError(401, "TOKEN_EXPIRED", "Recommencez la connexion.");
    const session = await request<Session>(
      "/auth/mfa/verify",
      jsonBody({ challenge_token: mfaChallenge, code }),
    );
    mfaChallenge = null;
    storeSession(session);
    return session.user;
  },
  async startMfaSetup() {
    return request<MfaSetup>("/auth/mfa/setup", { method: "POST" });
  },
  async enableMfa(code: string) {
    return request<{ recovery_codes: string[] }>("/auth/mfa/enable", jsonBody({ code }));
  },
  async disableMfa(code: string) {
    return request<void>("/auth/mfa/disable", jsonBody({ code }));
  },
  async register(input: { username: string; email: string; password: string }) {
    const session = await request<Session & { email_verification_sent: boolean }>(
      "/auth/register",
      jsonBody(input),
    );
    storeSession(session);
    return session;
  },
  me() {
    return request<User>("/auth/me");
  },
  refresh: refreshTokens,
  async startDemo() {
    const session = await rawRequest<Session>("/demo/session", { method: "POST" });
    storeSession(session);
    return session.user;
  },
  async startQuickDemo() {
    const session = await rawRequest<Session>("/demo/quick", { method: "POST" });
    storeSession(session);
    return session.user;
  },
  async logout() {
    try {
      if (demoSession) {
        await rawRequest<void>("/demo/end", { method: "POST" });
      } else {
        await cookieAction<void>("/auth/logout");
      }
    } catch {
      // La déconnexion locale reste valable même si le réseau échoue.
    } finally {
      clearSession();
    }
  },
  forgotPassword(email: string) {
    return request<{ status: string }>("/auth/forgot-password", jsonBody({ email }));
  },
  resetPassword(token: string, newPassword: string) {
    return request<void>("/auth/reset-password", jsonBody({ token, new_password: newPassword }));
  },
  verifyEmail(token: string) {
    return request<{ status: string }>("/auth/verify-email", jsonBody({ token }));
  },
  resendVerification(email: string) {
    return request<{ status: string; email_sent: boolean }>(
      "/auth/resend-verification",
      jsonBody({ email }),
    );
  },
  consents() {
    return request<Consent[]>("/consents");
  },
  acceptConsent(documentType: Consent["document_type"], version: string) {
    return request<{ status: string }>(
      "/consents",
      jsonBody({ document_type: documentType, document_version: version }),
    );
  },
  history(limit = 50) {
    return request<HistoryResponse>(`/chat/history?limit=${limit}`);
  },
  conversation(id: string) {
    return request<Conversation>(`/chat/${id}`);
  },
  sendMessage(input: {
    conversation_id?: string | null;
    client_message_id: string;
    message: string;
  }) {
    return request<ChatResponse>("/chat", jsonBody(input));
  },
  deleteConversation(id: string) {
    return request<void>(`/chat/${id}`, { method: "DELETE" });
  },
  feedback(conversationId: string, messageId: string, rating: "helpful" | "not_helpful") {
    return request<{ status: string }>(
      `/chat/${conversationId}/feedback`,
      jsonBody({ message_id: messageId, rating }),
    );
  },
  updateProfile(input: { username?: string; current_password?: string; new_password?: string }) {
    return request<User>("/profile", { method: "PUT", body: JSON.stringify(input) });
  },
  deleteAccount(password: string, confirmation: string) {
    return request<{ status: string }>("/profile", {
      method: "DELETE",
      body: JSON.stringify({ password, confirmation }),
    });
  },
  async exportProfile(): Promise<Blob> {
    const data = await request<unknown>("/profile/export");
    return new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  },
  health() {
    return request<{ status: string; dependencies: Record<string, string> }>("/health");
  },
  admin: {
    users(limit = 50) {
      return request<AdminUser[]>(`/admin/users?limit=${limit}`);
    },
    createInvitation(input: { email?: string; expires_in_days?: number }) {
      return request<AdminInvitation>("/admin/invitations", jsonBody(input));
    },
    setUserStatus(id: string, status: "active" | "suspended") {
      return request<AdminUser>(`/admin/users/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
    },
    metrics() {
      return request<AdminMetrics>("/admin/metrics");
    },
    usage(date?: string) {
      const query = date ? `?date=${encodeURIComponent(date)}` : "";
      return request<AdminUsage>(`/admin/usage${query}`);
    },
    logs(limit = 50) {
      return request<{ items: AdminLog[] }>(`/admin/logs?limit=${limit}`);
    },
    aiConfig() {
      return request<AdminAiConfig>("/admin/ai-config");
    },
    updateAiConfig(input: Partial<Omit<AdminAiConfig, "prompt_version">>) {
      return request<AdminAiConfig>("/admin/ai-config", {
        method: "PUT",
        body: JSON.stringify(input),
      });
    },
  },
};
