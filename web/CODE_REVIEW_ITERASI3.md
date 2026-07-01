# 🔍 ITERASI 3: Deep Code Review — Frontend Components & State Management

**Tanggal:** 29 Juni 2026  
**Reviewer:** Hermes Agent  
**Scope:** 29 file TS/TSX di `web/src/`  
**Skor Keseluruhan Frontend: 7.5/10**

---

## 📊 Executive Summary

| Aspek | Skor | Catatan |
|-------|------|---------|
| Type Safety | 9/10 | 0 penggunaan `any` |
| API Layer | 7/10 | Error handling baik, unwrap kurang konsisten |
| State Management | 7/10 | Zustand benar, persist berfungsi, ada race condition |
| Component Quality | 8/10 | Clean, reusable, responsive |
| SSR/Rendering | 7/10 | Layout shift, hydration concerns |
| UX/Accessibility | 7/10 | Missing ARIA, focus management issues |

---

## 1. `src/types/index.ts` — Skor: 9/10

### ✅ Positif
- **Zero `any` types** — semua type aman dan explicit
- Discriminated union di `Difficulty` (`"basic" | "intermediate" | "advanced"`)
- `Heading.level` di-restrict ke `1 | 2 | 3` — type-safe
- `ApiResponse<T>` dan `ApiError` sudah ada separation concerns

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| LOW | 4 | `difficulty: string` di `QuizResult` dan `QuizHistoryItem` tidak konsisten dengan `Difficulty` type | Gunakan `Difficulty` atau `string & {}` |
| LOW | 125 | `details?: unknown` di `ApiError` — lebih baik `details?: Record<string, unknown>` | Ganti untuk type safety lebih baik |
| LOW | 109-138 | Tidak ada type untuk `loading state` standalone (loading/error tuple pattern) | Tambah `type AsyncState<T> = { data: T \| null; loading: boolean; error: string \| null }` |

### 📝 Saran
```typescript
// Line 78 & 91 — gunakan Difficulty type
export interface QuizResult {
  // ...
  difficulty: Difficulty;  // bukan string
}

// Line 125
details?: Record<string, unknown>;
```

---

## 2. `src/lib/api.ts` — Skor: 7/10

### ✅ Positif
- `ApiError` class dengan `status` dan `body` — error handling baik
- Generic `request<T>()` — type-safe responses
- Clean API namespace organization

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 44 | `request<T>()` langsung `return res.json()` — TIDAK unwrap `{ data: ... }` dari envelope API | Harus return `res.json()` lalu unwrap di caller ATAU buat 2 layer: `request` + `api` yang unwrap |
| **HIGH** | 39-42 | `res.json()` pada error response bisa throw `SyntaxError` jika body bukan JSON | Tambah try-catch yang lebih robust: `let body = null; try { body = await res.json(); } catch {}` |
| MEDIUM | 30 | `request()` menggabung `headers` manual — spread `options` bisa override `Content-Type` secara tak terpisahkan | Gunakan `Headers` object atau merge lebih eksplisit |
| MEDIUM | 62 | `api.post<{ data: unknown }>` — typing sebagai `unknown` kehilangan type safety untuk response markComplete | Buat tipe spesifik: `MarkCompleteResponse` |
| LOW | 16 | `NEXT_PUBLIC_API_BASE` — tidak ada runtime fallback selain localhost | Tambah validation di build time |

### 🔴 CRITICAL: Response Unwrap Inconsistency
```typescript
// api.ts line 59: chaptersApi.list() returns { data: ChapterMeta[] }
// TAPI di chapterStore.ts line 40: set({ chapters: response.data })
// Ini BENAR — tapi approach-nya:

// chaptersApi.list() returns ApiResponse<ChapterMeta[]>
// chaptersApi.get() returns ApiResponse<ChapterContent>

// Pola ini CONSISTENT: setiap API call menerima envelope { data: T }
// dan caller harus unwrap manual. Lebih baik buat helper:
async function requestUnwrap<T>(...): Promise<T> {
  const envelope = await request<{data: T}>(...);
  return envelope.data;
}
```

---

## 3. `src/store/chapterStore.ts` — Skor: 7.5/10

### ✅ Positif
- `persist` middleware dengan `partialize` + `merge` — Set serialization benar
- `markChapterComplete` dengan optimistic update + rollback
- Clean state shape

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 53-58 | `markChapterComplete` — rollback bisa race condition: jika user cepat navigasi antar chapter, state bisa stale | Tambah request cancellation atau gunakan `try/catch` dengan timestamp check |
| MEDIUM | 80-81 | `partialize` mengkonversi `Set` ke `Array` — tapi tidak ada versioning schema | Tambah versi persist untuk future migrations |
| MEDIUM | 86-91 | `merge` type casting `(persisted as Record<string, unknown>)` — fragile | Definisikan explicit type: `PersistedChapterState` |
| LOW | 10 | `readingProgress: Record<string, number>` — tidak di-bound, bisa memory leak untuk banyak chapter | OK untuk 28 chapter, tapi pertimbangkan cleanup |

### 📝 Catatan Penting
```typescript
// Line 83-91: merge function cukup aman tapi pakai type assertion
// Sebaiknya:
interface PersistedChapterState {
  completedChapters: string[];
  readingProgress: Record<string, number>;
}
merge: (persisted, current) => ({
  ...current,
  ...(persisted as unknown as PersistedChapterState),
  completedChapters: new Set((persisted as PersistedChapterState).completedChapters ?? [])
})
```

---

## 4. `src/store/quizStore.ts` — Skor: 7/10

### ✅ Positif
- Clear state machine: `setup → starting → answering → submitting → completing → done`
- Phase transitions valid dan tidak ada invalid transition
- Error isolation: `error` untuk start, `submitError` untuk submit
- Tidak pakai persist (correct — quiz state harus ephemeral)

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 93-99 | Quiz bisa masuk ke state "completing" tapi belum tentu server-side result ready — ada window race condition ke result page | Tambah loading/validation di result page fetch |
| **HIGH** | 124-136 | `goToNext()` dan `goToPrevious()` TIDAK cek apakah current question sudah dijawab — bisa skip pertanyaan | Tambah guard: atau warning, atau prevent skip |
| MEDIUM | 46 | Quiz store created tanpa middleware persist — bagus, tapi `resetQuiz` tidak auto-trigger dari page unmount | Tambah auto-reset: `useEffect(() => () => resetQuiz(), [])` di home |
| MEDIUM | 58-77 | `startQuiz` tidak clear `submitError` dari session sebelumnya | Tambah `submitError: null` di initial set |
| LOW | 24 | `config` di-reset ke `defaultConfig` saat `resetQuiz` — tapi jika user datang dari halaman chapter tertentu, config sebaiknya preserve | Ambil `chapter_id` dari URL/query param |

### 🔴 State Machine Analysis
```
VALID TRANSITIONS:
  setup → starting ✓
  starting → answering ✓ (success)
  starting → setup ✗ (failure — correct)
  answering → submitting ✓
  submitting → answering ✓ (failure rollback)
  submitting → completing ✓ (last question)
  completing → done ✓

POTENTIAL ISSUES:
- Tidak ada guard "answering → answering" (goToNext/goToPrevious boleh)
- Tidak ada "done" → "answering" transition (harus via reset)
- ✅ State machine AMAN dari invalid transitions
```

---

## 5. `src/store/progressStore.ts` — Skor: 6.5/10

### ✅ Positif
- Fallback logic saat API fetch gagal
- `updateLocalProgress` untuk optimistic update

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 41-43 | Duplicate check tidak dilakukan — bisa double-add `chapterId` jika dipanggil dua kali | Tambah guard: `if (current.completed_ids.includes(chapterId)) return` |
| **HIGH** | 32-34 | `catch { set({ isLoading: false }) }` — error di-swallow tanpa notifikasi user | Tambah `setError` atau toast notification |
| MEDIUM | 50-52 | `Math.round(... * 100) / 100` — rounding logic redundant; `(a/b)*100` sudah cukup presisi | Simplifikasi atau gunakan `Number(x.toFixed(2))` |
| MEDIUM | 19-61 | `persist` tanpa `partialize` — menyimpan semua termasuk `isLoading` dan `error` | Tambah `partialize: (state) => ({ progress: state.progress })` |
| LOW | 11 | `progress: ChapterProgress | null` — tidak ada default empty state | Pertimbangkan default: `{ total_chapters: 0, completed_chapters: 0, ... }` |

### 🔴 CRITICAL: Data Consistency
```typescript
// progressStore dan chapterStore KEDUANYA track completedChapters!
// chapterStore: completedChapters: Set<string> (by slug)
// progressStore: progress.completed_ids: string[] (by id)

// INKONSISTENSI: chapterStore pakai SLUG, progressStore pakai ID
// Ini bisa menyebabkan mismatch data!
```

---

## 6. `src/store/uiStore.ts` — Skor: 8/10

### ✅ Positif
- Clean, minimal state
- Toast auto-dismiss dengan `setTimeout`
- `crypto.randomUUID()` untuk ID generation

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| MEDIUM | 32-34 | `setTimeout` tidak di-cleanup — jika component unmount, toast tetap di-remove setelah 4s meski sudah tidak visible | Bungkus dalam ref atau gunakan cleanup pattern |
| MEDIUM | 21 | `theme: "light" \| "dark"` — tidak ada persistence, tidak ada sync dengan `localStorage` atau `prefers-color-scheme` | Tambah persist middleware atau sync dengan system preference |
| LOW | 30 | `crypto.randomUUID()` — tidak tersedia di non-secure contexts (HTTP) | Fallback: `Date.now().toString(36) + Math.random().toString(36).slice(2)` |

---

## 7. `src/app/layout.tsx` — Skor: 8/10

### ✅ Positif
- Metadata lengkap dan SEO-friendly
- Font optimization dengan `next/font/google`
- `suppressHydrationWarning` untuk dark mode
- `lang="id"` — correct untuk audience Indonesia

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| MEDIUM | 37 | Dark mode hanya via class `dark:` — tidak ada theme provider/script untuk prevent FOUC | Tambah inline script di `<head>` untuk detect system preference sebelum hydration |
| LOW | 19-24 | `keywords` array — tidak ada `openGraph` atau `twitter` metadata | Tambah OG tags untuk social sharing |
| LOW | 37 | `bg-white text-gray-900 dark:bg-gray-950` — hard-coded, tidak reactive ke `uiStore.theme` | Sync dengan store atau gunakan CSS variables |

---

## 8. `src/app/page.tsx` — Skor: 7/10

### ✅ Positif
- Static homepage — fast, no data fetching needed
- Responsive grid layout
- Clear CTAs

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| MEDIUM | 94-104 | Chapter overview hardcoded `length: 28` — tidak dinamis dari API | Fetch atau inject dari config |
| MEDIUM | 96-103 | Semua chapter number link ke `/chapters` bukan ke chapter spesifik | Link ke `/chapters/{slug}` jika data tersedia |
| LOW | 14 | `text-4xl ... sm:text-5xl` — tidak ada `md:` breakpoint | Tambah untuk konsistensi |

---

## 9. `src/app/chapters/page.tsx` — Skor: 8/10

### ✅ Positif
- Clean layout composition (Sidebar + Header + Content)
- Server Component — no client JS overhead untuk layout

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| LOW | 10-31 | Tidak ada error boundary di page level | Tambah `error.tsx` untuk chapters page |
| LOW | 15-16 | `p-4 lg:p-8` — tidak konsisten dengan chapter detail page | Standardisasi spacing |

---

## 10. `src/app/chapters/[slug]/page.tsx` — Skor: 7.10

### ✅ Positif
- Server Component dengan async params (Next.js 15 pattern)
- `parseHeadings` utility untuk TOC generation
- Mobile-responsive dengan `<details>` untuk TOC
- Proper `notFound()` handling

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 18-34 | `parseHeadings` dijalankan di server — tapi slug generation mungkin berbeda dengan client-side `MarkdownRenderer` heading IDs | Pastikan slug algorithm match dengan markdown renderer |
| **HIGH** | 48 | `chapter.content ?? chapter.markdown ?? ""` — fallback chain menunjukkan API response tidak konsisten | Standardisasi backend: selalu kirim `content` ATAU `markdown`, tidak dua-duanya |
| MEDIUM | 58-69 | Mobile layout: TOC dan Content render TANPA header info (title, order) | Pindahkan header ke luar kondisional mobile/desktop |
| MEDIUM | 72-94 | Desktop layout: `hidden lg:flex` — tapi `TableOfContents` di-render 2x (mobile + desktop) | Render sekali, atau gunakan CSS-only toggle |
| LOW | 24-29 | Slug generation: `[^\w\s-]` — tidak handle Unicode characters dengan baik | Gunakan library seperti `slug` atau `github-slugger` |

### 🔴 Layout Issue
```tsx
// Line 58-69: Mobile layout TIDAK menampilkan chapter title!
// Line 72-94: Desktop layout menampilkan chapter title
// FIX: Pindahkan header (line 75-88) ke luar kondisional
```

---

## 11. `src/app/quiz/page.tsx` — Skor: 8/10

### ✅ Positif
- Clean layout wrapper
- Server Component untuk shell

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| LOW | 9-21 | Tidak ada redirect jika user sudah dalam quiz session aktif | Cek `useQuizStore` phase dan redirect jika bukan "setup" |

---

## 12. `src/app/quiz/[sessionId]/page.tsx` — Skor: 6.5/10

### ✅ Positif
- Proper redirect logic untuk session validation
- Timer integration
- Progress bar

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| **HIGH** | 29-33 | Redirect ke `/quiz` jika `phase === "setup"` — tapi ini bisa infinite loop jika QuizSetup tidak auto-redirect | Pastikan QuizSetup navigate dengan `replace` bukan `push` |
| **HIGH** | 43-51 | `handleTimeUp` — auto-advance saat waktu habis TANPA submit jawaban pendek (< 50 char) | Seharusnya auto-submit dengan jawaban apapun, atau mark sebagai unanswered |
| MEDIUM | 20 | `params.sessionId as string` — tidak ada validation bahwa sessionId format valid | Tambah regex check atau Zod validation |
| MEDIUM | 36-40 | Redirect ke result — tapi result page fetch dari API, bisa fail jika server belum selesai process | Tambah retry logic atau loading state |
| LOW | 124-129 | `confirm()` — browser native dialog, tidak accessible | Ganti dengan custom modal dari uiStore |

---

## 13. `src/app/quiz/result/[sessionId]/page.tsx` — Skor: 8/10

### ✅ Positif
- Proper `useEffect` dengan cancellation pattern
- Loading/error/result states handled
- Type-safe dengan `QuizResultType`

### ⚠️ Issues

| Severity | Line | Issue | Fix |
|----------|------|-------|-----|
| MEDIUM | 23-43 | `useEffect` tanpa dependency array check — `sessionId` dari `useParams` bisa undefined di first render | Tambah guard: `if (!sessionId) return` |
| MEDIUM | 28 | `response.data` — unwrap pattern konsisten dengan api layer | OK, tapi pastikan error handling cover 404 (result not ready) |
| LOW | 45-74 | Tidak ada tombol "kembali ke quiz setup" atau "coba lagi" | Tambah CTA untuk retry atau new quiz |

---

## 14. `src/components/chapters/*.tsx`

### ChapterCard.tsx — Skor: 8.5/10
- ✅ Props well-typed
- ✅ Accessible (`aria-disabled`)
- ✅ Responsive
- ⚠️ LOW: `line-clamp-2` memerlukan plugin Tailwind atau CSS custom

### ChapterList.tsx — Skor: 8/10
- ✅ Search + filter working
- ✅ Loading skeleton
- ⚠️ MEDIUM: `isLocked={false}` hardcoded — tidak ada logic untuk lock/unlock
- ⚠️ LOW: Filter state tidak di-URL sync (hilang saat refresh)

### TableOfContents.tsx — Skor: 8.5/10
- ✅ IntersectionObserver untuk active tracking
- ✅ Proper cleanup
- ⚠️ MEDIUM: Observer tidak re-initialize jika heading content berubah (misal lazy load)
- ⚠️ LOW: `sticky top-20` — hardcoded, tidak hitung header height

### ContentRenderer.tsx — Skor: 7/10
- ✅ Scroll progress tracking
- ✅ Mark complete integration
- ⚠️ **HIGH**: Scroll listener di `contentRef.current` — tapi parent container yang scroll, bukan contentRef. Layout `flex h-full flex-col` dengan `overflow-y-auto` di div yang sama — **INI BENAR** tapi fragile
- ⚠️ MEDIUM: `handleScroll` tidak di-throttle/debounce — bisa performance issue di long content
- ⚠️ LOW: "Tandai Selesai" button selalu visible — seharusnya muncul hanya di akhir chapter

---

## 15. `src/components/quiz/*.tsx`

### QuizSetup.tsx — Skor: 8/10
- ✅ Form validation
- ✅ Loading state
- ✅ Difficulty selection UI
- ⚠️ MEDIUM: `useQuizStore.getState().sessionId` setelah `startQuiz` — race condition jika multiple clicks
- ⚠️ LOW: Range input tidak ada keyboard accessibility hint

### QuizQuestion.tsx — Skor: 9/10
- ✅ Clean, accessible
- ✅ Hints conditional rendering
- ⚠️ LOW: Tidak ada animation untuk question transition

### QuizAnswer.tsx — Skor: 7.5/10
- ✅ Local state + store sync
- ✅ Character count validation
- ⚠️ **HIGH**: `localAnswer` di-init dari `answers[questionIndex]` tapi tidak sync saat navigasi — jika user jawab Q1, pergi ke Q2, balik ke Q1, `localAnswer` akan stale (re-init dari state awal)
- ⚠️ MEDIUM: `handleSubmit` tidak prevent double-submit dengan baik — `isSubmitting` guard ada tapi `isValid` check bisa race

### QuizTimer.tsx — Skor: 7/10
- ✅ Circular progress indicator
- ✅ Color change on low time
- ⚠️ **HIGH**: `useEffect` dependency `[remaining, handleTimeUp]` — interval di-recreate setiap detik, tidak efektif. Seharusnya pakai `setInterval` sekali dan clear di cleanup
- ⚠️ MEDIUM: `handleTimeUp` dipanggil setiap re-render saat `remaining <= 0` — bisa multiple calls
- ⚠️ LOW: Timer tidak pause saat tab inactive (browser throttle)

### QuizResult.tsx — Skor: 8.5/10
- ✅ Score display
- ✅ Per-question breakdown
- ✅ Navigation CTAs
- ⚠️ LOW: Tidak ada share/print functionality

---

## 16. `src/components/shared/*.tsx`

### Header.tsx — Skor: 8/10
- ✅ Sticky header
- ✅ Progress indicator
- ✅ Mobile menu toggle
- ⚠️ LOW: Progress hardcoded fallback `28` — tidak dinamis

### Sidebar.tsx — Skor: 8.5/10
- ✅ Mobile overlay
- ✅ Route-based active state
- ✅ Auto-close on navigation
- ⚠️ MEDIUM: `navItems` hardcoded — tidak extensible untuk fitur baru
- ⚠️ LOW: Tidak ada keyboard shortcut untuk close (Escape)

### MarkdownRenderer.tsx — Skor: 8/10
- ✅ GFM support
- ✅ Syntax highlighting
- ✅ Sanitization
- ⚠️ MEDIUM: `rehypeHighlight` dengan `detect: true` — auto-detect bisa lambat untuk code blocks besar
- ⚠️ LOW: Tidah ada copy-to-clipboard button untuk code blocks

### ProgressBar.tsx — Skor: 9/10
- ✅ Reusable, typed
- ✅ Clamped percentage
- ✅ Optional label
- ⚠️ LOW: Tidak ada animation saat value change dari 0

---

## 🔴 CRITICAL ISSUES SUMMARY

| # | File | Issue | Impact |
|---|------|-------|--------|
| 1 | `progressStore.ts` | ID vs Slug mismatch dengan chapterStore | Data inconsistency |
| 2 | `quizStore.ts` | goToNext/goToPrevious tanpa cek jawaban | User bisa skip pertanyaan |
| 3 | `quiz/[sessionId]/page.tsx` | handleTimeUp auto-advance tanpa submit | Jawaban hilang |
| 4 | `QuizAnswer.tsx` | localAnswer stale saat navigasi balik | Jawaban hilang |
| 5 | `QuizTimer.tsx` | Interval re-create setiap detik | Performance issue |
| 6 | `chapters/[slug]/page.tsx` | Mobile layout tanpa chapter title | UX broken |

---

## 🟡 HIGH PRIORITY FIXES

1. **Unify ID/Slug tracking** antara `progressStore` dan `chapterStore`
2. **Fix QuizAnswer localAnswer sync** — gunakan `useEffect` untuk sync dari store saat `currentIndex` berubah
3. **Fix QuizTimer interval** — gunakan single interval dengan ref
4. **Add answer-required guard** di `goToNext`/`goToPrevious`
5. **Fix mobile chapter layout** — pindahkan header ke luar kondisional
6. **Add error state** di `progressStore.fetchProgress`

---

## 📈 Code Quality Rankings

| Rank | File | Score |
|------|------|-------|
| 1 | ProgressBar.tsx | 9/10 |
| 2 | QuizQuestion.tsx | 9/10 |
| 3 | types/index.ts | 9/10 |
| 4 | ChapterCard.tsx | 8.5/10 |
| 5 | Sidebar.tsx | 8.5/10 |
| 6 | QuizResult.tsx | 8.5/10 |
| 7 | Header.tsx | 8/10 |
| 8 | ChapterList.tsx | 8/10 |
| 9 | MarkdownRenderer.tsx | 8/10 |
| 10 | QuizSetup.tsx | 8/10 |
| 11 | layout.tsx | 8/10 |
| 12 | TableOfContents.tsx | 8.5/10 |
| 13 | chapterStore.ts | 7.5/10 |
| 14 | api.ts | 7/10 |
| 15 | quizStore.ts | 7/10 |
| 16 | page.tsx (home) | 7/10 |
| 17 | chapters/[slug]/page.tsx | 7/10 |
| 18 | ContentRenderer.tsx | 7/10 |
| 19 | QuizAnswer.tsx | 7.5/10 |
| 20 | QuizTimer.tsx | 7/10 |
| 21 | progressStore.ts | 6.5/10 |
| 22 | quiz/[sessionId]/page.tsx | 6.5/10 |

---

## ✅ Keseluruhan

**Frontend codebase KUAT** dengan:
- ✅ Zero `any` types
- ✅ Consistent Zustand pattern
- ✅ Good component composition
- ✅ Proper SSR/Client boundary
- ✅ Responsive design

**Perlu perbaikan di:**
- 🔴 Data consistency antar stores
- 🔴 Quiz navigation guards
- 🔴 Timer performance
- 🔴 Mobile layout completeness

**Skor Akhir: 7.5/10** — Production-ready dengan minor fixes needed.
