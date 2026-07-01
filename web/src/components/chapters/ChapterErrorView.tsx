// ============================================================
// Navisha Learn — Chapter Error View
// ============================================================

"use client";

import Link from "next/link";
import { useUIStore } from "@/store/uiStore";

interface ChapterErrorViewProps {
  message: string;
}

export default function ChapterErrorView({ message }: ChapterErrorViewProps) {
  const t = useUIStore((s) => s.t);
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="glass-elev w-full max-w-md rounded-2xl border border-danger/20 p-8 text-center shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-danger/10 text-danger">
          <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01" /><circle cx="12" cy="12" r="10" /></svg>
        </div>
        <h1 className="text-xl font-bold text-foreground">{t.errors.errorLoadingChapter}</h1>
        <p className="mt-2 text-sm text-foreground-secondary">{message}</p>
        <Link href="/chapters" className="focus-ring mt-6 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-all hover:bg-primary-strong">
          {t.chaptersPage.backToChapters}
        </Link>
      </div>
    </div>
  );
}
