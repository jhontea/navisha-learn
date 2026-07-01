// ============================================================
// Navisha Learn — Quiz Setup
// ============================================================

"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuizStore } from "@/store/quizStore";
import { useChapterStore } from "@/store/chapterStore";
import { useT, useUIStore } from "@/store/uiStore";
import type { Difficulty } from "@/types";

type BookSlug = "alex-xu" | "ddia" | "vitillo";

const BOOK_OPTIONS: { value: BookSlug; labelKey: string }[] = [
  { value: "alex-xu", labelKey: "bookAlexXu" },
  { value: "ddia",    labelKey: "bookDdia" },
  { value: "vitillo", labelKey: "bookVitillo" },
];

export default function QuizSetup() {
  const router = useRouter();
  const chapters = useChapterStore((s) => s.chapters);
  const fetchChapters = useChapterStore((s) => s.fetchChapters);
  const startQuiz = useQuizStore((s) => s.startQuiz);
  const phase = useQuizStore((s) => s.phase);
  const error = useQuizStore((s) => s.error);
  const t = useT();
  const language = useUIStore((s) => s.language);

  const difficulties = useMemo(() => [
    { value: "basic" as Difficulty, label: t.quizPage.diffBasic, description: t.quizPage.diffBasicDesc, icon: "🌱" },
    { value: "intermediate" as Difficulty, label: t.quizPage.diffIntermediate, description: t.quizPage.diffIntermediateDesc, icon: "⚡" },
    { value: "advanced" as Difficulty, label: t.quizPage.diffAdvanced, description: t.quizPage.diffAdvancedDesc, icon: "🔥" },
  ], [t]);

  const [selectedBook, setSelectedBook] = useState<BookSlug | "">("");
  const [selectedChapter, setSelectedChapter] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("basic");
  const [questionCount, setQuestionCount] = useState(1);
  const startingRef = useRef(false);

  useEffect(() => {
    if (chapters.length === 0) fetchChapters();
  }, [chapters.length, fetchChapters]);

  const filteredChapters = useMemo(() =>
    selectedBook ? chapters.filter((ch) => ch.book === selectedBook) : [],
    [chapters, selectedBook]
  );

  const handleStart = useCallback(async () => {
    if (!selectedChapter || startingRef.current) return;
    startingRef.current = true;
    try {
      await startQuiz({ chapter_id: selectedChapter, difficulty, count: questionCount, language });
      const state = useQuizStore.getState();
      if (state.sessionId && !state.error) router.push(`/quiz/${state.sessionId}`);
    } finally {
      startingRef.current = false;
    }
  }, [selectedChapter, difficulty, questionCount, language, startQuiz, router]);

  const isStarting = phase === "starting";

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{t.quizPage.title}</h1>
          <p className="mt-2 text-foreground-secondary">{t.quizPage.subtitle}</p>
        </div>
        <Link
          href="/quiz/history"
          className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground-secondary transition-all hover:bg-muted hover:text-foreground hover:border-border-strong"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7L3 8" />
          </svg>
          {t.sidebar.history}
        </Link>
      </div>

      {/* Book Selection */}
      <div>
        <p id="book-label" className="mb-2 block text-sm font-semibold text-foreground">
          {t.chaptersPage.subtitle}
        </p>
        <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby="book-label">
          {BOOK_OPTIONS.map((book) => {
            const isActive = selectedBook === book.value;
            return (
              <button
                key={book.value}
                onClick={() => { setSelectedBook(book.value); setSelectedChapter(""); }}
                aria-pressed={isActive}
                className={`focus-ring rounded-2xl border-2 p-4 text-center transition-all ${
                  isActive
                    ? "border-primary bg-primary-soft shadow-[0_4px_12px_rgba(99,102,241,0.15)]"
                    : "border-border bg-surface hover:border-border-strong hover:bg-muted"
                }`}
              >
                <div className="text-sm font-bold text-foreground">{t.chaptersPage[book.labelKey as keyof typeof t.chaptersPage] as string}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chapter */}
      <div>
        <label htmlFor="chapter-select" className="mb-2 block text-sm font-semibold text-foreground">
          {t.quizPage.chapterLabel}
        </label>
        <div className="relative">
          <select
            id="chapter-select"
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            disabled={!selectedBook}
            className="focus-ring w-full appearance-none rounded-2xl border border-border bg-surface px-4 py-3 pr-10 text-sm font-medium text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            {!selectedBook ? (
              <option value="">{t.quizPage.chapterPlaceholder}</option>
            ) : (
              <>
                <option value="">{t.quizPage.chapterPlaceholder}</option>
                {filteredChapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>{ch.order_num}. {ch.title}</option>
                ))}
              </>
            )}
          </select>
          <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
        </div>
      </div>

      {/* Difficulty */}
      <div>
        <p id="difficulty-label" className="mb-2 block text-sm font-semibold text-foreground">
          {t.quizPage.difficultyLabel}
        </p>
        <div className="grid grid-cols-3 gap-3" role="group" aria-labelledby="difficulty-label">
          {difficulties.map((d) => {
            const isActive = difficulty === d.value;
            return (
              <button
                key={d.value}
                onClick={() => setDifficulty(d.value)}
                aria-pressed={isActive}
                className={`focus-ring rounded-2xl border-2 p-4 text-center transition-all ${
                  isActive
                    ? "border-primary bg-primary-soft shadow-[0_4px_12px_rgba(99,102,241,0.15)]"
                    : "border-border bg-surface hover:border-border-strong hover:bg-muted"
                }`}
              >
                <div className="text-2xl">{d.icon}</div>
                <div className="mt-1.5 text-sm font-bold text-foreground">{d.label}</div>
                <div className={`mt-0.5 text-xs ${isActive ? "text-primary-strong" : "text-foreground-muted"}`}>{d.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Count */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label htmlFor="question-count" className="text-sm font-semibold text-foreground">
            {t.quizPage.questionCountLabel}
          </label>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-soft text-sm font-extrabold text-primary-strong">{questionCount}</span>
        </div>
        <input
          id="question-count"
          type="range" min={1} max={10} value={questionCount}
          onChange={(e) => setQuestionCount(Number(e.target.value))}
          className="w-full accent-primary"
        />
        <div className="mt-1 flex justify-between text-xs font-semibold text-foreground-muted">
          <span>1</span><span>10</span>
        </div>
      </div>

      {error && (
        <div className="animate-fade-in-up flex items-center gap-2 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm font-medium text-danger" role="alert">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path strokeLinecap="round" d="M12 8v4M12 16h.01" /></svg>
          {error}
        </div>
      )}

      <button
        onClick={handleStart}
        disabled={!selectedChapter || isStarting}
        className="focus-ring w-full rounded-2xl bg-gradient-to-r from-primary to-[#8B5CF6] py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)] transition-all hover:scale-[1.01] hover:shadow-[0_12px_32px_rgba(99,102,241,0.40)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:scale-100"
      >
        {isStarting ? t.quizPage.startingButton : t.quizPage.startButton}
      </button>
    </div>
  );
}
