// ============================================================
// Navisha Learn — Quiz Session Page
// ============================================================

"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuizStore, restoreQuizState, flushPersist } from "@/store/quizStore";
import { useT, useUIStore } from "@/store/uiStore";
import { quizApi } from "@/lib/api";
import QuizQuestion from "@/components/quiz/QuizQuestion";
import QuizAnswer from "@/components/quiz/QuizAnswer";
import ProgressBar from "@/components/shared/ProgressBar";
import RequireAuth from "@/components/shared/RequireAuth";
import { SkeletonQuiz } from "@/components/shared/Skeleton";

export default function QuizSessionPage() {
  const router = useRouter();

  const phase = useQuizStore((s) => s.phase);
  const questions = useQuizStore((s) => s.questions);
  const currentIndex = useQuizStore((s) => s.currentIndex);
  const storeSessionId = useQuizStore((s) => s.sessionId);
  const resetQuiz = useQuizStore((s) => s.resetQuiz);
  const replaceQuestion = useQuizStore((s) => s.replaceQuestion);
  const t = useT();
  const addToast = useUIStore((s) => s.addToast);

  const [restored, setRestored] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    restoreQuizState();
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    if (phase === "setup" || !storeSessionId) {
      router.replace("/quiz");
    }
  }, [restored, phase, storeSessionId, router]);

  useEffect(() => {
    // "completing" is set by the store after the last answer; redirect to result.
    // "done" is defined in the type but never set by the store — kept for future use.
    if (phase === "completing" && storeSessionId) {
      router.replace(`/quiz/${storeSessionId}/result`);
    }
  }, [phase, router, storeSessionId]);

  const handleRegenerate = useCallback(async () => {
    if (!storeSessionId || isRegenerating) return;
    setIsRegenerating(true);
    try {
      const res = await quizApi.regenerateQuestion(storeSessionId, currentIndex);
      // Only update state if component is still mounted
      if (mountedRef.current) {
        replaceQuestion(currentIndex, res.data.question);
        addToast({ type: "success", message: t.historyPage.regenerated });
      }
    } catch (err) {
      if (mountedRef.current) {
        addToast({
          type: "error",
          message: err instanceof Error ? err.message : t.historyPage.regenerateFailed,
        });
      }
    } finally {
      if (mountedRef.current) {
        setIsRegenerating(false);
      }
    }
  }, [storeSessionId, isRegenerating, currentIndex, replaceQuestion, addToast, t.historyPage.regenerated, t.historyPage.regenerateFailed]);

  // Flush pending persist before leaving — but skip if quiz was reset (phase === "setup")
  useEffect(() => {
    return () => {
      const phase = useQuizStore.getState().phase;
      if (phase !== "setup") flushPersist();
    };
  }, []);

  if (!restored) {
    return (
      <RequireAuth>
        <div className="flex flex-1 items-center justify-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" aria-hidden="true" />
        </div>
      </RequireAuth>
    );
  }

  if (phase === "starting") {
    return (
      <RequireAuth>
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" aria-hidden="true" />
            <p className="mt-4 text-sm text-foreground-muted">
              {t.quizPage.loadingQuiz}
            </p>
          </div>
        </div>
      </RequireAuth>
    );
  }

  if (questions.length === 0) {
    return (
      <RequireAuth>
        <div className="flex flex-1 items-center justify-center">
          <SkeletonQuiz />
        </div>
      </RequireAuth>
    );
  }

  const currentQuestion = questions[currentIndex];
  const progress = questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0;
  const question = currentQuestion ?? questions[0] ?? null;

  return (
    <RequireAuth>
      <div className="mx-auto max-w-3xl space-y-6">
            {/* Progress */}
            <ProgressBar value={progress} showLabel label={t.quizPage.quizProgressLabel} />

            {/* Question + regenerate */}
            {question && (
              <div className="space-y-2">
                <QuizQuestion
                  question={question}
                  index={currentIndex}
                  total={questions.length}
                />
                <div className="flex justify-end">
                  <button
                    onClick={handleRegenerate}
                    disabled={isRegenerating}
                    title={t.historyPage.regenerateQuestion}
                    className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <svg
                      className={`h-3.5 w-3.5 ${isRegenerating ? "animate-spin" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    {isRegenerating ? t.historyPage.regenerating : t.historyPage.regenerateQuestion}
                  </button>
                </div>
              </div>
            )}

            {/* Answer */}
            <QuizAnswer questionIndex={currentIndex} />

            {/* Exit button */}
            <div className="pt-4 text-center">
              <button
                onClick={() => {
                  if (confirm(t.quizPage.exitConfirm)) {
                    resetQuiz();
                    router.push("/quiz");
                  }
                }}
                className="text-sm text-foreground-muted hover:text-foreground transition-colors"
              >
                {t.quizPage.exitQuiz}
              </button>
            </div>
          </div>
    </RequireAuth>
  );
}
