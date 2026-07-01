"use client";

import { useUIStore } from "@/store/uiStore";

interface RouteErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
  variant?: "danger" | "warning";
}

export default function RouteErrorPage({ error, reset, variant = "danger" }: RouteErrorPageProps) {
  const t = useUIStore((s) => s.t);
  const colorClass = variant === "warning" ? "bg-warning/10 text-warning" : "bg-danger/10 text-danger";
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 p-6 text-center">
      <div className={`grid h-16 w-16 place-items-center rounded-2xl ${colorClass}`}>
        <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01" /><circle cx="12" cy="12" r="10" />
        </svg>
      </div>
      <h2 className="text-lg font-bold text-foreground">{t.errors.somethingWrong}</h2>
      <p className="max-w-md text-sm text-foreground-secondary">{error.message}</p>
      <button onClick={reset} className="focus-ring rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-all hover:bg-primary-strong">
        {t.errors.retry}
      </button>
    </div>
  );
}
