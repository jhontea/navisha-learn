# Navisha Learn - System Design Learning Platform Implementation Plan

> **For Hermes:** Gunakan multi-agent orchestration untuk mengimplementasikan rencana ini.

**Goal:** Membangun platform belajar System Design lengkap dengan 28 chapter dari `liquidslr/system-design-notes`, plus fitur "LLM Quiz" untuk belajar interaktif dengan koreksi jawaban otomatis.

**Architecture:** Backend Go (REST API) + SQLite (untuk kemudahan local dev) + Frontend Next.js (App Router). Konten system design di-clone dari repo GitHub dan di-parse menjadi structured data. Fitur LLM Quiz menggunakan provider OpenRouter (model owl-alpha) untuk mengevaluasi jawaban dan memberikan penjelasan detail.

**Tech Stack:** Go 1.22+, Next.js 14 (App Router), Tailwind CSS v4, SQLite, OpenRouter API (owl-alpha)

---

## Context

### Sumber Konten
- Repository: https://github.com/liquidslr/system-design-notes
- 28 chapter, masing-masing folder dengan file Markdown
- Additional resources (papers, video links) per chapter

### Fitur Utama
1. **Learning Module:** Baca materi system design per chapter dengan navigasi yang baik
2. **LLM Quiz:** User mendapat pertanyaan, menjawab, lalu dikoreksi dan dijelaskan detail
3. **Progress Tracking:** Track chapter yang sudah dibaca dan skor quiz

### Target Directory
`/c/Users/PC/go/src/project/navisha-learn/`

---

## Task 1: Project Setup & Repository Clone

**Objective:** Inisialisasi proyek Go + Next.js dan clone repository system design notes.

**Files:**
- Create: `/c/Users/PC/go/src/project/navisha-learn/backend/go.mod`
- Create: `/c/Users/PC/go/src/project/navisha-learn/backend/main.go`
- Create: `/c/Users/PC/go/src/project/navisha-learn/web/package.json`
- Modify: `/c/Users/PC/go/src/project/navisha-learn/web/next.config.ts`

**Step 1:** Clone system design notes
```bash
cd /c/Users/PC/go/src/project/navisha-learn
git clone https://github.com/liquidslr/system-design-notes.git notes
```

**Step 2:** Inisialisasi Go backend
```bash
cd /c/Users/PC/go/src/project/navisha-learn/backend
go mod init navisha-learn
go get github.com/gin-gonic/gin
go get github.com/mattn/go-sqlite3
go get gopkg.in/yaml.v3
```

**Step 3:** Inisialisasi Next.js frontend
```bash
cd /c/Users/PC/go/src/project/navisha-learn/web
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
```

**Step 4:** Struktur folder
```
navisha-learn/
├── backend/
│   ├── cmd/
│   │   └── server/
│   │       └── main.go
│   ├── internal/
│   │   ├── content/        # Parse markdown files
│   │   ├── database/       # SQLite setup + queries
│   │   ├── handlers/       # HTTP handlers
│   │   ├── models/         # Struct definitions
│   │   ├── quiz/           # LLM quiz logic
│   │   └── router/         # Route setup
│   ├── pkg/
│   │   └── openrouter/     # OpenRouter client
│   ├── go.mod
│   └── go.sum
├── web/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── chapters/
│   │   │   │   ├── page.tsx         # List semua chapter
│   │   │   │   └── [slug]/
│   │   │   │       └── page.tsx     # Detail chapter
│   │   │   └── quiz/
│   │   │       ├── page.tsx         # Quiz home
│   │   │       └── session/
│   │   │           └── page.tsx     # Active quiz session
│   │   ├── components/
│   │   │   ├── ChapterNav.tsx
│   │   │   ├── ContentRenderer.tsx
│   │   │   ├── QuizQuestion.tsx
│   │   │   ├── QuizAnswer.tsx
│   │   │   └── QuizResult.tsx
│   │   ├── lib/
│   │   │   └── api.ts               # API client
│   │   └── store/
│   │       └── progress.ts          # Zustand progress store
│   ├── package.json
│   └── tailwind.config.ts
└── notes/                    # Cloned system-design-notes repo
```

---

## Task 2: Database Schema & Content Parser

**Objective:** Buat schema SQLite untuk progress tracking dan parser untuk membaca markdown files dari repo notes.

**Files:**
- Create: `backend/internal/database/schema.sql`
- Create: `backend/internal/database/db.go`
- Create: `backend/internal/content/parser.go`
- Create: `backend/internal/content/loader.go`

**Step 1:** Buat schema SQL
```sql
CREATE TABLE IF NOT EXISTS chapters (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    folder_name TEXT NOT NULL,
    order_num INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chapter_id TEXT NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    completed_at DATETIME,
    FOREIGN KEY (chapter_id) REFERENCES chapters(id)
);

CREATE TABLE IF NOT EXISTS quiz_sessions (
    id TEXT PRIMARY KEY,
    chapter_id TEXT,
    total_questions INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chapter_id) REFERENCES chapters(id)
);

CREATE TABLE IF NULL EXISTS quiz_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    question TEXT NOT NULL,
    user_answer TEXT NOT NULL,
    is_correct BOOLEAN,
    feedback TEXT,
    explanation TEXT,
    FOREIGN KEY (session_id) REFERENCES quiz_sessions(id)
);
```

**Step 2:** Buat content parser yang membaca semua folder di `notes/`
- Parse setiap folder `[NN. Topic Name]/` → chapter order
- Baca semua `.md` file di dalam folder → simpan content
- Extract judul dari folder name atau first heading

**Step 3:** Buat loader yang menginisialisasi database dan memasukkan content saat first run

**Verification:**
```bash
cd /c/Users/PC/go/src/project/navisha-learn/backend
go build ./...
go run cmd/server/main.go
# Database harus terisi 28 chapter
sqlite3 navisha-learn.db "SELECT COUNT(*) FROM chapters;"
# Expected: 28
```

---

## Task 3: REST API - Chapter & Content Endpoints

**Objective:** Implement API endpoints untuk mengakses chapter dan progress.

**Files:**
- Create: `backend/internal/models/chapter.go`
- Create: `backend/internal/handlers/chapter_handler.go`
- Create: `backend/internal/handlers/progress_handler.go`
- Create: `backend/internal/router/router.go`

**Step 1:** Define models
```go
type Chapter struct {
    ID         string `json:"id"`
    Title      string `json:"title"`
    FolderName string `json:"folder_name"`
    OrderNum   int    `json:"order_num"`
    Content    string `json:"content,omitempty"`
}

type Progress struct {
    ChapterID   string    `json:"chapter_id"`
    Completed   bool      `json:"completed"`
    CompletedAt *time.Time `json:"completed_at,omitempty"`
}
```

**Step 2:** Implement endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/chapters` | List semua chapter (tanpa content) |
| GET | `/api/chapters/:id` | Detail chapter + full content |
| GET | `/api/progress` | Liat progress semua chapter |
| POST | `/api/progress/:chapter_id` | Tandai chapter selesai |

**Step 3:** Setup router dengan Gin

**Verification:**
```bash
# Start server, test via curl
curl http://localhost:9200/api/chapters
# Expected: JSON array of 28 chapters
curl http://localhost:9200/api/chapters/01-scaling
# Expected: Chapter detail with content
```

---

## Task 4: OpenRouter LLM Integration

**Objective:** Implement koneksi ke OpenRouter API untuk fitur quiz (generate questions + evaluate answers).

**Files:**
- Create: `backend/pkg/openrouter/client.go`
- Create: `backend/pkg/openrouter/types.go`
- Create: `backend/internal/quiz/generator.go`
- Create: `backend/internal/quiz/evaluator.go`

**Step 1:** Buat OpenRouter client
```go
// Gunakan model: openrouter/owl-alpha (atau model yang diinginkan)
const baseURL = "https://openrouter.ai/api/v1"
const model = "openrouter/owl-alpha"  // Bisa diganti via env var

func CallLLM(ctx context.Context, prompt string) (string, error) {
    // POST /api/v1/chat/completions
    // Headers: Authorization: Bearer $OPENROUTER_API_KEY
    // Body: Messages dengan role system + user
}
```

**Step 2:** Implement quiz generator
- Input: chapter content atau topic
- Output: 5 pertanyaan pilihan singkat (bukan multiple choice, tapi short-answer)
- System prompt: "You are a system design educator. Generate short-answer questions..."

**Step 3:** Implement answer evaluator
- Input: question + user answer + reference material (chapter content)
- Output: {correct: bool, feedback: string, explanation: string}
- System prompt: "Evaluate the following answer based on the provided reference material..."

**Step 4:** Buat handler & router untuk quiz
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/quiz/generate` | Generate quiz untuk chapter tertentu |
| POST | `/api/quiz/evaluate` | Evaluasi jawaban user |

**Step 5:** Environment setup
```bash
# backend/.env
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=openrouter/owl-alpha
```

**Verification:**
```bash
# Pastikan API key ter-set
curl -X POST http://localhost:9200/api/quiz/generate \
  -H "Content-Type: application/json" \
  -d '{"chapter_id": "01-scaling"}'
# Expected: JSON dengan 5 pertanyaan
```

---

## Task 5: Frontend - Layout & Chapter List

**Objective:** Implement UI utama: layout, halaman daftar chapter, dan navigasi.

**Files:**
- Create: `web/src/app/layout.tsx`
- Create: `web/src/app/page.tsx`
- Create: `web/src/app/chapters/page.tsx`
- Create: `web/src/components/ChapterNav.tsx`
- Create: `web/src/components/ProgressBar.tsx`

**Step 1:** Setup global layout dengan navigasi
- Sidebar dengan list 28 chapter
- Quick progress indicator
- Search/filter chapter
- Menu ke halaman Quiz

**Step 2:** Homepage menampilkan
- Selamat datang + total progress
- Recent chapters (terakhir dibaca)
- Tombol mulai quiz

**Step 3:** Chapter list page
- Grid/card layout dengan 28 chapter
- Badge: completed/uncompleted
- Filter by topic

**Step 4:** Responsive design (mobile-first)
- Collapsible sidebar untuk mobile
- Smooth scrolling

```bash
cd web && npm run dev
# Buka http://localhost:3000
# Expected: UI dengan 28 chapter terlihat
```

---

## Task 6: Frontend - Chapter Reader Page

**Objective:** Implement halaman baca chapter dengan content renderer dan tombol tandai selesai.

**Files:**
- Create: `web/src/app/chapters/[slug]/page.tsx`
- Create: `web/src/components/ContentRenderer.tsx`
- Create: `web/src/components/ChapterPager.tsx`
- Create: `web/src/store/progress.ts`

**Step 1:** Chapter detail page
- Fetch chapter content dari API
- Render markdown → gunakan `react-markdown` + rehype
- Table of contents dari headings
- Tombol "Mark as Complete"
- Prev/Next chapter navigation

**Step 2:** Markdown content rendering
- Gunakan `react-markdown`
- Syntax highlighting untuk code blocks (`remark-gfm`)
- Styled headings, lists, tables

**Step 3:** Progress tracking dengan Zustand
```typescript
interface ProgressStore {
  completed: Set<string>;
  toggleComplete: (chapterId: string) => void;
}
```

**Verification:**
```bash
# Navigate ke /chapters/01-scaling
# Expected: Konten markdown ter-render dengan baik, ada tombol mark complete
# Klik mark complete → progress ter-update
```

---

## Task 7: Frontend - LLM Quiz Feature

**Objective:** Implement halaman quiz interaktif dengan generate question, answer form, dan result display.

**Files:**
- Create: `web/src/app/quiz/page.tsx`
- Create: `web/src/app/quiz/session/page.tsx`
- Create: `web/src/components/QuizQuestion.tsx`
- Create: `web/src/components/QuizAnswer.tsx`
- Create: `web/src/components/QuizResult.tsx`
- Create: `web/src/components/QuizSetup.tsx`

**Step 1:** Quiz setup page
- Pilih chapter (dropdown atau card grid)
- Pilih difficulty: Basic / Intermediate / Advanced
- Tombol "Start Quiz"

**Step 2:** Quiz session page
- Loading state saat generate questions
- Tampilkan pertanyaan satu per satu
- Textarea untuk jawaban
- Tombol submit per pertanyaan
- Progress indicator (Question 3 of 5)

**Step 3:** Quiz result
- Setelah semua terjawab, kirim ke API evaluate
- Loading state saat evaluasi
- Tampilkan: question, your answer, correct?, feedback, explanation
- Score summary di akhir
- Tombol "Retry" atau "Back to Chapter"

**Step 4:** State management
```typescript
// Quiz state
interface QuizSession {
  sessionId: string;
  chapterId: string;
  questions: Question[];
  currentIndex: number;
  answers: Record<number, string>;
  results?: QuizResult[];
}
```

**Verification:**
```bash
# Navigate ke /quiz
# Pilih chapter → Start Quiz
# Expected: 5 pertanyaan muncul
# Isi jawaban → submit → lihat feedback + explanation
```

---

## Task 8: Polish, Testing & Documentation

**Objective:** Finalisasi dengan error handling, loading states, responsive polish, dan dokumentasi.

**Files:**
- Create: `README.md`
- Create: `docs/HOW_TO_RUN.md`
- Create: `docs/HOW_TO_USE.md`
- Modify: Semua file yang perlu cleanup

**Step 1:** Error handling
- API error handling (try-catch, error boundary)
- Loading states (skeleton/spinner)
- Fallback jika API key tidak ter-set

**Step 2:** API documentation
- Tidak perlu swagger, cukup README.md dengan contoh curl

**Step 3:** Final verification

```bash
# Backend
cd backend
go build ./...          # PASS 0 errors
go vet ./...            # CLEAN
go test ./...           # Jika ada test, harus PASS

# Frontend
cd web
npx tsc --noEmit        # PASS 0 errors
npm run build           # PASS
```

---

## Questions & Tradeoffs

1. **SQLite vs PostgreSQL:** SQLite dipilih untuk simplisitas local dev. Jika production, bisa diganti.

2. **Quiz question type:** Short-answer (bukan multiple choice) untuk pembelajaran lebih dalam, tapi lebih sulit evaluate. Alternatif: multiple choice + explanation.

3. **On-demand vs Pre-generated:** Quiz generated on-demand (API call setiap kali) agar selalu fresh dengan chapter content. Tradeoff: latency ~2-5 detik per generate.

4. **Chapter content disimpan di DB vs filesystem:** Disimpan di DB (SQLite) untuk query simplicity. Pada update, re-parse dari repo.

---

## Timeline Estimate

| Task | Agent | Est. Iterations |
|------|-------|-----------------|
| 1. Setup & Clone | Backend Engineer | 1 |
| 2. DB Schema & Parser | Backend Engineer | 2 |
| 3. REST API Endpoints | Backend Engineer | 2 |
| 4. OpenRouter LLM | Backend Engineer | 3 |
| 5. Frontend Layout | Frontend Engineer | 2 |
| 6. Chapter Reader | Frontend Engineer | 2 |
| 7. LLM Quiz UI | Frontend Engineer | 3 |
| 8. Polish & Docs | Backend + Frontend | 2 |

**Total estimated: ~17 iterative loops across agents**
