// ============================================================
// Navisha Learn — Chapter Store (Zustand)
// ============================================================

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChapterMeta } from "@/types";
import { chaptersApi } from "@/lib/api";

interface ChapterState {
  chapters: ChapterMeta[];
  currentChapter: string | null;
  completedChapters: Set<string>;
  readingProgress: Record<string, number>;
  isLoading: boolean;
  error: string | null;
  pendingMarks: Set<string>; // Guards against double mark-complete

  // Actions
  fetchChapters: () => Promise<void>;
  markChapterComplete: (slug: string, onSuccess?: () => void, onError?: (msg: string) => void) => (() => void) | void;
  unmarkChapterComplete: (slug: string) => void;
  updateReadingProgress: (slug: string, progress: number) => void;
  setCurrentChapter: (slug: string | null) => void;
}

export const useChapterStore = create<ChapterState>()(
  persist(
    (set, get) => ({
      chapters: [],
      currentChapter: null,
      completedChapters: new Set<string>(),
      readingProgress: {},
      isLoading: false,
      error: null,
      pendingMarks: new Set<string>(),

      fetchChapters: async () => {
        // In-flight guard: skip if already loading.
        // Allow retry if previously failed (error != null).
        if (get().isLoading) return;
        set({ isLoading: true, error: null });
        try {
          const response = await chaptersApi.list();
          set({ chapters: response.data, isLoading: false });
        } catch (err) {
          set({
            isLoading: false,
            // Use the API error message directly; the UI will display it with a retry button.
            error: err instanceof Error ? err.message : "Failed to load chapters",
          });
        }
      },

      markChapterComplete: (slug: string, onSuccess?: () => void, onError?: (msg: string) => void) => {
        // Guard: skip if already completed or already pending
        if (get().completedChapters.has(slug) || get().pendingMarks.has(slug)) return;
        const pending = new Set(get().pendingMarks);
        pending.add(slug);
        const updated = new Set(get().completedChapters);
        updated.add(slug);
        set({ completedChapters: updated, pendingMarks: pending });
        
        const controller = new AbortController();
        chaptersApi.markComplete(slug, controller.signal)
          .then(() => {
            const newPending = new Set(get().pendingMarks);
            newPending.delete(slug);
            set({ pendingMarks: newPending });
            onSuccess?.();
          })
          .catch((err) => {
            // Skip rollback if aborted (component unmounted)
            if (err.name === "AbortError" || err.status === 408) return;
            
            // Rollback on failure
            const newPending = new Set(get().pendingMarks);
            newPending.delete(slug);
            const reverted = new Set(get().completedChapters);
            reverted.delete(slug);
            set({ completedChapters: reverted, pendingMarks: newPending });
            onError?.(err instanceof Error ? err.message : "Failed to save progress");
          });
        
        // Return cleanup function
        return () => controller.abort();
      },

      unmarkChapterComplete: (slug: string) => {
        const updated = new Set(get().completedChapters);
        updated.delete(slug);
        set({ completedChapters: updated });
      },

      updateReadingProgress: (slug: string, progress: number) => {
        set({
          readingProgress: { ...get().readingProgress, [slug]: progress },
        });
      },

      setCurrentChapter: (slug: string | null) => {
        set({ currentChapter: slug });
      },
    }),
    {
      name: "navisha-chapter-storage",
      partialize: (state) => ({
        completedChapters: Array.from(state.completedChapters),
        readingProgress: state.readingProgress,
      }),
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as object),
        completedChapters: new Set(
          Array.isArray((persisted as Record<string, unknown>).completedChapters)
            ? ((persisted as Record<string, unknown>).completedChapters as string[])
            : []
        ),
      }),
    }
  )
);
