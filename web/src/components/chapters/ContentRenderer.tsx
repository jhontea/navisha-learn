// ============================================================
// Navisha Learn — Content Renderer
// ============================================================

"use client";

import { useEffect, useRef, useCallback } from "react";
import MarkdownRenderer from "@/components/shared/DynamicMarkdown";
import { useChapterStore } from "@/store/chapterStore";
import { useT, useUIStore } from "@/store/uiStore";

interface ContentRendererProps {
  slug: string;
  markdown: string;
  onProgressChange?: (progress: number) => void;
}

export default function ContentRenderer({ slug, markdown, onProgressChange }: ContentRendererProps) {
  const updateReadingProgress = useChapterStore((s) => s.updateReadingProgress);
  const markChapterComplete = useChapterStore((s) => s.markChapterComplete);
  const completedChapters = useChapterStore((s) => s.completedChapters);
  const addToast = useUIStore((s) => s.addToast);
  const t = useT();
  const contentRef = useRef<HTMLDivElement>(null);
  const isCompleted = completedChapters.has(slug);

  const lastUpdateRef = useRef<number>(0);
  const handleScroll = useCallback(() => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollHeight > 0) {
      const pct = Math.round((scrollTop / scrollHeight) * 100);
      onProgressChange?.(pct);
      const now = Date.now();
      if (now - lastUpdateRef.current > 300) {
        lastUpdateRef.current = now;
        updateReadingProgress(slug, pct);
      }
    }
  }, [slug, updateReadingProgress, onProgressChange]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const handleMarkComplete = () => {
    if (isCompleted) return;
    markChapterComplete(
      slug,
      () => addToast({ type: "success", message: t.chaptersPage.markCompleteSuccess }),
      (errMsg) => addToast({ type: "error", message: errMsg ?? t.chaptersPage.markCompleteFailed }),
    );
  };

  return (
    <div className="flex flex-col">
      <div ref={contentRef} className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <MarkdownRenderer source={markdown} slug={slug} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-8 lg:px-8">
        <button
          onClick={handleMarkComplete}
          disabled={isCompleted}
          aria-pressed={isCompleted}
          className={`focus-ring w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
            isCompleted
              ? "cursor-default border border-success/30 bg-success/5 text-success"
              : "border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
          }`}
        >
          {isCompleted ? (
            <span className="inline-flex items-center justify-center gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              {t.chaptersPage.alreadyCompleted}
            </span>
          ) : (
            t.chaptersPage.markComplete
          )}
        </button>
      </div>
    </div>
  );
}
