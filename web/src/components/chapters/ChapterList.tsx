// ============================================================
// Navisha Learn — Chapter List
// ============================================================

"use client";

import { useEffect, useState, useMemo } from "react";
import { useChapterStore } from "@/store/chapterStore";
import { useT } from "@/store/uiStore";
import ChapterCard from "./ChapterCard";

const FILTERS = ["all", "completed", "incomplete"] as const;
type Filter = (typeof FILTERS)[number];
type BookFilter = "all" | "alex-xu" | "ddia" | "vitillo";

interface ChapterListProps {
  selectedBook?: BookFilter;
}

export default function ChapterList({ selectedBook = "all" }: ChapterListProps) {
  const chapters = useChapterStore((s) => s.chapters);
  const completedChapters = useChapterStore((s) => s.completedChapters);
  const readingProgress = useChapterStore((s) => s.readingProgress);
  const fetchChapters = useChapterStore((s) => s.fetchChapters);
  const isLoading = useChapterStore((s) => s.isLoading);
  const storeError = useChapterStore((s) => s.error);
  const t = useT();

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (chapters.length === 0 && !storeError) fetchChapters();
  }, [chapters.length, fetchChapters, storeError]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return chapters.filter((ch) => {
      const matches = ch.title.toLowerCase().includes(q);
      const isDone = completedChapters.has(ch.slug);
      const inBook = selectedBook === "all" || ch.book === selectedBook;

      if (!inBook) return false;
      if (filter === "completed") return matches && isDone;
      if (filter === "incomplete") return matches && !isDone;
      return matches;
    });
  }, [chapters, completedChapters, searchQuery, filter, selectedBook]);

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  if (storeError && chapters.length === 0) {
    return (
      <div className="glass rounded-2xl border border-danger/20 py-16 text-center" role="alert">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-danger/10 text-danger">
          <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01" /><circle cx="12" cy="12" r="10" /></svg>
        </div>
        <p className="text-sm font-medium text-danger">{storeError}</p>
        <button
          onClick={() => fetchChapters()}
          className="focus-ring mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-all hover:bg-primary-strong"
        >
          {t.errors.retry}
        </button>
      </div>
    );
  }

  const filterLabel = (f: Filter) =>
    f === "all" ? t.chaptersPage.filterAll
      : f === "completed" ? t.chaptersPage.filterCompleted
        : t.chaptersPage.filterIncomplete;

  return (
    <div className="space-y-6">
      {/* Search + filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            id="chapter-search"
            placeholder={t.chaptersPage.searchPlaceholder}
            aria-label={t.chaptersPage.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="focus-ring w-full rounded-xl border border-border bg-surface py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-foreground-muted"
          />
        </div>
        <div className="flex gap-1.5 rounded-xl border border-border bg-muted p-1" role="group" aria-label={t.common.filterChapters}>
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`focus-ring rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all ${
                filter === f
                  ? "bg-surface-solid text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.10)]"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              {filterLabel(f)}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="glass rounded-2xl border border-border py-16 text-center">
          <p className="text-foreground-muted">{t.chaptersPage.noChaptersFound}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((chapter) => (
            <ChapterCard
              key={chapter.slug}
              chapter={chapter}
              isCompleted={completedChapters.has(chapter.slug)}
              isLocked={false}
              progress={readingProgress[chapter.slug] ?? 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
