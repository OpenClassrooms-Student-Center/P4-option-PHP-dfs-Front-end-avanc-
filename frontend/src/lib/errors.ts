import { ApiError } from "@/lib/api";

/** Message lisible pour l'utilisateur à partir d'une erreur inconnue. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) {
      return "Impossible de joindre le serveur. Vérifiez que l'API est lancée puis réessayez.";
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Une erreur inattendue est survenue.";
}

/**
 * Transforme les erreurs de validation de l'API en index champ → message.
 * Les champs indexés (`assigneeIds[0]`) sont rattachés à leur champ parent.
 */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const issue of error.fieldErrors) {
    const parent = issue.field.replace(/\[\d+\]$/, "");
    if (!(parent in result)) {
      result[parent] = issue.message;
    }
  }
  return result;
}

/** Indique si une erreur correspond à un accès refusé (403). */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/** Indique si une erreur correspond à une ressource introuvable (404). */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
