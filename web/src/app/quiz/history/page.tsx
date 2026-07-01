// ============================================================
// Navisha Learn — Quiz History Page
// ============================================================

"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { quizApi } from "@/lib/api";
import { useT } from "@/store/uiStore";
import { useUIStore } from "@/store/uiStore";
import RequireAuth from "@/components/shared/RequireAuth";
import type { QuizHistoryItem } from "@/types";

export default function QuizHistoryPage() {
  const t = useT();
  const addToast = useUIStore((s) => s.addToast);
  const router = useRouter();

  const [history, setHistory] = useState<QuizHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await quizApi.getHistory();
      if (mountedRef.current) {
        setHistory((res.data ?? []).filter((h) => h.answered > 0));
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load history");
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  // Data fetching on mount. This is a legitimate use of setState in useEffect
  // because we're fetching data from an external API.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const deleteOne = async (sessionId: string) => {
    if (!confirm(t.historyPage.confirmDeleteOne)) return;
    try {
      await quizApi.deleteSession(sessionId);
      setHistory((prev) => prev.filter((h) => h.session_id !== sessionId));
      addToast({ type: "success", message: (t.historyPage.deleteOne as string) + " ✓" });
    } catch (err) {
      addToast({ type: "error", message: err instanceof Error ? err.message : "Failed to delete" });
    }
  };

  const deleteAll = async () => {
    if (!confirm(t.historyPage.confirmDeleteAll)) return;
    try {
      await quizApi.deleteAllHistory();
      setHistory([]);
      addToast({ type: "success", message: (t.historyPage.deleteAll as string) + " ✓" });
    } catch (err) {
      addToast({ type: "error", message: err instanceof Error ? err.message : "Failed to delete all" });
    }
  };

  const difficultyColor: Record<string, string> = {
    basic: "bg-success/15 text-success",
    intermediate: "bg-warning/15 text-warning",
    advanced: "bg-danger/15 text-danger",
  };

  const scoreColor = (pct: number) =>
    pct >= 70 ? "bg-success/15 text-success ring-success/20"
      : pct >= 40 ? "bg-warning/15 text-warning ring-warning/20"
        : "bg-danger/15 text-danger ring-danger/20";

  const truncate = (str: string, max: number) =>
    str.length > max ? str.slice(0, max) + "…" : str;

  return (
    <RequireAuth>
      <div className="mx-auto max-w-4xl">
        {/* Page header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
              {t.historyPage.title}
            </h1>
            <p className="mt-2 text-foreground-secondary">
              {t.historyPage.subtitle}
            </p>
            <Link
              href="/quiz"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-strong transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              {t.historyPage.backToQuiz}
            </Link>
          </div>
          {history.length > 0 && (
            <button
              onClick={deleteAll}
              className="shrink-0 rounded-xl border border-danger/30 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/10"
            >
              {t.historyPage.deleteAll}
            </button>
          )}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" aria-hidden="true" />
            <span className="sr-only">{t.historyPage.loading}</span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="glass rounded-2xl border border-danger/20 bg-danger/10 p-4 text-danger" role="alert">
            {error}
            <button onClick={fetchHistory} className="ml-3 underline">{t.errors.retry}</button>
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && history.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-foreground-muted">{t.historyPage.empty}</p>
            <Link
              href="/quiz"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-primary to-[#8B5CF6] px-5 py-2.5 font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)]"
            >
              {t.historyPage.startFirst}
            </Link>
          </div>
        )}

        {/* History list */}
        {!isLoading && history.length > 0 && (
          <div className="space-y-4">
            {history.map((item) => {
              const pct = item.total_questions > 0
                ? Math.round((item.correct / item.total_questions) * 100)
                : 0;

              return (
                <div
                  key={item.session_id}
                  onClick={() => router.push(`/quiz/${item.session_id}/result`)}
                  className="glass cursor-pointer rounded-2xl border border-border shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:shadow-md hover:border-border-strong"
                >
                  <div className="flex items-center gap-4 px-5 py-4">
                    {/* Score badge */}
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ring-1 ${scoreColor(pct)}`}>
                      {pct}%
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {truncate(item.chapter_title, 60)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                        <span className={`rounded-full px-2 py-0.5 font-medium ${difficultyColor[item.difficulty] ?? "bg-muted text-foreground-secondary"}`}>
                          {item.difficulty}
                        </span>
                        <span>{item.correct}/{item.total_questions} {t.quizPage.correct}</span>
                        <span>{item.score.toFixed(1)} {t.quizPage.points}</span>
                        <span>{new Date(item.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); router.push(`/quiz/${item.session_id}/result`); }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-muted"
                      >
                        {t.historyPage.viewDetail}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteOne(item.session_id); }}
                        aria-label={t.historyPage.deleteOne}
                        className="touch-target rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </RequireAuth>
  );
}
