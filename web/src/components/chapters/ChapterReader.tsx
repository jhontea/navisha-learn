// ============================================================
// Navisha Learn — Chapter Reader (client wrapper)
// ============================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import ContentRenderer from "@/components/chapters/ContentRenderer";
import TableOfContents from "@/components/chapters/TableOfContents";
import { useUIStore } from "@/store/uiStore";
import type { Heading } from "@/types";

interface ChapterReaderProps {
  slug: string;
  markdown: string;
  headings: Heading[];
  title: string;
}

export default function ChapterReader({ slug, markdown, headings, title }: ChapterReaderProps) {
  const t = useUIStore((s) => s.t);
  const headerHidden = useUIStore((s) => s.headerHidden);
  const [tocOpen, setTocOpen] = useState(false);

  return (
    <div className="flex flex-1 flex-col">
      {/* Sticky chapter header — hides/shows in sync with main Header */}
      <div
        className={`glass-elev sticky z-30 border-b border-border px-4 py-3 transition-all duration-200 ease-out lg:px-8 ${
          headerHidden
            ? "top-0 -translate-y-full"
            : "top-16 translate-y-0"
        }`}
      >
        <Link
          href="/chapters"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-strong"
        >
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          {t.chaptersPage.backToList}
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-foreground lg:truncate">
          {title}
        </h1>
      </div>

      {/* Content area with TOC side by side */}
      <div className="flex flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Collapsible TOC — non-sticky, at top of content */}
          {headings.length > 0 && (
            <div className="border-b border-border px-4 py-3 lg:px-8">
              <button
                type="button"
                onClick={() => setTocOpen((o) => !o)}
                className="flex w-full items-center justify-between text-sm font-semibold text-foreground-muted"
              >
                <span>{t.chaptersPage.tableOfContents}</span>
                <svg
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 ${tocOpen ? "rotate-180" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {tocOpen && (
                <div className="mt-3 max-h-60 overflow-y-auto">
                  <TableOfContents headings={headings} />
                </div>
              )}
            </div>
          )}

          <ContentRenderer slug={slug} markdown={markdown} />
        </div>

        {/* Desktop TOC — narrow sidebar, sticky */}
        {headings.length > 0 && (
          <aside className="hidden border-l border-border lg:block lg:w-56 lg:shrink-0">
            <div className="sticky top-[6rem] max-h-[calc(100vh-6rem)] overflow-y-auto p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-foreground-muted">
                {t.chaptersPage.tableOfContents}
              </p>
              <TableOfContents headings={headings} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
