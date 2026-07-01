// ============================================================
// Navisha Learn — Quiz Result Page
// ============================================================

"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { quizApi, ApiError } from "@/lib/api";
import QuizResult from "@/components/quiz/QuizResult";
import RequireAuth from "@/components/shared/RequireAuth";
import { useT } from "@/store/uiStore";
import type { QuizResult as QuizResultType } from "@/types";

export default function QuizResultPage() {
  const params = useParams();
  const raw = params.sessionId;
  const sessionId = Array.isArray(raw) ? raw[0] : raw;
  const t = useT();

  const [result, setResult] = useState<QuizResultType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchResult = useCallback(() => {
    if (!sessionId) return;
    // Abort any previous in-flight request
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setIsLoading(true);
    setError(null);

    quizApi.getResult(sessionId, controller.signal)
      .then((response) => {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setResult(response.data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (mountedRef.current && requestId === requestIdRef.current) {
          // Ignore abort errors from cleanup — only show real failures
          if (err instanceof ApiError && err.status === 408) return;
          setError(err instanceof Error ? err.message : "Failed to load result");
          setIsLoading(false);
        }
      });
  }, [sessionId]);

  // Move useEffect BEFORE conditional returns to comply with Rules of Hooks.
  // Data fetching on mount. This is a legitimate use of setState in useEffect
  // because we're fetching data from an external API.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    fetchResult();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchResult]);

  if (!sessionId) {
    return (
      <RequireAuth>
        <div className="flex items-center justify-center py-20">
          <p className="text-sm text-foreground-muted">{t.errors.somethingWrong}</p>
        </div>
      </RequireAuth>
    );
  }

  return (
    <RequireAuth>
      <div className="mx-auto max-w-3xl">
        {/* Back link */}
        <Link
          href="/quiz/history"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-strong transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t.historyPage.backToQuizHistory}
        </Link>

        {isLoading && !result && (
            <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" aria-hidden="true" />
                <p className="mt-4 text-sm text-foreground-secondary">
                  {t.quizPage.loadingQuiz}
                </p>
              </div>
            </div>
          )}

          {error && !result && (
            <div className="mx-auto max-w-3xl" role="alert">
            <div className="glass rounded-2xl border border-danger/20 p-6 text-center">
              <p className="text-sm text-danger">{error}</p>
              <button
                onClick={fetchResult}
                className="bg-danger text-on-danger rounded-xl px-5 py-2.5 text-sm font-semibold mt-4"
              >
                  {t.errors.retry}
                </button>
              </div>
            </div>
          )}

          {result && <QuizResult result={result} />}
        </div>
    </RequireAuth>
  );
}
