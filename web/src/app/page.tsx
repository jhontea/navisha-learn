// ============================================================
// Navisha Learn — Homepage (Client Component)
// ============================================================

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { useT } from "@/store/uiStore";
import LanguageSwitcher from "@/components/shared/LanguageSwitcher";
import ThemeToggle from "@/components/shared/ThemeToggle";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:9200";

const FEATURES = [
  { icon: "📚", gradient: "from-indigo-500 to-violet-500", titleKey: "feature1Title" as const, descKey: "feature1Desc" as const },
  { icon: "🧠", gradient: "from-emerald-500 to-teal-500", titleKey: "feature2Title" as const, descKey: "feature2Desc" as const },
  { icon: "📊", gradient: "from-pink-500 to-rose-500", titleKey: "feature3Title" as const, descKey: "feature3Desc" as const },
] as const;

export default function HomePage() {
  const t = useT();
  const { user, isLoading, fetchMe } = useAuthStore();

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const handleGoogleLogin = () => {
    window.location.href = `${API_BASE}/api/v1/auth/google/login`;
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-end gap-2 px-4 py-4 sm:px-8">
        {user ? (
          <div className="flex items-center gap-3">
            <Link
              href="/chapters"
              className="text-sm font-semibold text-primary hover:text-primary-strong transition-colors"
            >
              {t.sidebar.learn}
            </Link>
            <span className="text-sm text-foreground-muted">{user.name}</span>
          </div>
        ) : (
          <span className="text-sm text-foreground-muted">{t.appName}</span>
        )}
        <ThemeToggle />
        <LanguageSwitcher />
      </div>

      {/* Hero */}
      <main className="flex flex-1 flex-col">
        <section className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:py-24">
          <div className="mx-auto max-w-3xl space-y-6">
            <span className="animate-fade-in-up anim-delay-1 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-foreground-secondary shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-success" />
              {t.home.tagline} System Design
            </span>
            <h1 className="animate-fade-in-up anim-delay-2 text-5xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-7xl">
              {t.appName}
            </h1>
            <p className="animate-fade-in-up anim-delay-3 mx-auto max-w-xl text-lg text-foreground-secondary">
              {t.home.tagline}{" "}
              <span className="font-bold text-foreground">System Design</span>{" "}
              {t.home.taglineSuffix}
            </p>

            {/* CTA — changes based on auth status */}
            {isLoading ? (
              <div className="flex justify-center pt-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
              </div>
            ) : user ? (
              <div className="animate-fade-in-up anim-delay-4 flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-center">
                <Link href="/chapters" className="focus-ring inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-[#8B5CF6] px-7 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)] transition-all hover:scale-[1.03] hover:shadow-[0_12px_32px_rgba(99,102,241,0.45)]">
                  {t.home.startLearning}
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5-5 5M6 12h12" /></svg>
                </Link>
                <Link href="/quiz" className="focus-ring inline-flex items-center rounded-2xl border-2 border-border bg-surface px-7 py-3.5 text-sm font-semibold text-foreground-secondary backdrop-blur-sm transition-all hover:border-primary/30 hover:text-foreground">
                  {t.home.tryQuiz}
                </Link>
              </div>
            ) : (
              <div className="animate-fade-in-up anim-delay-4 pt-2">
                <button
                  onClick={handleGoogleLogin}
                  className="focus-ring inline-flex items-center gap-2.5 rounded-2xl border border-border bg-surface px-7 py-3.5 text-sm font-semibold text-foreground transition-all hover:bg-muted hover:shadow-sm"
                >
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  Sign in with Google
                </button>
                <p className="mt-3 text-xs text-foreground-muted">
                  {t.home.tagline} — {t.home.taglineSuffix}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Features */}
        <section className="px-4 py-16 sm:px-8" style={{marginTop: 'var(--spacing-section)'}}>
          <div className="mx-auto max-w-5xl">
            <h2 className="text-center text-2xl font-extrabold tracking-tight text-foreground">{t.home.featuresTitle}</h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-3">
              {FEATURES.map((f, i) => (
                <div key={f.titleKey} className="glass group rounded-2xl border border-border p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(15,23,42,0.10)] anim-delay-1">
                  <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${f.gradient} text-2xl shadow-lg`}>
                    {f.icon}
                  </div>
                  <h3 className="mt-4 text-base font-bold text-foreground">{t.home[f.titleKey]}</h3>
                  <p className="mt-2 text-sm text-foreground-secondary">{t.home[f.descKey]}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-6 text-center text-sm text-foreground-muted">
        {t.home.footer}
      </footer>
    </div>
  );
}
