// ============================================================
// Navisha Learn — Toast Container
// ============================================================

"use client";

import { useUIStore } from "@/store/uiStore";
import type { ToastType } from "@/types";

const ICONS: Record<ToastType, string> = { success: "✓", error: "✕", warning: "⚠", info: "ℹ" };
const ACCENT: Record<ToastType, string> = {
  success: "text-success",
  error: "text-danger",
  warning: "text-warning",
  info: "text-info",
};

export default function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);
  const t = useUIStore((s) => s.t);
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-6 right-6 z-[100] flex w-full max-w-sm flex-col gap-2.5"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === "error" ? "alert" : "status"}
          aria-live={toast.type === "error" ? "assertive" : "polite"}
          className="glass-elev animate-fade-in-up pointer-events-auto flex items-start gap-3 rounded-2xl border border-border px-4 py-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
        >
          <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold ${ACCENT[toast.type]}`}>
            {ICONS[toast.type]}
          </span>
          <p className="flex-1 pt-0.5 text-sm font-medium leading-snug text-foreground">
            {toast.message}
          </p>
          <button
            onClick={() => removeToast(toast.id)}
            aria-label={t.common.dismiss}
            className="shrink-0 rounded-lg p-1 text-foreground-muted transition-colors hover:bg-muted hover:text-foreground"
          >
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
