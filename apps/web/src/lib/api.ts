import type { ChatResponse, Consent, Conversation, HistoryResponse, Session, User } from "./types";

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "/api/v1";

const REFRESH_KEY = "mediassist.refresh_token";
export const SESSION_EXPIRED_EVENT = "mediassist:session-expired";

let accessToken: string | null = null;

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

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

function storeRefreshToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(REFRESH_KEY, token);
    else window.localStorage.removeItem(REFRESH_KEY);
  } catch {
    // Le stockage peut être indisponible : la session reste en mémoire.
  }
}

export function storeSession(session: Session): void {
  accessToken = session.access_token;
  storeRefreshToken(session.refresh_token);
}

export function clearSession(): void {
  accessToken = null;
  storeRefreshToken(null);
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
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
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

let refreshInFlight: Promise<boolean> | null = null;

/** Déduplique les rotations concurrentes : un refresh token ne doit être consommé qu'une fois. */
function refreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return Promise.resolve(false);

  refreshInFlight = (async () => {
    try {
      const session = await rawRequest<Session>("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken }),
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
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      (error.code === "TOKEN_EXPIRED" || error.code === "AUTH_REQUIRED") &&
      getStoredRefreshToken()
    ) {
      const refreshed = await refreshTokens();
      if (refreshed) return rawRequest<T>(path, init);
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw error;
  }
}

function jsonBody(body: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(body) };
}

export const api = {
  async login(email: string, password: string) {
    const session = await request<Session>("/auth/login", jsonBody({ email, password }));
    storeSession(session);
    return session;
  },
  async register(input: {
    invitation_code: string;
    username: string;
    email: string;
    password: string;
  }) {
    const session = await request<Session>("/auth/register", jsonBody(input));
    storeSession(session);
    return session;
  },
  me() {
    return request<User>("/auth/me");
  },
  refresh: refreshTokens,
  async logout() {
    const refreshToken = getStoredRefreshToken();
    try {
      if (refreshToken) {
        await request<void>("/auth/logout", jsonBody({ refresh_token: refreshToken }));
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
};
