// ============================================================
// Navisha Learn — Sidebar
// ============================================================

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import { useUIStore, useT } from "@/store/uiStore";
import { useChapterStore } from "@/store/chapterStore";
import ProgressBar from "@/components/shared/ProgressBar";
import GoogleSignIn from "@/components/shared/GoogleSignIn";
import { useEffect } from "react";

const NAV_ITEMS = [
  { href: "/chapters", key: "learn" as const, icon: "M4 6h16M4 12h16M4 18h16", bookIcon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253", exact: false },
  { href: "/quiz", key: "quiz" as const, icon: "M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27H16l5 5-1.5 1.5-5-5v-1.79l-.27-.27A6.5 6.5 0 1 1 9.5 3Zm0 2A4.5 4.5 0 1 0 14 9.5 4.5 4.5 0 0 0 9.5 5Z", exact: false },
  { href: "/correction", key: "correction" as const, icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", exact: false },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen, sidebarCollapsed, toggleSidebarCollapsed } = useUIStore(useShallow((s) => ({
    sidebarOpen: s.sidebarOpen,
    setSidebarOpen: s.setSidebarOpen,
    sidebarCollapsed: s.sidebarCollapsed,
    toggleSidebarCollapsed: s.toggleSidebarCollapsed,
  })));
  const { chapters, completedChapters } = useChapterStore(useShallow((s) => ({ chapters: s.chapters, completedChapters: s.completedChapters })));
  const t = useT();

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname, setSidebarOpen]);

  const total = chapters.length;
  const done = completedChapters.size;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label={t.common.closeSidebar}
          className="fixed inset-0 z-40 cursor-default bg-overlay lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        aria-label={t.common.navigation}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-surface-solid transition-all duration-300 lg:glass-elev lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${
          sidebarCollapsed ? "lg:w-16" : "w-64"
        }`}
      >
        {/* Brand (mobile) + collapse toggle */}
        <div className="flex h-16 items-center border-b border-border px-3">
          {/* Mobile: brand name; desktop: just the N logo */}
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-[#8B5CF6] text-sm font-extrabold text-white">
            N
          </span>
          {!sidebarCollapsed && (
            <span className="ml-2.5 text-base font-bold text-foreground lg:block">{t.appName}</span>
          )}
          {/* Desktop collapse toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? t.common.expandSidebar : t.common.collapseSidebar}
            className="ml-auto hidden rounded-lg p-1.5 text-foreground-muted transition-colors hover:bg-muted hover:text-foreground lg:flex"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              {sidebarCollapsed
                ? <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                : <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />}
            </svg>
          </button>
          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={t.common.closeSidebar}
            className="ml-auto rounded-lg p-1.5 text-foreground-muted transition-colors hover:bg-muted hover:text-foreground lg:hidden"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden p-2" aria-label={t.common.navigation}>
          {!sidebarCollapsed && (
            <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              {t.sidebar.learn}
            </p>
          )}
          {NAV_ITEMS.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname?.startsWith(item.href + "/");
            const label = item.key === "learn"
              ? t.sidebar.learn
              : item.key === "correction"
                ? t.sidebar.correction
                : t.quiz;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                title={sidebarCollapsed ? label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-all ${
                  sidebarCollapsed ? "justify-center" : ""
                } ${
                  isActive
                    ? "bg-primary-soft text-primary-strong"
                    : "text-foreground-secondary hover:bg-muted hover:text-foreground"
                }`}
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors ${
                    isActive
                      ? "bg-gradient-to-br from-primary to-[#8B5CF6] text-white"
                      : "bg-muted text-foreground-secondary group-hover:text-foreground"
                  }`}
                >
                  <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d={item.key === "learn" ? item.bookIcon : item.icon} />
                  </svg>
                </span>
                {!sidebarCollapsed && label}
              </Link>
            );
          })}
        </nav>

        {/* Auth */}
        {!sidebarCollapsed && (
          <div className="border-t border-border px-3 py-3">
            <GoogleSignIn />
          </div>
        )}

        {/* Progress card — hidden when collapsed */}
        {!sidebarCollapsed && (
          <div className="m-3 rounded-2xl border border-border bg-surface p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              {t.sidebar.learningProgress}
            </p>
            <div className="mt-2 flex items-end gap-1.5">
              <span className="text-2xl font-extrabold text-foreground">{done}</span>
              <span className="mb-0.5 text-sm text-foreground-muted">/ {total}</span>
            </div>
            <p className="mt-0.5 text-xs text-foreground-muted">{t.sidebar.chaptersCompleted}</p>
            <div className="mt-3">
              <ProgressBar value={pct} label={t.sidebar.learningProgress} />
            </div>
          </div>
        )}
        {/* Compact progress when collapsed */}
        {sidebarCollapsed && (
          <div className="mb-3 flex justify-center">
            <span title={`${done}/${total} ${t.sidebar.chaptersCompleted}`} className="text-xs font-bold text-primary">{pct}%</span>
          </div>
        )}
      </aside>
    </>
  );
}
