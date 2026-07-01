// ============================================================
// Navisha Learn — Header
// ============================================================

"use client";

import Link from "next/link";
import { useShallow } from "zustand/react/shallow";
import { useUIStore, useT } from "@/store/uiStore";
import { useChapterStore } from "@/store/chapterStore";
import LanguageSwitcher from "@/components/shared/LanguageSwitcher";
import ThemeToggle from "@/components/shared/ThemeToggle";

export default function Header() {
  const { toggleSidebar } = useUIStore(useShallow((s) => ({ toggleSidebar: s.toggleSidebar })));
  const { chapters, completedChapters } = useChapterStore(useShallow((s) => ({ chapters: s.chapters, completedChapters: s.completedChapters })));
  const t = useT();

  const total = chapters.length;
  const done = completedChapters.size;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <header className="glass-elev sticky top-0 z-40 border-b border-border">
      <div className="flex h-16 items-center justify-between px-4 lg:px-8">
        {/* Left: mobile toggle + brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            aria-label={t.common.toggleSidebar}
            className="focus-ring grid h-9 w-9 place-items-center rounded-xl text-foreground-secondary transition-colors hover:bg-muted lg:hidden"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Link href="/" className="group flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-[#8B5CF6] text-sm font-extrabold text-white shadow-[0_4px_12px_rgba(99,102,241,0.35)] transition-transform group-hover:scale-105">
              N
            </span>
            <span className="hidden text-base font-bold tracking-tight text-foreground sm:block">
              {t.appName}
            </span>
          </Link>
        </div>

        {/* Right: progress + actions */}
        <div className="flex items-center gap-3">
          {total > 0 && (
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                <span className="text-xs font-semibold text-foreground-secondary">
                  {done}/{total}
                </span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-border-strong">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-[#8B5CF6] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          )}
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
