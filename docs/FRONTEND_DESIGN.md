# Navisha Learn — Frontend Design Document

> **Versi:** 3.0.0
> **Tanggal:** 1 Juli 2026
> **Tech Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Zustand v5

---

## Daftar Isi

1. [Overview & Prinsip Desain](#1-overview--prinsip-desain)
2. [Struktur Next.js App Router](#2-struktur-nextjs-app-router)
3. [Component Tree](#3-component-tree)
4. [State Management Strategy (Zustand)](#4-state-management-strategy-zustand)
5. [API Client Design](#5-api-client-design)
6. [Key UI Components & Responsibilities](#6-key-ui-components--responsibilities)
7. [Markdown Content Rendering](#7-markdown-content-rendering)
8. [Quiz Flow State Machine](#8-quiz-flow-state-machine)
9. [Responsive Design Strategy](#9-responsive-design-strategy)
10. [Loading & Error States](#10-loading--error-states)
11. [File Structure (Full)](#11-file-structure-full)
12. [Dependencies](#12-dependencies)

---

## 1. Overview & Prinsip Desain

Navisha Learn adalah aplikasi pembelajaran single-purpose dengan tiga fitur utama:
- **System Design Learning Module** — membaca 37 chapter dari 2 buku (Alex Xu 28 + DDIA 9) + tracking progress.
- **LLM Quiz Module** — kuis open-ended berbasis LLM dengan feedback + penjelasan.
- **English Correction Module** — koreksi teks bahasa Inggris dengan skor numerik + detail grammar/vocabulary/coherence.

### Prinsip Desain

| Prinsip | Implementasi |
|---------|--------------|
| **Mobile-first** | UI di-desain dari mobile dulu, lalu scale up dengan Tailwind breakpoints. |
| **Offline-friendly** | Progress tersimpan di localStorage; banner notifikasi offline. |
| **Server Components first** | Chapter list dan reader adalah Server Components; hanya komponen interaktif yang `'use client'`. |
| **Aksesibilitas** | Semantic HTML, `aria-*` attributes, keyboard navigation. |
| **Fast initial load** | SSR/SSG untuk chapter list, lazy load dihindari kecuali benar-benar dibutuhkan. |

---

## 2. Struktur Next.js App Router

```
web/src/app/
├── layout.tsx                    # Root layout (Geist fonts, NetworkBanner, ErrorBoundary)
├── page.tsx                      # Homepage hero + features overview
├── globals.css                   # Tailwind v4 directives
├── favicon.ico
│
├── chapters/
│   ├── page.tsx                  # Chapter list (server component)
│   ├── loading.tsx               # Skeleton loading
│   └── [slug]/
│       ├── page.tsx              # Chapter reader (async server component)
│       ├── error.tsx             # Route error boundary
│       └── loading.tsx
│
│   └── quiz/
│       ├── page.tsx                  # Quiz setup (server component shell)
│       ├── loading.tsx
│       ├── [sessionId]/
│       │   └── page.tsx              # Active quiz session (client component)
│       └── result/
│           └── [sessionId]/
│               └── page.tsx          # Quiz result (client component)
│
├── correction/                      # NEW - English text correction
│   ├── page.tsx                     # Correction input + result (client component)
│   └── history/
│       ├── page.tsx                 # Correction history list (client component)
│       └── error.tsx                # Route error boundary
```

### Dynamic Segments

| Segment | Tipe | Validasi |
|---------|------|----------|
| `[slug]` | `string` (chapter slug) | Format `NN-title-kebab-case`, contoh: `01-introduction-to-system-design` |
| `[sessionId]` | `string` (UUID) | UUID v4 dari backend |

### Routing

| Route | Halaman |
|-------|---------|
| `/` | Homepage hero |
| `/chapters` | Daftar 37 chapter (28 Alex Xu + 9 DDIA) |
| `/chapters/[slug]` | Reader bab dengan TOC |
| `/quiz` | Setup quiz (pilih chapter + difficulty + count) |
| `/quiz/[sessionId]` | Sesi quiz aktif (question-by-question) |
| `/quiz/result/[sessionId]` | Hasil akhir quiz |
| `/correction` | **Koreksi teks bahasa Inggris** |
| `/correction/history` | **Riwayat koreksi** |

---

## 3. Component Tree

### 3.1 Layout Umum (Sidebar + Header)

```mermaid
flowchart TB
    Root[layout.tsx]
    Root --> NB[NetworkBanner]
    Root --> EB[ErrorBoundary]
    EB --> Page{Current Route}

    Page --> ChaptersPage["chapters/page.tsx"]
    Page --> ChapterReader["chapters/[slug]/page.tsx"]
    Page --> QuizSetup["quiz/page.tsx"]
    Page --> QuizSession["quiz/[sessionId]/page.tsx"]
    Page --> QuizResult["quiz/result/[sessionId]/page.tsx"]
    Page --> CorrectionPage["correction/page.tsx"]
    Page --> CorrectionHistory["correction/history/page.tsx"]

    ChaptersPage --> Sidebar
    ChaptersPage --> Header
    ChapterReader --> Sidebar
    ChapterReader --> Header
    QuizSetup --> Sidebar
    QuizSetup --> Header
    QuizSession --> Sidebar
    QuizSession --> Header
    QuizResult --> Sidebar
    QuizResult --> Header
    CorrectionPage --> Sidebar
    CorrectionPage --> Header
    CorrectionHistory --> Sidebar
    CorrectionHistory --> Header
```

### 3.2 Chapter List Page

```mermaid
flowchart TB
    CL["ChapterList.tsx - client component"]
    CL --> Fetch["useChapterStore.fetchChapters()"]
    CL --> Search["Search input"]
    CL --> Filter["Filter: all / completed / incomplete"]
    CL --> Grid[Grid of ChapterCard]
    Grid --> CC1[ChapterCard]
    Grid --> CC2[ChapterCard]
    Grid --> CC3[ChapterCard ...]
```

### 3.3 Chapter Reader Page

```mermaid
flowchart TB
    Reader["[slug]/page.tsx - async server component"]
    Reader --> Fetch[fetch chapter via chaptersApi.get]
    Reader --> ParseH[parseHeadings markdown]
    Reader --> Mobile[Mobile: collapsible TOC]
    Reader --> Desktop[Desktop: TOC sidebar + content]
    Mobile --> CR1[ContentRenderer]
    Desktop --> CR2[ContentRenderer]
    Desktop --> TOC[TableOfContents]
    CR1 --> MR[MarkdownRenderer]
    CR2 --> MR
```

### 3.4 Quiz Flow

```mermaid
flowchart TB
    Setup["QuizSetup.tsx - client component"]
    Setup --> SelectChapter[Select chapter dropdown]
    Setup --> DiffBtn[Difficulty buttons: basic/intermediate/advanced]
    Setup --> Slider[Question count slider 3-10]
    Setup -->|click Mulai| Start[startQuiz config]
    Start --> Navigate["router.push /quiz/{sessionId}"]

    Session["[sessionId]/page.tsx - client component"]
    Session --> Progress[ProgressBar]
    Session --> Timer[QuizTimer - 5 min countdown]
    Session --> QQ[QuizQuestion]
    Session --> QA[QuizAnswer]
    QA --> Nav[Previous / Submit buttons]

    Result["result/[sessionId]/page.tsx - client component"]
    Result --> Fetch[fetch result via quizApi.getResult]
    Result --> QR[QuizResult component]
    QR --> Score[Score card]
    QR --> Breakdown[Per-question breakdown]
```

---

## 4. State Management Strategy (Zustand)

**Pilihan:** Zustand v5 dengan `persist` middleware untuk state yang perlu survive reload.

### 4.1 Store Architecture

```mermaid
flowchart TB
    subgraph Persisted["Persisted ke localStorage"]
        CS[chapterStore.ts]
        PS[progressStore.ts]
    end
    subgraph SessionStorage["Persisted ke sessionStorage"]
        QS[quizStore.ts]
    end
    subgraph InMemory["Ephemeral - in-memory only"]
        US[uiStore.ts]
    end

    CS -->|fetchChapters / markChapterComplete| API["lib/api.ts - fetch"]
    CS -->|completedChapters: Set, readingProgress: Record| LS1[(localStorage)]
    PS -->|fetchProgress| API
    PS -->|progress: ChapterProgress| LS2[(localStorage)]
    QS -->|startQuiz / submitAnswer| API
    QS -->|phase, sessionId, questions| SS[(sessionStorage)]
    US -->|sidebarOpen, theme, toasts| Mem[(memory)]
```

### 4.2 Store: `useChapterStore`

```typescript
interface ChapterState {
  chapters: ChapterMeta[];
  currentChapter: string | null;
  completedChapters: Set<string>;      // persist sebagai array, merge kembali ke Set
  readingProgress: Record<string, number>;  // { slug: 0-100 }
  isLoading: boolean;
  error: string | null;

  fetchChapters: () => Promise<void>;
  markChapterComplete: (slug: string) => void;     // optimistic update + rollback on fail
  unmarkChapterComplete: (slug: string) => void;   // local only - no backend endpoint
  updateReadingProgress: (slug: string, progress: number) => void;
  setCurrentChapter: (slug: string | null) => void;
}
```

**Persistence:**
- `name: "navisha-chapter-storage"`
- `partialize`: hanya `completedChapters` (as array) dan `readingProgress`
- `merge`: rehydrate `completedChapters` dari array kembali ke `Set`

### 4.3 Store: `useQuizStore` (sessionStorage)

```typescript
type QuizPhase = 'setup' | 'starting' | 'answering' | 'submitting' | 'completing' | 'done';

interface QuizState {
  phase: QuizPhase;
  sessionId: string | null;
  config: QuizConfig;
  currentIndex: number;
  questions: QuizQuestion[];
  answers: Record<number, string>;      // { questionIndex: userAnswer }
  feedbacks: Record<number, Feedback>;
  isSubmitting: boolean;
  isComplete: boolean;
  error: string | null;
  submitError: string | null;

  startQuiz: (config: QuizConfig) => Promise<void>;
  submitAnswer: (answer: string) => Promise<void>;
  setAnswer: (index: number, text: string) => void;
  goToNext: () => void;
  goToPrevious: () => void;
  resetQuiz: () => void;
  restoreState: (data) => void;
}
```

**Persistence:** Custom `persistState` function ke `sessionStorage` dengan key `"navisha_quiz_state"`, TTL 1 jam. `restoreQuizState()` dipanggil saat mount di quiz session page.

### 4.4 Store: `useProgressStore` (persisted)

```typescript
interface ProgressState {
  progress: ChapterProgress | null;
  isLoading: boolean;
  error: string | null;

  fetchProgress: () => Promise<void>;
  updateLocalProgress: (chapterId: string, completed: boolean) => void;  // dedup
  clearError: () => void;
}
```

> **Catatan:** `isLoading` dan `error` tidak seharusnya di-persist (default Zustand persist semua state). Bug yang diketahui — perlu `partialize`.

### 4.5 Store: `useUIStore` (ephemeral)

```typescript
interface UIState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  toasts: Toast[];

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (t: 'light' | 'dark') => void;
  addToast: (toast: { type: ToastType; message: string }) => void;  // auto-remove setelah 4s
  removeToast: (id: string) => void;
}
```

---

## 5. API Client Design

### 5.1 Base Client (`src/lib/api.ts`)

```typescript
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:9200';

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body, `API ${res.status}: ${path}`);
  }
  return res.json();
}
```

### 5.2 Typed API Methods

```typescript
// Chapter API
export const chaptersApi = {
  list: () => api.get<{ data: ChapterMeta[] }>('/api/v1/chapters'),
  get: (slug: string) => api.get<{ data: ChapterContent }>(`/api/v1/chapters/${slug}`),
  markComplete: (slug: string) =>
    api.post<{ data: unknown }>(`/api/v1/chapters/${slug}/complete`, {}),
  getProgress: () => api.get<{ data: ChapterProgress }>('/api/v1/progress'),
};

// Quiz API
export const quizApi = {
  start: (config: QuizConfig) =>
    api.post<{ data: { session_id: string; questions: QuizQuestion[] } }>('/api/v1/quiz/start', config),
  submitAnswer: (sessionId, questionIndex, question, answer) =>
    api.post<{ data: Feedback }>(`/api/v1/quiz/${sessionId}/answer`, { question_index, question, answer }),
  getResult: (sessionId: string) =>
    api.get<{ data: QuizResult }>(`/api/v1/quiz/${sessionId}/result`),
  getHistory: () => api.get<{ data: QuizHistoryItem[] }>('/api/v1/quiz/history'),
};
```

### 5.3 Types (`src/types/index.ts`)

```typescript
interface ChapterMeta {
  id: string;
  title: string;
  slug: string;
  order_num: number;      // backend: order_num (bukan "order")
  folder_name: string;
}

interface ChapterContent {
  id: string;
  title: string;
  slug: string;
  order_num: number;
  folder_name: string;
  content: string;        // backend: "content" (bukan "markdown")
}

interface QuizQuestion {
  index: number;
  question: string;       // backend: "question" (bukan "text")
}

interface Feedback {
  is_correct: boolean;
  feedback: string;
  explanation: string;
}
```

### 5.4 Error Handling Strategy

| Status | UI Behavior |
|--------|-------------|
| 400 | Inline form error, highlight field |
| 404 | "Chapter not found" dengan back link (`notFound()` atau error UI) |
| 500 | Generic retry via toast / error boundary |
| Network | Offline banner + retry queue (`useNetworkStatus`) |
| Timeout | Spinner tetap tampil sampai backend 504 atau client timeout |

---

## 6. Key UI Components & Responsibilities

### 6.1 Shared Components (`src/components/shared/`)

| Component | Props | Responsibility |
|-----------|-------|----------------|
| `Header.tsx` | — | Sticky header dengan logo + progress bar (completed/total) |
| `Sidebar.tsx` | — | Nav links (Belajar, Quiz) + progress section; responsive drawer di mobile |
| `ErrorBoundary.tsx` | `children, fallback?` | React class error boundary dengan retry button |
| `MarkdownRenderer.tsx` | `source: string` | Render markdown via `react-markdown` + `remark-gfm` + `rehype-highlight` + `rehype-sanitize` |
| `LazyMarkdown.tsx` | `content, className?` | Lazy-loaded markdown + TOC extraction (jarang dipakai) |
| `ProgressBar.tsx` | `value, max?, showLabel?, className?` | Visual progress bar |
| `Skeleton.tsx` | — | Skeleton, SkeletonText, SkeletonCard, SkeletonChapterList, SkeletonQuiz |

### 6.2 Chapter Components (`src/components/chapters/`)

| Component | Responsibility |
|-----------|----------------|
| `ChapterList.tsx` | Client component; fetch chapters, search, filter (all/completed/incomplete), grid of `ChapterCard` |
| `ChapterCard.tsx` | Menampilkan badge nomor, title, folder_name, progress bar; locked card render sebagai `<div>` (bukan `<Link>`) |
| `ContentRenderer.tsx` | Wrapper untuk markdown reader + reading progress (scroll) + "Tandai Selesai" button |
| `TableOfContents.tsx` | Sticky TOC dengan `IntersectionObserver` untuk active heading |

### 6.3 Quiz Components (`src/components/quiz/`)

| Component | Responsibility |
|-----------|----------------|
| `QuizSetup.tsx` | Form: chapter select, difficulty buttons, count slider (3-10), start button |
| `QuizQuestion.tsx` | Tampilkan pertanyaan saat ini (index, question text) |
| `QuizAnswer.tsx` | Textarea untuk jawaban + validation (min 50 char) + nav buttons (Previous / Submit) |
| `QuizTimer.tsx` | Countdown 5 menit dengan circular SVG progress + auto-submit saat habis |
| `QuizResult.tsx` | Score card + per-question breakdown (question, user answer, feedback, explanation) |

---

## 7. Markdown Content Rendering

### 7.1 Pendekatan: `react-markdown` + plugin ecosystem

```mermaid
flowchart LR
    MD[Markdown string<br/>dari API response] --> RM[ReactMarkdown]
    RM --> RG[remark-gfm<br/>GitHub Flavored Markdown]
    RM --> RS[rehype-sanitize<br/>XSS protection]
    RM --> RH[rehype-highlight<br/>syntax highlighting]
    RH --> Comp[Custom components<br/>code: code block dengan label]
    Comp --> Render[Rendered HTML]
```

```typescript
// MarkdownRenderer.tsx
<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[[rehypeSanitize], [rehypeHighlight, { detect: true }]]}
  components={components}
>
  {source}
</ReactMarkdown>
```

### 7.2 Content Security

- **`rehype-sanitize`** aktif sebagai defense-in-depth (meskipun backend juga sanitasi).
- **`react-markdown`** tidak menggunakan `dangerouslySetInnerHTML` — semua content dirender melalui React's virtual DOM yang auto-escape.
- **Code blocks** custom: label bahasa + `<pre>` dengan overflow-x auto.

### 7.3 Table of Contents

- Headings diparse dari markdown di server component (`parseHeadings` function di `[slug]/page.tsx`).
- `TableOfContents` client component menggunakan `IntersectionObserver` untuk track heading aktif.
- Mobile: collapsible `<details>`; Desktop: sticky sidebar.

---

## 8. Quiz Flow State Machine

### 8.1 State Diagram

```mermaid
stateDiagram-v2
    [*] --> SETUP
    SETUP --> STARTING: click "Mulai Quiz"
    STARTING --> ANSWERING: POST /quiz/start sukses
    STARTING --> SETUP: error → set error message
    ANSWERING --> SUBMITTING: click "Jawab & Lanjut"
    SUBMITTING --> ANSWERING: sukses + masih ada soal → currentIndex++
    SUBMITTING --> COMPLETING: sukses + soal terakhir
    SUBMITTING --> ANSWERING: error → tampilkan submitError
    ANSWERING --> ANSWERING: goToPrevious / goToNext navigasi
    COMPLETING --> DONE: redirect ke /quiz/result/:sessionId
    DONE --> SETUP: click "Coba Lagi" → resetQuiz
    SETUP --> [*]
```

### 8.2 Phase Transitions

| From | To | Trigger | Action |
|------|-----|---------|--------|
| `setup` | `starting` | User click "Mulai Quiz" | `startQuiz(config)` dipanggil |
| `starting` | `answering` | API sukses | Set `sessionId`, `questions`, `currentIndex=0` |
| `starting` | `setup` | API error | Set `error` message |
| `answering` | `submitting` | User click "Submit" | `submitAnswer(answer)` dipanggil |
| `submitting` | `answering` | Sukses + bukan soal terakhir | `currentIndex++`, persist state |
| `submitting` | `completing` | Sukses + soal terakhir | Set `isComplete=true`, clear sessionStorage |
| `submitting` | `answering` | Error | Set `submitError`, tetap di soal yang sama |
| `completing` | `done` | Page redirect ke result | — |
| `done` | `setup` | User click "Coba Lagi" | `resetQuiz()` |

### 8.3 Guards

- **Minimum 50 karakter jawaban** sebelum bisa submit (frontend validation di `QuizAnswer.tsx`).
- **Tidak bisa ke soal berikutnya tanpa submit** — `goToNext` hanya dipanggil setelah `submitAnswer` sukses.
- **Bisa navigasi back ke soal sebelumnya** — `goToPrevious` tetap menampilkan jawaban yang sudah ditulis (via `useEffect` sync `localAnswer`).

---

## 9. Responsive Design Strategy

### 9.1 Breakpoints (Tailwind v4)

| Prefix | Breakpoint | Target |
|--------|------------|--------|
| (default) | < 640px | Mobile phones |
| `sm` | ≥ 640px | Large phones / small tablets |
| `md` | ≥ 768px | Tablets |
| `lg` | ≥ 1024px | Laptops / desktops |
| `xl` | ≥ 1280px | Large desktops |

### 9.2 Layout per Breakpoint

| Element | Mobile (< 1024) | Desktop (≥ 1024) |
|---------|-----------------|-------------------|
| Sidebar | Drawer overlay (hamburger) | Fixed static sidebar |
| Chapter list | 1 column | 2-3 columns grid |
| Chapter reader | Full width + collapsible TOC | Content + sticky TOC sidebar |
| Quiz textarea | Full height viewport | Fixed 8 rows |
| Header | Compact (logo + hamburger) | Logo + progress bar |
| Quiz result | Stacked | Side-by-side |

### 9.3 Touch & Accessibility

- Touch targets minimum 44×44px (button padding).
- `aria-label` pada icon-only buttons.
- `aria-disabled` + render as `<div>` untuk locked chapter cards (agar benar-benar tidak clickable).
- `role="alert"` dan `role="status"` untuk network banner.

---

## 10. Loading & Error States

### 10.1 Loading Patterns

```mermaid
flowchart LR
    Route[Route access] --> Loading{loading.tsx?}
    Loading -->|ya| Skel[Skeleton loading]
    Loading -->|tidak| Susp{suspense boundary?}
    Susp -->|ya| Fallback[Suspense fallback]
    Susp -->|tidak| Page[Render page]
    Page --> Fetch{Data fetch?}
    Fetch -->|loading| Spinner[Inline spinner]
    Fetch -->|done| Content[Render content]
```

### 10.2 Error Handling Layers

| Layer | Implementation | Result |
|-------|---------------|--------|
| `error.tsx` (route) | Next.js file convention | "Gagal memuat chapter" + "Coba Lagi" button |
| `<ErrorBoundary>` (root) | React class component di `layout.tsx` | Graceful crash UI dengan retry |
| `ApiError` class | `try/catch` di store actions | Error message ke store state |
| `useNetworkStatus` | `navigator.onLine` listener | Offline/online banner |

### 10.3 Toast Notifications

```typescript
// uiStore.ts
addToast: (toast) => {
  const id = crypto.randomUUID();
  set({ toasts: [...get().toasts, { id, ...toast }] });
  setTimeout(() => {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  }, 4000);
}
```

### 10.4 Optimistic Updates

```typescript
// chapterStore.ts — markChapterComplete
markChapterComplete: (slug) => {
  const updated = new Set(get().completedChapters);
  updated.add(slug);
  set({ completedChapters: updated });        // optimistic update
  chaptersApi.markComplete(slug).catch(() => {
    const reverted = new Set(get().completedChapters);
    reverted.delete(slug);
    set({ completedChapters: reverted });    // rollback on fail
  });
}
```

---

## 11. File Structure (Full)

```
web/
├── src/
│   ├── app/
│   │   ├── layout.tsx                        # Root layout
│   │   ├── page.tsx                          # Homepage
│   │   ├── globals.css                       # Tailwind + tokens
│   │   ├── chapters/
│   │   │   ├── page.tsx                      # Chapter list
│   │   │   ├── loading.tsx
│   │   │   └── [slug]/
│   │   │       ├── page.tsx                  # Chapter reader
│   │   │       ├── error.tsx
│   │   │       └── loading.tsx
│   │   └── quiz/
│   │       ├── page.tsx                      # Quiz setup
│   │       ├── loading.tsx
│   │       ├── [sessionId]/
│   │       │   └── page.tsx                  # Quiz session
│   │       └── result/
│   │           └── [sessionId]/
│   │               └── page.tsx              # Quiz result
│   │   └── correction/
│   │       ├── page.tsx                      # English correction
│   │       └── history/
│   │           ├── page.tsx                  # Correction history
│   │           └── error.tsx                 # Route error boundary
│   ├── components/
│   │   ├── chapters/
│   │   │   ├── ChapterCard.tsx
│   │   │   ├── ChapterList.tsx
│   │   │   ├── ContentRenderer.tsx
│   │   │   └── TableOfContents.tsx
│   │   ├── quiz/
│   │   │   ├── QuizAnswer.tsx
│   │   │   ├── QuizQuestion.tsx
│   │   │   ├── QuizResult.tsx
│   │   │   ├── QuizSetup.tsx
│   │   │   └── QuizTimer.tsx
│   │   └── shared/
│   │       ├── ErrorBoundary.tsx
│   │       ├── Header.tsx
│   │       ├── LazyMarkdown.tsx
│   │       ├── MarkdownRenderer.tsx
│   │       ├── ProgressBar.tsx
│   │       ├── Sidebar.tsx
│   │       └── Skeleton.tsx
│   ├── hooks/
│   │   ├── useNetworkStatus.tsx              # Online/offline + banner
│   │   └── useQuizPersistence.ts            # (unused — dead code)
│   ├── lib/
│   │   └── api.ts                            # fetch-based API client
│   ├── store/
│   │   ├── chapterStore.ts                   # persist: localStorage
│   │   ├── progressStore.ts                  # persist: localStorage
│   │   ├── quizStore.ts                      # persist: sessionStorage
│   │   └── uiStore.ts                        # ephemeral
│   └── types/
│       └── index.ts                          # All types
├── next.config.ts
├── next-env.d.ts
├── package.json
└── tsconfig.json
```

---

## 12. Dependencies

### Core

```json
{
  "next": "16.x",
  "react": "19.x",
  "react-dom": "19.x",
  "zustand": "v5"
}
```

### Markdown & Content

```json
{
  "react-markdown": "^9",
  "remark-gfm": "^4",
  "rehype-highlight": "^7",
  "rehype-sanitize": "^6",
  "highlight.js": "^11"
}
```

### Dev Dependencies

```json
{
  "typescript": "^5",
  "tailwindcss": "^4",
  "@tailwindcss/typography": "^0.5",
  "eslint": "^8",
  "eslint-config-next": "16.x"
}
```

---

## Ringkasan Keputusan Arsitektur

| Keputusan | Pilihan | Alasan |
|-----------|---------|--------|
| State management | Zustand v5 | Ringan, persist middleware built-in, tidak butuh boilerplate |
| Data fetching | Server Components + `fetch` | Native Next.js, tanpa library tambahan (tidak pakai React Query/SWR) |
| Markdown rendering | `react-markdown` + remark/rehype | Flexible, plugin ecosystem besar, sanitization built-in |
| Styling | Tailwind CSS v4 | Utility-first, fast dev, consistent design tokens |
| Component primitives | Custom (bukan shadcn/ui) | Kontrol penuh, tanpa dependency tambahan |
| TOC tracking | `IntersectionObserver` | Performa baik, native browser API |
| Error handling | Route-based `error.tsx` + Zustand error state + root `<ErrorBoundary>` | Layered: crash vs operational errors |
| Quiz persistence | `sessionStorage` dengan TTL 1 jam | Survive refresh, auto-expire setelah 1 jam |
| Offline detection | `navigator.onLine` + custom hook | Banner notifikasi + queue pending calls |

---

**End of Document** — siap diimplementasikan.
