// ============================================================
// Navisha Learn — Theme Toggle
// Wired to uiStore (persists to navisha_theme, applies .dark class)
// ============================================================

"use client";

import { useUIStore, useT } from "@/store/uiStore";

export default function ThemeToggle() {
  const theme = useUIStore((s) => s.theme);
  const toggle = useUIStore((s) => s.toggleTheme);
  const t = useT();

  return (
    <button
      onClick={toggle}
      aria-label={theme === "light" ? t.common.switchToDarkMode : t.common.switchToLightMode}
      className="focus-ring relative grid h-9 w-9 place-items-center rounded-xl text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
    >
      {theme === "light" ? (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
        </svg>
      ) : (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path strokeLinecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      )}
    </button>
  );
}
