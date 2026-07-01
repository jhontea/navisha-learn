// ============================================================
// Navisha Learn — Language Switcher
// ============================================================

"use client";

import { useUIStore, useT } from "@/store/uiStore";
import type { Language } from "@/lib/i18n";

const LANGS: { value: Language; label: string; flag: string }[] = [
  { value: "id", label: "ID", flag: "🇮🇩" },
  { value: "en", label: "EN", flag: "🇬🇧" },
];

export default function LanguageSwitcher() {
  const language = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const t = useT();

  return (
    <div className="flex items-center gap-0.5 rounded-xl border border-border bg-muted p-0.5">
      {LANGS.map(({ value, label, flag }) => {
        const isActive = language === value;
        return (
          <button
            key={value}
            onClick={() => setLanguage(value)}
            aria-label={`${t.common.switchLanguageTo} ${label}`}
            aria-pressed={isActive}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
              isActive
                ? "bg-surface-solid text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.10)]"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <span aria-hidden="true">{flag}</span>
            {label}
          </button>
        );
      })}
    </div>
  );
}
