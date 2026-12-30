import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { api, setUnauthorizedHandler } from "../api/client";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

interface AuthContextType {
  user: User | null;
  /** "offline" means we could not ask the server who is signed in. */
  status: "loading" | "ready" | "offline";
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextType["status"]>("loading");

  const refreshUser = useCallback(async () => {
    setStatus("loading");
    try {
      const response = await api.get("/auth/me");
      setUser(response.data.data.user);
      setStatus("ready");
    } catch (error) {
      setUser(null);
      const signedOut = isAxiosError(error) && error.response?.status === 401;
      setStatus(signedOut ? "ready" : "offline");
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    void refreshUser();
  }, [refreshUser]);

  // Cached data belongs to one person: drop it whenever that changes.
  const startSession = (nextUser: User) => {
    queryClient.clear();
    setUser(nextUser);
    setStatus("ready");
  };

  const login = async (email: string, password: string) => {
    const response = await api.post("/auth/login", { email, password });
    startSession(response.data.data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const response = await api.post("/auth/register", { name, email, password });
    startSession(response.data.data.user);
  };

  // If this fails the session is still alive, so the caller must say so
  // rather than pretend the user is signed out.
  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{ user, status, login, register, logout, refreshUser, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
