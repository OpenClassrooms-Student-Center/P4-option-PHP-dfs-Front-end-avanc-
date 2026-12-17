/**
 * Client HTTP de l'API PHP.
 * Toutes les réponses réussies respectent l'enveloppe { success, message, data? }.
 * Le jeton JWT est conservé en sessionStorage (onglet courant uniquement, jamais
 * dans localStorage) et envoyé dans le header Authorization: Bearer.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const TOKEN_KEY = "abricot.token";
export const UNAUTHORIZED_EVENT = "abricot:unauthorized";

export type ApiEnveloppe<T> = {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
};

export type Health = {
  success: boolean;
  message: string;
  timestamp: string;
};

export type FieldIssue = { field: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors: FieldIssue[];

  constructor(message: string, status: number, code?: string, fieldErrors: FieldIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === "undefined") {
    return;
  }
  if (token === null) {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } else {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  /** false pour les routes publiques (connexion, inscription, santé). */
  auth?: boolean;
};

/** Routes dont un 401 ne signifie pas « session expirée » (identifiants refusés). */
function isCredentialCheckRoute(path: string): boolean {
  return (
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/password")
  );
}

/** Appelle l'API et renvoie `data`, ou lève une `ApiError` détaillée. */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, auth = true } = options;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const token = auth ? getToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw cause;
    }
    throw new ApiError(
      "Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.",
      0,
      "NETWORK_ERROR",
    );
  }

  const enveloppe = (await response.json().catch(() => null)) as
    | (ApiEnveloppe<T> & { data?: unknown })
    | null;

  if (!response.ok || !enveloppe?.success) {
    const status = response.status;
    const code = enveloppe?.error;
    const errors = extractFieldErrors(enveloppe?.data);

    // Session expirée ou révoquée : on prévient le contexte d'authentification.
    if (status === 401 && auth && !isCredentialCheckRoute(path) && typeof window !== "undefined") {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    throw new ApiError(
      enveloppe?.message ?? `Erreur HTTP ${status}`,
      status,
      code,
      errors,
    );
  }

  return enveloppe.data as T;
}

function extractFieldErrors(data: unknown): FieldIssue[] {
  if (typeof data !== "object" || data === null || !("errors" in data)) {
    return [];
  }
  const errors = (data as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) {
    return [];
  }
  return errors.filter(
    (entry): entry is FieldIssue =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as FieldIssue).field === "string" &&
      typeof (entry as FieldIssue).message === "string",
  );
}

/** Conservé pour le composant de vérification de santé (route publique sans enveloppe data). */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const enveloppe = (await response.json().catch(() => null)) as ApiEnveloppe<T> | null;
  if (!response.ok || !enveloppe?.success) {
    throw new ApiError(
      enveloppe?.message ?? `Erreur HTTP ${response.status}`,
      response.status,
      enveloppe?.error,
    );
  }
  return enveloppe.data as T;
}
