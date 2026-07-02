// ============================================================
// Navisha Learn — UI Store (Zustand)
// ============================================================

import { create } from "zustand";
import type { Toast, ToastType } from "@/types";
import type { Language, TranslationsWide } from "@/lib/i18n";
import { translations } from "@/lib/i18n";

// Detect initial language from localStorage (client-side only)
function getInitialLanguage(): Language {
  if (typeof window === "undefined") return "id";
  const stored = localStorage.getItem("navisha_lang");
  if (stored === "id" || stored === "en") return stored;
  return "id";
}

function getInitialTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem("navisha_theme");
  if (stored === "light" || stored === "dark") return stored;
  // Respect OS preference as fallback
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme: "light" | "dark") {
  if (typeof document === "undefined") return;
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  theme: "light" | "dark";
  toasts: Toast[];
  language: Language;
  headerHidden: boolean;

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setTheme: (t: "light" | "dark") => void;
  toggleTheme: () => void;
  setLanguage: (lang: Language) => void;
  setHeaderHidden: (h: boolean) => void;
  addToast: (toast: { type: ToastType; message: string }) => void;
  removeToast: (id: string) => void;
  t: TranslationsWide;
}

// Track toast timers for cleanup on manual dismiss
const _toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("navisha_sidebar_collapsed") === "true";
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarOpen: false,
  sidebarCollapsed: getInitialSidebarCollapsed(),
  theme: "light",
  toasts: [],
  language: "id",
  headerHidden: false,
  t: translations.id,

  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
  setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),
  toggleSidebarCollapsed: () => {
    const next = !get().sidebarCollapsed;
    if (typeof window !== "undefined") localStorage.setItem("navisha_sidebar_collapsed", String(next));
    set({ sidebarCollapsed: next });
  },

  setTheme: (theme: "light" | "dark") => {
    if (typeof window !== "undefined") {
      localStorage.setItem("navisha_theme", theme);
    }
    applyTheme(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === "light" ? "dark" : "light";
    get().setTheme(next);
  },

  setLanguage: (lang: Language) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("navisha_lang", lang);
      document.documentElement.lang = lang;
    }
    set({ language: lang, t: translations[lang] });
  },

  setHeaderHidden: (hidden: boolean) => set({ headerHidden: hidden }),

  addToast: (toast: { type: ToastType; message: string }) => {
    const id = typeof crypto?.randomUUID === "function"
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
    set({ toasts: [...get().toasts, { id, ...toast }] });
    // Use a self-contained timeout that captures the id directly (no stale closure)
    const timer = setTimeout(() => {
      // Always read fresh state at fire time
      useUIStore.setState((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4000);
    // Store timer ref so it can be cleaned up on unmount
    _toastTimers.set(id, timer);
    // Prevent keeping event loop alive in SSR/test environments
    if (typeof timer === "object" && "unref" in timer) {
      (timer as NodeJS.Timeout).unref();
    }
  },

  removeToast: (id: string) => {
    // Clean up timer if toast is manually dismissed
    const timer = _toastTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      _toastTimers.delete(id);
    }
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));

// Hook shortcut: const t = useT()
export function useT() {
  return useUIStore((s) => s.t);
}

// Initialize language and theme from localStorage on first client render
export function initLanguage() {
  if (typeof window === "undefined") return;
  const lang = getInitialLanguage();
  useUIStore.getState().setLanguage(lang);
}

export function initTheme() {
  if (typeof window === "undefined") return;
  const theme = getInitialTheme();
  useUIStore.getState().setTheme(theme);
}

// Batched init: calls setLanguage and setTheme in a single store update
// to avoid two separate React state updates on mount.
export function initApp() {
  if (typeof window === "undefined") return;
  const store = useUIStore.getState();
  const theme = getInitialTheme();
  const lang = getInitialLanguage();
  // Apply theme class synchronously before state update
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
  document.documentElement.lang = lang;
  // Single state update with both values
  useUIStore.setState({
    language: lang,
    theme: theme,
    t: translations[lang],
  });
}
