import { apiFetch } from "@/lib/api";
import type { PublicUser } from "@/lib/types";

/** Recherche d'utilisateurs pour l'autocomplete des contributeurs (2 caractères minimum). */

export async function searchUsers(query: string, signal?: AbortSignal): Promise<PublicUser[]> {
  const data = await apiFetch<{ users: PublicUser[] }>(
    `/users/search?query=${encodeURIComponent(query)}`,
    { signal },
  );
  return data.users;
}
