// ============================================================
// Navisha Learn — Chapters List Page (book-first navigation)
// ============================================================

"use client";

import { useState, useMemo, useEffect } from "react";
import { useChapterStore } from "@/store/chapterStore";
import { useT } from "@/store/uiStore";
import RequireAuth from "@/components/shared/RequireAuth";
import ChapterCard from "@/components/chapters/ChapterCard";

type BookSlug = "alex-xu" | "ddia" | "vitillo";

interface BookMeta {
  slug: BookSlug;
  titleKey: string;
  title: string;
  description: string;
  icon: string;
}

function getBooks(t: ReturnType<typeof useT>): BookMeta[] {
  return [
    {
      slug: "alex-xu",
      title: t.chaptersPage.bookAlexXu,
      titleKey: "alex-xu",
      description: t.chaptersPage.bookAlexXuDesc,
      icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
    },
    {
      slug: "ddia",
      title: t.chaptersPage.bookDdia,
      titleKey: "ddia",
      description: t.chaptersPage.bookDdiaDesc,
      icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4",
    },
    {
      slug: "vitillo",
      title: t.chaptersPage.bookVitillo,
      titleKey: "vitillo",
      description: t.chaptersPage.bookVitilloDesc,
      icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
    },
  ];
}

export default function ChaptersPage() {
  const t = useT();
  const chapters = useChapterStore((s) => s.chapters);
  const completedChapters = useChapterStore((s) => s.completedChapters);
  const readingProgress = useChapterStore((s) => s.readingProgress);
  const fetchChapters = useChapterStore((s) => s.fetchChapters);
  const isLoading = useChapterStore((s) => s.isLoading);

  const [selectedBook, setSelectedBook] = useState<BookSlug | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (chapters.length === 0) fetchChapters();
  }, [chapters.length, fetchChapters]);

  const books = getBooks(t);

  // Stats per book
  const bookStats = useMemo(() => {
    const stats: Record<BookSlug, { total: number; done: number }> = {
      "alex-xu": { total: 0, done: 0 },
      ddia: { total: 0, done: 0 },
      vitillo: { total: 0, done: 0 },
    };
    for (const ch of chapters) {
      const s = stats[ch.book as BookSlug];
      if (s) {
        s.total++;
        if (completedChapters.has(ch.slug)) s.done++;
      }
    }
    return stats;
  }, [chapters, completedChapters]);

  // Chapters for selected book
  const filteredChapters = useMemo(() => {
    if (!selectedBook) return [];
    const q = searchQuery.toLowerCase();
    return chapters.filter(
      (ch) => ch.book === selectedBook && ch.title.toLowerCase().includes(q),
    );
  }, [chapters, selectedBook, searchQuery]);

  const activeBook = books.find((b) => b.slug === selectedBook);

  // --- Book list view ---
  if (!selectedBook) {
    return (
      <RequireAuth>
        <div className="mx-auto max-w-4xl">
          <div className="mb-6">
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{t.chaptersPage.title}</h1>
            <p className="mt-2 text-foreground-secondary">{t.chaptersPage.subtitle}</p>
          </div>

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {books.map((book) => {
                const stats = bookStats[book.slug];
                const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
                return (
                  <button
                    key={book.slug}
                    onClick={() => setSelectedBook(book.slug)}
                    className="glass group block rounded-2xl border border-border p-5 text-left shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(99,102,241,0.10)]"
                  >
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary-strong transition-transform group-hover:scale-110">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d={book.icon} />
                      </svg>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-foreground">{book.title}</h3>
                    <p className="mt-1 text-sm text-foreground-secondary line-clamp-2">{book.description}</p>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground-muted">
                          {stats.done}/{stats.total} {t.chaptersPage.chapterPrefix}
                        </span>
                        <span className="text-xs font-bold text-foreground-secondary">{pct}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-[#8B5CF6] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </RequireAuth>
    );
  }

  // --- Chapter list view ---
  return (
    <RequireAuth>
      <div className="mx-auto max-w-4xl">
        <button
          onClick={() => { setSelectedBook(null); setSearchQuery(""); }}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-strong"
        >
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {t.chaptersPage.backToBooks}
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{activeBook?.title}</h1>
        </div>

        <div className="mb-4">
          <input
            type="text"
            placeholder={t.chaptersPage.searchPlaceholder}
            aria-label={t.chaptersPage.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="focus-ring w-full rounded-xl border border-border bg-surface py-2.5 px-4 text-sm text-foreground placeholder:text-foreground-muted"
          />
        </div>

        {filteredChapters.length === 0 ? (
          <div className="glass rounded-2xl border border-border py-16 text-center">
            <p className="text-foreground-muted">{t.chaptersPage.noChaptersFound}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredChapters.map((chapter) => (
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
    </RequireAuth>
  );
}
