// ============================================================
// Navisha Learn — QuizAnswer
// ============================================================

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useQuizStore } from "@/store/quizStore";
import { useT } from "@/store/uiStore";

interface QuizAnswerProps {
  questionIndex: number;
}

const MIN_ANSWER_LENGTH = 50;
const SYNC_DELAY_MS = 500;

export default function QuizAnswer({ questionIndex }: QuizAnswerProps) {
  const answers = useQuizStore((s) => s.answers);
  const setAnswer = useQuizStore((s) => s.setAnswer);
  const submitAnswer = useQuizStore((s) => s.submitAnswer);
  const goToPrevious = useQuizStore((s) => s.goToPrevious);
  const isSubmitting = useQuizStore((s) => s.isSubmitting);
  const submitError = useQuizStore((s) => s.submitError);
  const questions = useQuizStore((s) => s.questions);
  const currentIndex = useQuizStore((s) => s.currentIndex);
  const t = useT();

  const [localAnswer, setLocalAnswer] = useState(answers[questionIndex] ?? "");
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Only sync when questionIndex changes, not when answers object changes.
  // This prevents overwriting local edits when the store updates.
  useEffect(() => {
    // Sync local answer when question changes.
    // Note: Intentionally omits 'answers' from deps to prevent overwriting
    // local edits when the store updates. This is a controlled sync pattern
    // where we only reset state when navigating between questions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    setLocalAnswer(answers[questionIndex] ?? "");
  }, [questionIndex]);

  useEffect(() => {
    return () => { if (syncTimerRef.current) clearTimeout(syncTimerRef.current); };
  }, []);

  const isLast = currentIndex >= questions.length - 1;
  const isFirst = currentIndex === 0;
  const isValid = localAnswer.trim().length >= MIN_ANSWER_LENGTH;

  const handleSubmit = async () => {
    if (!isValid || isSubmitting) return;
    if (syncTimerRef.current) { clearTimeout(syncTimerRef.current); syncTimerRef.current = null; }
    setAnswer(questionIndex, localAnswer);
    await submitAnswer(localAnswer);
  };

  const handleChange = useCallback((value: string) => {
    setLocalAnswer(value);
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      setAnswer(questionIndex, value);
      syncTimerRef.current = null;
    }, SYNC_DELAY_MS);
  }, [questionIndex, setAnswer]);

  const textareaId = `answer-textarea-${questionIndex}`;
  const charCount = localAnswer.length;
  const charsLeft = MIN_ANSWER_LENGTH - localAnswer.trim().length;

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label htmlFor={textareaId} className="text-sm font-semibold text-foreground">
            {t.quizPage.yourAnswer}
          </label>
          <span className={`text-xs font-bold ${isValid ? "text-success" : "text-foreground-muted"}`}>
            {charCount} {t.quizPage.charCount}
          </span>
        </div>
        <textarea
          id={textareaId}
          value={localAnswer}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={t.quizPage.answerPlaceholder}
          rows={8}
          aria-describedby={`${textareaId}-hint`}
          className="focus-ring w-full resize-y rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted"
        />
        <div id={`${textareaId}-hint`} className="mt-2 flex items-center gap-1.5 text-xs">
          {isValid ? (
            <span className="inline-flex items-center gap-1 font-semibold text-success">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              {t.quizPage.minCharsHint}
            </span>
          ) : (
            <span className="text-foreground-muted">
              {charsLeft > 0 ? `${charsLeft} ${t.quizPage.minCharsHint}` : t.quizPage.minCharsHint}
            </span>
          )}
        </div>
      </div>

      {submitError && (
        <div className="animate-fade-in-up flex items-center gap-2 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm font-medium text-danger" role="alert">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path strokeLinecap="round" d="M12 8v4M12 16h.01" /></svg>
          {submitError}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          onClick={goToPrevious}
          disabled={isFirst}
          className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-border px-5 py-2.5 text-sm font-semibold text-foreground-secondary transition-all hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          {t.quizPage.previous}
        </button>
        <button
          onClick={handleSubmit}
          disabled={!isValid || isSubmitting}
          className="focus-ring inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-[#8B5CF6] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)] transition-all hover:shadow-[0_12px_32px_rgba(99,102,241,0.40)] hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:scale-100"
        >
          {isSubmitting ? (
            <>
              <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" /><path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
              {t.quizPage.submitting}
            </>
          ) : isLast ? (
            <>
              {t.quizPage.submitFinish}
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
            </>
          ) : (
            <>
              {t.quizPage.submitNext}
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
