import { apiFetch } from "@/lib/api";
import type { AuthPayload, User } from "@/lib/types";

/** Endpoints d'authentification et de profil (/auth). */

export function login(email: string, password: string): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/auth/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
}

export function register(email: string, password: string, name?: string): Promise<AuthPayload> {
  const body: Record<string, string> = { email, password };
  if (name && name.trim() !== "") {
    body.name = name.trim();
  }
  return apiFetch<AuthPayload>("/auth/register", { method: "POST", body, auth: false });
}

export async function getProfile(signal?: AbortSignal): Promise<User> {
  const data = await apiFetch<{ user: User }>("/auth/profile", { signal });
  return data.user;
}

export async function updateProfile(fields: { name?: string; email?: string }): Promise<User> {
  const data = await apiFetch<{ user: User }>("/auth/profile", { method: "PUT", body: fields });
  return data.user;
}

export function updatePassword(currentPassword: string, newPassword: string): Promise<void> {
  return apiFetch<void>("/auth/password", {
    method: "PUT",
    body: { currentPassword, newPassword },
  });
}
