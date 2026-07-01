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
      // Throttle store updates to at most once per 300ms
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
          <MarkdownRenderer source={markdown} />
        </div>
      </div>

      <div className="glass-elev border-t border-border p-4">
        <button
          onClick={handleMarkComplete}
          disabled={isCompleted}
          aria-pressed={isCompleted}
          className={`focus-ring w-full rounded-xl px-4 py-3 text-sm font-bold transition-all ${
            isCompleted
              ? "cursor-default bg-success/10 text-success"
              : "bg-gradient-to-r from-primary to-[#8B5CF6] text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)] hover:shadow-[0_12px_32px_rgba(99,102,241,0.40)] hover:scale-[1.01]"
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
