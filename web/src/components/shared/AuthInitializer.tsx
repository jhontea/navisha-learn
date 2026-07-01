// ============================================================
// Navisha Learn — Auth Initializer
// Handles token from URL fragment (OAuth callback redirect).
// Does NOT call fetchMe() — that is handled by RequireAuth.
// ============================================================

"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/authStore";
import { baseURL } from "@/lib/api";

export default function AuthInitializer() {
  const { login } = useAuthStore();

  // Extract token from URL fragment (from OAuth callback redirect)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash;
    if (hash && hash.startsWith("#token=")) {
      const token = hash.replace("#token=", "");
      // Clean the URL without full page reload
      window.history.replaceState({}, "", window.location.pathname);

      // Send token to backend to get user info
      fetch(`${baseURL}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      })
        .then((res) => {
          if (!res.ok) throw new Error("auth failed");
          return res.json();
        })
        .then((user) => {
          if (user && user.id) {
            login(user, token);
          }
        })
        .catch(() => {
          // Token invalid — just ignore, RequireAuth will handle the redirect
        });
    }
    // Don't call fetchMe here — RequireAuth handles it per-page
  }, []);

  return null;
}
