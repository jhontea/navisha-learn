// ============================================================
// Navisha Learn — Auth Store
// ============================================================

import { create } from "zustand";
import { baseURL } from "@/lib/api";

export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  _fetching: boolean;
  login: (user: User, token: string) => void;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
  getUserId: () => string | null;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  _fetching: false,

  login: (user, token) => {
    set({ user, token, isLoading: false });
  },

  logout: async () => {
    const { token } = get();
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      await fetch(`${baseURL}/api/v1/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers,
      });
    } catch {
      // ignore network errors during logout
    }
    set({ user: null, token: null, isLoading: false });
  },

  fetchMe: async () => {
    // Prevent concurrent fetchMe calls
    if (get()._fetching) return;
    set({ _fetching: true });

    const { token } = get();
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const res = await fetch(`${baseURL}/api/v1/auth/me`, {
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const user = await res.json();
        if (user && user.id) {
          set({ user, isLoading: false, _fetching: false });
          return;
        }
      }
      set({ user: null, isLoading: false, _fetching: false });
    } catch {
      set({ user: null, isLoading: false, _fetching: false });
    }
  },

  getUserId: () => {
    return get().user?.id ?? null;
  },
}));
