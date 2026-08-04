"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

const STORAGE_KEY = "av_user";

export interface AuthUser {
  name: string;
}

function readStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

let cachedUser: AuthUser | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function getSnapshot(): AuthUser | null {
  if (!initialized) {
    cachedUser = readStoredUser();
    initialized = true;
  }
  return cachedUser;
}

function getServerSnapshot(): AuthUser | null {
  return null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setCachedUser(next: AuthUser | null) {
  cachedUser = next;
  initialized = true;
  for (const listener of listeners) listener();
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (user: AuthUser | null) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const login = (nextUser: AuthUser | null) => {
    try {
      if (nextUser) localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage no disponible — la sesión no persiste entre recargas
    }
    setCachedUser(nextUser);
  };

  const signOut = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage no disponible
    }
    setCachedUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
