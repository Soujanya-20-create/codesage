"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setAccessToken } from "@/lib/api";

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  is_email_verified: boolean;
  oauth_providers: string[];
  created_at: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<{ message: string; dev_verification_token?: string }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const tokenResp = await api.post<{ access_token: string }>("/auth/refresh");
      setAccessToken(tokenResp.access_token);
      const me = await api.get<User>("/users/me");
      setUser(me);
      return true;
    } catch {
      setAccessToken(null);
      setUser(null);
      return false;
    }
  }, []);

  useEffect(() => {
    void refreshSession().finally(() => setIsLoading(false));
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    const tokenResp = await api.post<{ access_token: string }>("/auth/login", { email, password });
    setAccessToken(tokenResp.access_token);
    const me = await api.get<User>("/users/me");
    setUser(me);
  };

  const register = async (email: string, password: string, fullName: string) => {
    return api.post<{ message: string; dev_verification_token?: string }>("/auth/register", {
      email,
      password,
      full_name: fullName,
    });
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
