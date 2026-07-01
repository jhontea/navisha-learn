"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useChapterStore } from "@/store/chapterStore";
import { useT } from "@/store/uiStore";
import Button from "@/components/shared/Button";

export default function HomePageChapterGrid() {
  const t = useT();
  const chapters = useChapterStore((s) => s.chapters);
  const completedChapters = useChapterStore((s) => s.completedChapters);
  const fetchChapters = useChapterStore((s) => s.fetchChapters);
  const error = useChapterStore((s) => s.error);

  useEffect(() => {
    if (chapters.length === 0 && !error) fetchChapters();
  }, [chapters.length, fetchChapters, error]);

  const chapterCount = chapters.length > 0 ? chapters.length : 37;

  return (
    <div>
      <h2 className="text-center text-2xl font-extrabold tracking-tight text-foreground">{t.home.allChaptersTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-center text-foreground-secondary">{t.home.allChaptersDesc}</p>
      <div className="mx-auto mt-10 grid max-w-3xl grid-cols-7 gap-2.5 sm:gap-3">
        {Array.from({ length: chapterCount }).map((_, i) => {
          const isCompleted = chapters[i] && completedChapters.has(chapters[i].slug);
          return (
            <Link
              key={i}
              href={chapters[i] ? `/chapters/${chapters[i].slug}` : "/chapters"}
              aria-label={chapters[i]
                ? `${t.chaptersPage.chapterPrefix} ${i + 1}: ${chapters[i].title}`
                : `${t.chaptersPage.chapterPrefix} ${i + 1}`}
              className={`focus-ring grid aspect-square place-items-center rounded-xl border text-xs font-bold transition-all hover:-translate-y-1 anim-delay-${(i % 4) + 1} ${
                isCompleted
                  ? "border-success/30 bg-success/10 text-success hover:border-success/50 hover:bg-success/20"
                  : "border-border bg-surface text-foreground hover:border-primary/30 hover:bg-primary-soft hover:text-primary-strong"
              }`}
            >
              {i + 1}
            </Link>
          );
        })}
      </div>
      <div className="mt-8 text-center">
        <Button href="/chapters" variant="secondary">
          {t.home.allChaptersTitle}
        </Button>
      </div>
    </div>
  );
}
