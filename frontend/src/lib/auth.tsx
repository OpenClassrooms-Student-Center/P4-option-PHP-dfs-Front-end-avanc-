"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getToken, setToken, UNAUTHORIZED_EVENT } from "@/lib/api";
import * as authApi from "@/lib/endpoints/auth";
import type { Project, User } from "@/lib/types";

type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  // Restauration de session : le jeton de session est revalidé auprès de l'API.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      // Reporté au tour suivant pour ne pas déclencher de rendu synchrone dans l'effet.
      const timer = window.setTimeout(() => setStatus("anonymous"), 0);
      return () => window.clearTimeout(timer);
    }

    let active = true;
    authApi
      .getProfile()
      .then((profile) => {
        if (active) {
          setUser(profile);
          setStatus("authenticated");
        }
      })
      .catch(() => {
        if (active) {
          setToken(null);
          setUser(null);
          setStatus("anonymous");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Toute réponse 401 hors connexion (jeton expiré ou révoqué) ferme la session.
  useEffect(() => {
    const handler = () => logout();
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler);
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const payload = await authApi.login(email, password);
    setToken(payload.token);
    setUser(payload.user);
    setStatus("authenticated");
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const payload = await authApi.register(email, password);
    setToken(payload.token);
    setUser(payload.user);
    setStatus("authenticated");
  }, []);

  const updateUser = useCallback((updated: User) => setUser(updated), []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout, updateUser }),
    [user, status, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth doit être utilisé dans AuthProvider");
  }
  return context;
}

/** Le propriétaire du projet (rôle ADMIN côté API) peut tout gérer. */
export function isProjectOwner(project: Project, userId: string): boolean {
  return project.ownerId === userId;
}

/** Modifier le projet et gérer ses contributeurs : propriétaire ou administrateur. */
export function canManageProject(project: Project, userId: string): boolean {
  return project.ownerId === userId || project.userRole === "ADMIN";
}
