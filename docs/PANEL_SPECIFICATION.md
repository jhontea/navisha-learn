# Panel Specification — Navisha Learn

> **Version:** 3.0.0
> **Date:** 1 Juli 2026

---

## 1. Overview

Navisha Learn memiliki antarmuka web berbasis Next.js 16 (App Router) yang diakses di `http://localhost:3000`. Terdapat 6 panel/halaman utama.

```mermaid
flowchart LR
    Home["/ Homepage"]
    Chapters["/chapters<br/>Chapter List"]
    Reader["/chapters/[slug]<br/>Chapter Reader"]
    QuizSetup["/quiz<br/>Quiz Setup"]
    QuizSession["/quiz/[sessionId]<br/>Quiz Session"]
    QuizResult["/quiz/result/[sessionId]<br/>Quiz Result"]

    Home --> Chapters
    Home --> QuizSetup
    Chapters --> Reader
    Reader -->|Tandai selesai / mulai kuis| QuizSetup
    QuizSetup -->|POST /quiz/start| QuizSession
    QuizSession -->|phase=completing| QuizResult
    QuizResult -->|Coba Lagi| QuizSetup
    QuizResult -->|Lanjut Belajar| Chapters
```

---

## 2. Panel 1 — Dashboard (/)

### Tujuan
Gambaran progress belajar keseluruhan dan akses cepat ke fitur utama.

### Komponen
| Komponen | Data sumber |
|----------|-------------|
| Hero section + CTA buttons | Static |
| Features overview (3 cards: chapters, AI quiz, progress tracking) | Static |
| Chapter overview grid (28 numbered links) | Static — semua link ke `/chapters` |

### Catatan
- Homepage saat ini adalah **static server component** — tidak fetch API langsung. Progress dilacak terpisah via `chapterStore` (localStorage) dan `progressStore`.
- Tombol "Mulai Belajar" → `/chapters`, "Coba Quiz" → `/quiz`.

---

## 3. Panel 2 — Chapter List (/chapters)

### Tujuan
Menampilkan semua bab beserta status progress + search/filter.

### Layout

```mermaid
flowchart TB
    Header["Header: Navisha Learn + progress bar N/28"]
    Search["Search input + Filter: all/completed/incomplete"]
    Grid["Grid of ChapterCard (3 cols desktop, 1 col mobile)"]
    Card1["ChapterCard: badge nomor + title + folder_name + progress bar"]
    Card2["ChapterCard..."]
    Card3["ChapterCard..."]
    Empty["Empty state: 'Tidak ada chapter ditemukan'"]

    Header --> Search
    Search --> Grid
    Grid --> Card1
    Grid --> Card2
    Grid --> Card3
    Search -. filter no match .-> Empty
```

### Komponen
| Komponen | Keterangan |
|----------|------------|
| Header progress bar | `completedChapters.size / chapters.length` dari `useChapterStore` |
| Search input | Filter chapters by title (case-insensitive) |
| Filter buttons | All / Selesai / Belum |
| ChapterCard | Nomor badge + title + folder_name + progress bar; locked card render sebagai `<div role="link">` |
| Click card → navigasi | Link ke `/chapters/[slug]` |

### Data yang dibutuhkan
- `GET /api/v1/chapters` → populate list (via `chapterStore.fetchChapters`)
- `completedChapters` Set dari `chapterStore` (persisted ke localStorage)

---

## 4. Panel 3 — Chapter Reader (/chapters/[slug])

### Tujuan
Menampilkan konten bab dalam Markdown, navigasi, TOC, dan tombol tandai selesai.

### Layout

```mermaid
flowchart TB
    subgraph Desktop["Desktop layout (≥ 1024px)"]
        Back["← Kembali ke Daftar"]
        Title["Chapter title + #N + folder_name"]
        Content["ContentRenderer: markdown + scroll progress + Tandai Selesai button"]
        TOC["TableOfContents: sticky right sidebar"]
        Back --> Title
        Title --> Content
        Title --> TOC
    end
    subgraph Mobile["Mobile layout (< 1024px)"]
        Details["<details> collapsible TOC"]
        ContentM["ContentRenderer (sama)"]
        Details --> ContentM
    end
```

### Komponen
| Komponen | Keterangan |
|----------|------------|
| Back button | Link ke `/chapters` |
| Chapter title + meta | `chapter.title`, `chapter.order_num`, `chapter.folder_name` |
| TableOfContents | Auto-generated dari heading `##` dan `###` di markdown; `IntersectionObserver` untuk active heading |
| ContentRenderer | Wrapper: ProgressBar (scroll) + MarkdownRenderer + "Tandai Selesai" button |
| MarkdownRenderer | `react-markdown` + `remark-gfm` + `rehype-highlight` + `rehype-sanitize` |
| Mark complete button | `POST /api/v1/quiz/chapters/:slug/complete` via `chapterStore.markChapterComplete` (optimistic update) |

### Catatan penting
- Mark complete adalah **one-way** — tombol "Tandai Selesai" optimistic-add ke Set; tidak ada endpoint untuk un-complete.
- `completed` status dari `chapterStore.completedChapters` (persisted ke localStorage).
- Server component fetch chapter via `chaptersApi.get(slug)` — `notFound()` jika 404, error UI jika 5xx.

### Data yang dibutuhkan
- `GET /api/v1/chapters/:slug` — konten bab
- `POST /api/v1/chapters/:slug/complete` — tandai selesai (saat click)

---

## 5. Panel 4 — Quiz Setup (/quiz)

### Tujuan
Form untuk mengkonfigurasi dan memulai sesi kuis baru.

### Layout

```mermaid
flowchart TB
    Title["Mulai Quiz - Pilih chapter dan tingkat kesulitan"]
    ChapterSelect["Chapter dropdown (dari chapterStore.chapters)"]
    DiffBtns["Difficulty buttons: Dasar / Menengah / Lanjut"]
    CountSlider["Question count slider: 3-10 (default 5)"]
    ErrorMsg["Error display - jika ada"]
    StartBtn["Mulai Quiz button - disabled jika no chapter selected"]

    Title --> ChapterSelect
    ChapterSelect --> DiffBtns
    DiffBtns --> CountSlider
    CountSlider --> ErrorMsg
    ErrorMsg --> StartBtn
```

### Komponen
| Komponen | Keterangan |
|----------|------------|
| Chapter selector | `<select>` dropdown semua bab, ordered by `order_num` |
| Difficulty selector | 3 buttons: Dasar (basic), Menengah (intermediate), Lanjut (advanced) |
| Count slider | `<input type="range">` min 3, max 10, default 5 |
| Start button | Submit → `quizStore.startQuiz(config)` → `router.push(/quiz/[sessionId])` |
| Loading state | Button text "Memulai Quiz..." saat `phase === "starting"` |
| Error display | Inline error jika `quizStore.error` set |

### Request yang dikirim
```json
{
  "chapter_id": "01-introduction-to-system-design",
  "difficulty": "intermediate",
  "count": 5
}
```

**Penting:** Field `chapter_id` diisi dengan **slug** bab. Backend akan fallback: GetBySlug → GetByID.

### Behavior
1. User pilih chapter + difficulty + count
2. Click "Mulai Quiz"
3. `quizStore.startQuiz()` → POST `/api/v1/quiz/start`
4. Loading: button disabled, text "Memulai Quiz..."
5. Sukses: `router.push(/quiz/${sessionId})`
6. Error: tampilkan pesan inline

### Data yang dibutuhkan
- `GET /api/v1/chapters` — populate dropdown (via `chapterStore`)
- `POST /api/v1/quiz/start` — submit (via `quizStore`)

---

## 6. Panel 5 — Quiz Session (/quiz/[session_id])

### Tujuan
Antarmuka interaktif untuk menjawab pertanyaan satu per satu dengan timer.

### State Machine

```mermaid
stateDiagram-v2
    [*] --> SETUP
    SETUP --> STARTING: startQuiz
    STARTING --> ANSWERING: sukses
    ANSWERING --> SUBMITTING: submit answer
    SUBMITTING --> ANSWERING: sukses + not last
    SUBMITTING --> COMPLETING: sukses + last question
    COMPLETING --> RESULT: redirect ke /quiz/result/:id
    ANSWERING --> ANSWERING: prev/next navigation
```

### Layout (sub-state: Answering)

```mermaid
flowchart TB
    Progress["ProgressBar: (currentIndex+1)/total * 100"]
    Timer["QuizTimer: 5min countdown + circular SVG"]
    Question["QuizQuestion: 'Pertanyaan N dari M' + question text"]
    Answer["QuizAnswer: textarea + char counter + Previous/Submit buttons"]
    Exit["Keluar dari Quiz - confirm dialog + resetQuiz"]

    Progress --> Timer
    Timer --> Question
    Question --> Answer
    Answer --> Exit
```

### Komponen
| Komponen | Keterangan |
|----------|------------|
| ProgressBar | `(currentIndex + 1) / questions.length * 100` |
| QuizTimer | Countdown 5 menit (300s); circular SVG progress; auto-submit saat habis |
| QuizQuestion | "Pertanyaan N dari M" + `question.question` text |
| QuizAnswer | Textarea (min 50 char validation) + Previous/Submit buttons |
| Exit button | `confirm()` dialog → `resetQuiz()` → redirect ke `/quiz` |

### Request per jawaban
```json
POST /api/v1/quiz/:session_id/answer
{
  "question_index": 0,
  "question": "teks pertanyaan...",
  "answer": "jawaban pengguna..."
}
```

**Penting:** Selalu kirim `question` text di body sebagai fallback jika server di-restart dan in-memory store hilang.

### Behavior
1. Restore state dari sessionStorage saat mount (`restoreQuizState()`)
2. Redirect ke `/quiz` jika `phase === "setup"` atau `!sessionId`
3. Redirect ke `/quiz/result/:sessionId` jika `phase === "completing"` atau `"done"`
4. Timer expired: auto-submit jika answer ≥ 50 char, else `goToNext()`

### Data yang dibutuhkan
- `POST /api/v1/quiz/:session_id/answer` — submit jawaban (via `quizStore.submitAnswer`)

---

## 7. Panel 6 — Quiz Result (/quiz/result/[session_id])

### Tujuan
Menampilkan hasil akhir quiz: skor, per-question breakdown, feedback.

### Layout

```mermaid
flowchart TB
    Loading["Loading spinner: 'Memuat hasil quiz...'"]
    Error["Error alert"]
    Score["Score card: correct/total + score.toFixed(1) + percentage bar"]
    Breakdown["Detail Jawaban - per question:"]
    Q1["Q1: question text + Benar/Salah badge + user_answer + feedback + explanation"]
    Q2["Q2: ..."]
    Actions["Actions: 'Coba Lagi' → /quiz, 'Lanjut Belajar' → /chapters"]

    Loading --> Error
    Loading --> Score
    Error --> Score
    Score --> Breakdown
    Breakdown --> Q1
    Breakdown --> Q2
    Breakdown --> Actions
```

### Komponen
| Komponen | Keterangan |
|----------|------------|
| Score card | `result.correct / result.total_questions` + `result.score.toFixed(1)` poin + percentage bar |
| Per-question breakdown | Loop `result.answers`: question, user_answer, is_correct badge, feedback, explanation |
| Actions | "Coba Lagi" → `/quiz`, "Lanjut Belajar" → `/chapters` |

### Data yang dibutuhkan
- `GET /api/v1/quiz/:session_id/result` — fetch result (via `quizApi.getResult`)

---

## 8. Shared Components

| Komponen | Lokasi | Dipakai di |
|----------|--------|-----------|
| Sidebar | `components/shared/Sidebar.tsx` | Semua panel kecuali homepage |
| Header | `components/shared/Header.tsx` | Semua panel kecuali homepage |
| ProgressBar | `components/shared/ProgressBar.tsx` | Chapter reader, quiz session, header, sidebar |
| Skeleton | `components/shared/Skeleton.tsx` | Loading states semua panel |
| ErrorBoundary | `components/shared/ErrorBoundary.tsx` | Root layout (wrap semua children) |
| NetworkBanner | `hooks/useNetworkStatus.tsx` | Root layout |
| MarkdownRenderer | `components/shared/MarkdownRenderer.tsx` | Chapter reader |

---

## 9. Navigation Map

```mermaid
flowchart TB
    Home["/ Homepage"]
    Chapters["/chapters<br/>Chapter List"]
    Reader["/chapters/[slug]<br/>Chapter Reader"]
    QuizSetup["/quiz<br/>Quiz Setup"]
    QuizSession["/quiz/[sessionId]<br/>Quiz Session"]
    QuizResult["/quiz/result/[sessionId]<br/>Quiz Result"]

    Home -->|Mulai Belajar| Chapters
    Home -->|Coba Quiz| QuizSetup
    Chapters -->|click card| Reader
    Reader -->|Tandai Selesai| Reader
    QuizSetup -->|Mulai Quiz| QuizSession
    QuizSession -->|phase=COMPLETING| QuizResult
    QuizResult -->|Coba Lagi| QuizSetup
    QuizResult -->|Lanjut Belajar| Chapters
    QuizSession -->|Keluar| QuizSetup
```

---

## 10. API Calls Summary per Panel

| Panel | Endpoints dipanggil |
|-------|---------------------|
| Homepage | (none — static) |
| Chapter List | `GET /chapters` (via chapterStore) |
| Chapter Reader | `GET /chapters/:slug`, `POST /chapters/:slug/complete` (via chapterStore) |
| Quiz Setup | `GET /chapters` (via chapterStore), `POST /quiz/start` (via quizStore) |
| Quiz Session | `POST /quiz/:id/answer` (via quizStore) |
| Quiz Result | `GET /quiz/:id/result` (via quizApi) |
