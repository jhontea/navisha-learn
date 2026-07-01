// ============================================================
// Navisha Learn — Heading Slug Utility
// ============================================================

export function toHeadingSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

/**
 * Returns a stateful slug generator. Each call to the returned function
 * deduplicates: second occurrence of the same base gets "-1", etc.
 * Create one counter per render/parse pass — no shared global state.
 */
export function makeSlugCounter() {
  const counts = new Map<string, number>();
  return function toUniqueHeadingSlug(text: string): string {
    const base = toHeadingSlug(text);
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

// Legacy exports kept for server-side parseHeadings in page.tsx
const slugCounts = new Map<string, number>();
export function resetSlugCounts() { slugCounts.clear(); }
export function toUniqueHeadingSlug(text: string): string {
  const base = toHeadingSlug(text);
  const count = slugCounts.get(base) ?? 0;
  slugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}
