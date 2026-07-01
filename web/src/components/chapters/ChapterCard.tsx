// ============================================================
// Navisha Learn — Chapter Card
// ============================================================

"use client";

import { memo } from "react";
import Link from "next/link";
import type { ChapterMeta } from "@/types";
import { useT } from "@/store/uiStore";

export interface ChapterCardProps {
  chapter: ChapterMeta;
  isCompleted: boolean;
  isLocked: boolean;
  progress: number;
  className?: string;
}

function ChapterCardInner({
  chapter,
  isCompleted,
  isLocked,
  progress,
  className = "",
}: ChapterCardProps) {
  if (isLocked) {
    return (
      <div
        aria-disabled="true"
        role="link"
        className={`glass group block cursor-not-allowed rounded-2xl border border-border p-5 opacity-60 ${className}`}
      >
        <ChapterCardContent chapter={chapter} isCompleted={isCompleted} isLocked={isLocked} progress={progress} />
      </div>
    );
  }

  return (
    <Link
      href={`/chapters/${chapter.slug}`}
      className={`glass group block rounded-2xl border border-border p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_12px_32px_rgba(99,102,241,0.10)] ${className}`}
    >
      <ChapterCardContent chapter={chapter} isCompleted={isCompleted} isLocked={isLocked} progress={progress} />
    </Link>
  );
}

const ChapterCard = memo(ChapterCardInner);
ChapterCard.displayName = "ChapterCard";
export default ChapterCard;

function ChapterCardContent({ chapter, isCompleted, isLocked, progress }: Omit<ChapterCardProps, "className">) {
  const t = useT();
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2.5">
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold transition-transform group-hover:scale-110 ${
                isCompleted
                  ? "bg-gradient-to-br from-success to-[#059669] text-white"
                  : "bg-primary-soft text-primary-strong"
              }`}
            >
              {chapter.order_num}
            </span>
            {isCompleted && (
              <span className="flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                {t.chaptersPage.completed}
              </span>
            )}
            {isLocked && (
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground-muted">
                {t.chaptersPage.locked}
              </span>
            )}
          </div>
          <h3 className="mt-3 text-base font-bold text-foreground">
            {chapter.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-foreground-secondary">
            {t.chaptersPage.chapterPrefix} {chapter.order_num} • {chapter.folder_name}
          </p>
        </div>
      </div>

      {!isLocked && progress > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground-muted">
              {isCompleted ? t.chaptersPage.completed : t.chaptersPage.chapterPrefix}
            </span>
            <span className="text-xs font-bold text-foreground-secondary">
              {isCompleted ? 100 : progress}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isCompleted
                  ? "bg-gradient-to-r from-success to-[#059669]"
                  : "bg-gradient-to-r from-primary to-[#8B5CF6]"
              }`}
              style={{ width: `${isCompleted ? 100 : progress}%` }}
            />
          </div>
        </div>
      )}
    </>
  );
}
