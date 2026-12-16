import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, clearStoredToken, getStoredToken, setStoredToken } from "../lib/api";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  language: string;
  setLanguage: (lang: string) => void;
  loginWithToken: (token: string, userData: User, remember?: boolean) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState("en");

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<User>("/api/auth/me");
      setUser(me);
      if (me.profile?.preferred_language) {
        setLanguageState(me.profile.preferred_language);
      }
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithToken = (token: string, userData: User, remember = true) => {
    setStoredToken(token, remember);
    setUser(userData);
    if (userData.profile?.preferred_language) {
      setLanguageState(userData.profile.preferred_language);
    }
  };

  const setLanguage = async (lang: string) => {
    setLanguageState(lang);
    if (user) {
      try {
        await apiRequest("/api/settings", {
          method: "PUT",
          body: JSON.stringify({ preferred_language: lang }),
        });
      } catch {
        // non-blocking
      }
    }
  };

  const logout = () => {
    clearStoredToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        language,
        setLanguage,
        loginWithToken,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
