/**
 * Client HTTP minimal vers l'API PHP.
 * Toutes les réponses respectent l'enveloppe { success, message, data?, error? }.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type ApiEnveloppe<T> = {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/** Appelle l'API et renvoie le contenu de `data`, ou lève une `ApiError`. */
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

/** Réponse de `GET /health`, seule route publique sans enveloppe `data`. */
export type Health = {
  success: boolean;
  message: string;
  timestamp: string;
};
