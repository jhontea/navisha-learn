// ============================================================
// Navisha Learn — English Correction Page
// ============================================================

"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import RequireAuth from "@/components/shared/RequireAuth";
import { Skeleton } from "@/components/shared/Skeleton";
import { correctionApi, ApiError } from "@/lib/api";
import { useT, useUIStore } from "@/store/uiStore";
import type { CorrectionResult, CorrectionHistoryItem } from "@/types";

const CorrectionResultComponent = dynamic(() => import("@/components/correction/CorrectionResult"), {
  loading: () => <Skeleton className="h-96" />,
});

export default function CorrectionPage() {
  const t = useT();
  const addToast = useUIStore((s) => s.addToast);
  const language = useUIStore((s) => s.language);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CorrectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // --- History state ---
  const [history, setHistory] = useState<CorrectionHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await correctionApi.getHistory();
      if (mountedRef.current) {
        setHistory(res.data ?? []);
      }
    } catch {
      if (mountedRef.current) {
        setHistoryError("Failed to load history");
      }
    } finally {
      if (mountedRef.current) {
        setHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const deleteOne = useCallback(
    async (id: number) => {
      try {
        await correctionApi.deleteSession(id);
        setHistory((prev) => prev.filter((h) => h.id !== id));
        addToast({ type: "success", message: "Deleted ✓" });
      } catch (err) {
        addToast({
          type: "error",
          message: err instanceof Error ? err.message : "Failed to delete",
        });
      }
    },
    [addToast],
  );

  const deleteAll = useCallback(async () => {
    try {
      await correctionApi.deleteAllHistory();
      setHistory([]);
      addToast({ type: "success", message: "All history deleted ✓" });
    } catch (err) {
      addToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to delete all",
      });
    }
  }, [addToast]);

  const charCount = text.length;
  const isValid = charCount >= 5 && charCount <= 2000;

  const startingRef = useRef(false);

  const handleCheck = useCallback(async () => {
    if (!isValid || loading || startingRef.current) return;
    startingRef.current = true;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await correctionApi.correct(text, language);
      setResult(response.data);
      fetchHistory();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : t.correctionPage.failedCorrection;
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setLoading(false);
      startingRef.current = false;
    }
  }, [isValid, loading, text, language, t, addToast, fetchHistory]);

  const handleTryAnother = useCallback(() => {
    setResult(null);
    setText("");
    setError(null);
  }, []);

  return (
    <RequireAuth>
      <div className="mx-auto max-w-3xl">
        {/* Page Title */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
              {t.correctionPage.title}
            </h1>
            <p className="mt-2 text-sm text-foreground-secondary">
              {t.correctionPage.subtitle}
            </p>
          </div>
          <Link
            href="/correction/history"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground-secondary transition-all hover:bg-muted hover:text-foreground hover:border-border-strong"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t.historyPage?.correctionHistory ?? "Riwayat"}
          </Link>
        </div>

            {!result && (
              <>
                {/* Input Area */}
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="correction-input"
                      className="mb-2 block text-sm font-semibold text-foreground"
                    >
                      {t.correctionPage.inputLabel}
                    </label>
                    <textarea
                      id="correction-input"
                      rows={6}
                      maxLength={2000}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={t.correctionPage.inputPlaceholder}
                      className="focus-ring w-full resize-none rounded-xl border border-border bg-surface-elev px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted transition-colors focus:border-primary/60 focus:ring-2 focus:ring-primary/20 dark:focus:border-primary/50 dark:focus:ring-primary/30"
                    />
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-medium ${
                            charCount > 2000
                              ? "text-danger"
                              : charCount < 5
                                ? "text-foreground-muted"
                                : "text-foreground-muted"
                          }`}
                        >
                          {charCount} / 2000 {t.correctionPage.charCount}
                        </span>
                        {charCount < 5 && charCount > 0 && (
                          <span className="text-xs text-foreground-muted">
                            ({t.correctionPage.minLength})
                          </span>
                        )}
                      </div>
                      {charCount > 2000 && (
                        <span className="text-xs text-danger">
                          {t.correctionPage.maxLength}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Check Button */}
                  <button
                    type="button"
                    onClick={handleCheck}
                    disabled={!isValid || loading}
                    className="focus-ring inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-[var(--accent-2)] px-7 py-3.5 text-sm font-bold text-on-primary shadow-[var(--shadow-primary)] transition-all hover:scale-[1.03] hover:shadow-[0_12px_32px_rgba(99,102,241,0.45)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
                  >
                    {loading ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        {t.correctionPage.checking}
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {t.correctionPage.checkButton}
                      </>
                    )}
                  </button>
                </div>

                {/* Loading Skeleton */}
                {loading && (
                  <div className="mt-8 space-y-6">
                    <div className="rounded-2xl border border-border bg-surface-elev p-6">
                      <div className="flex items-center gap-6">
                        <Skeleton className="h-32 w-32 rounded-full" />
                        <div className="flex-1 space-y-3">
                          <Skeleton className="h-6 w-32" />
                          <Skeleton className="h-4 w-48" />
                          <Skeleton className="h-4 w-full" />
                        </div>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface-elev p-6">
                      <Skeleton className="h-6 w-48 mb-4" />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Skeleton className="h-24 rounded-xl" />
                        <Skeleton className="h-24 rounded-xl" />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface-elev p-6">
                      <Skeleton className="h-6 w-48 mb-4" />
                      <Skeleton className="h-16 w-full mb-3" />
                      <Skeleton className="h-16 w-full mb-3" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  </div>
                )}

                {/* Error State */}
                {error && !loading && (
                  <div className="mt-8 rounded-2xl border border-danger/20 bg-danger/8 p-6 text-center ring-1 ring-danger/15 dark:border-danger/30 dark:bg-danger/12 dark:ring-danger/25">
                    <svg className="mx-auto h-10 w-10 text-danger" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                    </svg>
                    <p className="mt-3 text-sm font-medium text-danger">{error}</p>
                    <button
                      type="button"
                      onClick={handleCheck}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-on-danger transition-colors hover:bg-danger/90"
                    >
                      {t.errors.retry}
                    </button>
                  </div>
                )}

                {/* History */}
                {!loading && history.length > 0 && (
                  <div className="mt-10">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-lg font-bold text-foreground">
                        {t.historyPage.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t.historyPage.confirmDeleteAll)) deleteAll();
                        }}
                        className="text-sm font-medium text-danger hover:text-danger/80 transition-colors"
                      >
                        {t.historyPage.deleteAll}
                      </button>
                    </div>
                    <div className="space-y-3">
                      {history.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-border bg-surface-elev p-4 transition-all hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-foreground-muted line-clamp-1">
                                {item.original}
                              </p>
                              <p className="mt-1 text-sm font-medium text-foreground line-clamp-1">
                                → {item.corrected}
                              </p>
                              <div className="mt-2 flex items-center gap-3">
                                <span
                                  className={`text-xs font-bold ${
                                    item.overall_score >= 70
                                      ? "text-success"
                                      : item.overall_score >= 40
                                        ? "text-warning"
                                        : "text-danger"
                                  }`}
                                >
                                  {item.overall_score}/100
                                </span>
                                <span className="text-xs text-foreground-muted">
                                  {item.difficulty}
                                </span>
                                <span className="text-xs text-foreground-muted">
                                  {new Date(item.created_at).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteOne(item.id)}
                              className="shrink-0 text-foreground-muted hover:text-danger transition-colors p-1"
                              aria-label="Delete"
                            >
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Result Display */}
            {result && (
              <CorrectionResultComponent result={result} onTryAnother={handleTryAnother} />
            )}
          </div>
    </RequireAuth>
  );
}
