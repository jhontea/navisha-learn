// ============================================================
// Navisha Learn — Chapter Reader (client wrapper)
// ============================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import ContentRenderer from "@/components/chapters/ContentRenderer";
import TableOfContents from "@/components/chapters/TableOfContents";
import ProgressBar from "@/components/shared/ProgressBar";
import { useUIStore } from "@/store/uiStore";
import type { Heading } from "@/types";

interface ChapterReaderProps {
  slug: string;
  markdown: string;
  headings: Heading[];
  title: string;
  orderNum: number;
  folderName: string;
}

export default function ChapterReader({ slug, markdown, headings, title, orderNum, folderName }: ChapterReaderProps) {
  const t = useUIStore((s) => s.t);
  const [progress, setProgress] = useState(0);

  return (
    <div className="flex flex-1 flex-col">
      {/* Sticky header — sits below navbar (h-16 = 64px) */}
      <div className="glass-elev sticky top-16 z-30 border-b border-border px-4 py-4 lg:px-8">
        <details className="mb-3 lg:hidden">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            {t.chaptersPage.tableOfContents}
          </summary>
          <div className="mt-3">
            <TableOfContents headings={headings} />
          </div>
        </details>

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link href="/chapters" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-strong">
              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              {t.chaptersPage.backToList}
            </Link>
            <h1 className="mt-1.5 truncate text-xl font-extrabold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-foreground-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary-strong">
                {t.chaptersPage.chapterOrderLabel} #{orderNum}
              </span>
              <span className="truncate">{folderName}</span>
            </p>
          </div>
          <div className="w-full max-w-[200px] shrink-0 pt-1 sm:w-40">
            <ProgressBar value={progress} showLabel label={t.chaptersPage.readingProgress} />
          </div>
        </div>
      </div>

      {/* Content area with TOC side by side */}
      <div className="flex flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <ContentRenderer slug={slug} markdown={markdown} onProgressChange={setProgress} />
        </div>

        {/* Desktop TOC — sticky alongside content, offset below both navbars */}
        <aside className="hidden border-l border-border lg:block lg:w-72 lg:shrink-0">
          <div className="sticky top-[11rem] max-h-[calc(100vh-11rem)] overflow-y-auto p-5">
            <TableOfContents headings={headings} />
          </div>
        </aside>
      </div>
    </div>
  );
}
