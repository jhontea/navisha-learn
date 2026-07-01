"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { correctionApi } from "@/lib/api";
import CorrectionResultComponent from "@/components/correction/CorrectionResult";
import RequireAuth from "@/components/shared/RequireAuth";
import { useT } from "@/store/uiStore";
import type { CorrectionResult as CorrectionResultType } from "@/types";

export default function CorrectionHistoryDetailPage() {
  const params = useParams();
  const raw = params.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  const router = useRouter();
  const t = useT();

  const [result, setResult] = useState<CorrectionResultType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchDetail = useCallback(() => {
    if (!id) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setIsLoading(true);
    setError(null);

    const numId = Number(id);
    if (isNaN(numId)) {
      setError("Invalid correction ID");
      setIsLoading(false);
      return;
    }

    correctionApi.getHistoryItem(numId)
      .then((response) => {
        if (mountedRef.current && requestId === requestIdRef.current) {
          const item = response.data;
          if (item.details) {
            setResult(item.details);
          } else {
            // Fallback: construct a minimal result from the history item
            setResult({
              original: item.original,
              corrected: item.corrected,
              overall_score: item.overall_score,
              difficulty_level: item.difficulty,
              grammar_analysis: [],
              vocabulary_tips: [],
              summary: "",
              detailed_explanation: "",
              estimated_cefr: "",
            });
          }
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (mountedRef.current && requestId === requestIdRef.current) {
          if (err instanceof Error && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Failed to load correction details");
          setIsLoading(false);
        }
      });
  }, [id]);

  useEffect(() => {
    fetchDetail();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchDetail]);

  const handleTryAnother = useCallback(() => {
    router.push("/correction");
  }, [router]);

  if (!id) {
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
          href="/correction/history"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-strong transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t.historyPage.backToCorrectionHistory as string}
        </Link>

            {isLoading && (
              <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
                <div className="text-center">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" aria-hidden="true" />
                  <p className="mt-4 text-sm text-foreground-secondary">{t.historyPage.loading as string}</p>
                </div>
              </div>
            )}

            {error && (
              <div className="glass rounded-2xl border border-danger/20 bg-danger/10 p-4 text-danger" role="alert">
                {error}
                <button onClick={fetchDetail} className="ml-3 underline">{t.errors.retry as string}</button>
              </div>
            )}

            {result && <CorrectionResultComponent result={result} onTryAnother={handleTryAnother} />}
          </div>
    </RequireAuth>
  );
}
