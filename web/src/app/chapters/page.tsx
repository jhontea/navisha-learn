// ============================================================
// Navisha Learn — Chapters List Page
// ============================================================

"use client";

import { useState } from "react";
import ChapterList from "@/components/chapters/ChapterList";
import RequireAuth from "@/components/shared/RequireAuth";
import { useT } from "@/store/uiStore";

type BookSlug = "all" | "alex-xu" | "ddia" | "vitillo";

export default function ChaptersPage() {
  const t = useT();
  const [book, setBook] = useState<BookSlug>("all");

  const BOOK_OPTIONS: { value: BookSlug; label: string }[] = [
    { value: "all",        label: t.chaptersPage.allBooks },
    { value: "alex-xu",    label: t.chaptersPage.bookAlexXu },
    { value: "ddia",       label: t.chaptersPage.bookDdia },
    { value: "vitillo",    label: t.chaptersPage.bookVitillo },
  ];

  return (
    <RequireAuth>
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{t.chaptersPage.title}</h1>
          <p className="mt-2 text-foreground-secondary">{t.chaptersPage.subtitle}</p>
        </div>

        {/* Book filter */}
        <div
          className="mb-6 inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-muted p-1"
          role="group"
          aria-label={t.common.filterChapters}
        >
          {BOOK_OPTIONS.map((opt) => {
            const isActive = book === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setBook(opt.value)}
                aria-pressed={isActive}
                className={`focus-ring rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-surface-solid text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.10)]"
                    : "text-foreground-muted hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <ChapterList selectedBook={book} />
      </div>
    </RequireAuth>
  );
}
