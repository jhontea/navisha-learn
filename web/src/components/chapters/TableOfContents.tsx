// ============================================================
// Navisha Learn — Table of Contents
// ============================================================

"use client";

import { useState, useEffect } from "react";
import type { Heading } from "@/types";
import { useT } from "@/store/uiStore";

interface TableOfContentsProps {
  headings: Heading[];
}

export default function TableOfContents({ headings }: TableOfContentsProps) {
  const [activeSlug, setActiveSlug] = useState<string>("");
  const t = useT();

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSlug(entry.target.id);
        }
      },
      { rootMargin: "-20% 0% -60% 0%" }
    );
    headings.forEach((h) => {
      const el = document.getElementById(h.slug);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav aria-label={t.chaptersPage.tableOfContents}>
      <p className="px-1 pb-3 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
        {t.chaptersPage.tableOfContents}
      </p>
      <ul className="space-y-0.5 border-l border-border">
        {headings.map((heading, i) => {
          const isActive = activeSlug === heading.slug;
          return (
            <li key={`${heading.slug}-${i}`}>
              <a
                href={`#${heading.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  const el = document.getElementById(heading.slug);
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                aria-current={isActive ? "location" : undefined}
                className={`relative block border-l-2 py-1.5 pr-2 text-sm transition-colors ${
                  heading.level === 3 ? "pl-7" : "pl-3"
                } ${
                  isActive
                    ? "-ml-px border-primary font-semibold text-primary"
                    : "border-transparent text-foreground-secondary hover:text-foreground"
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
