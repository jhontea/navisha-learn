# Project Blueprint — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026

---

## 1. Project Identity

| Property | Nilai |
|----------|-------|
| Nama | Navisha Learn |
| Tipe | Aplikasi pembelajaran lokal (desktop web app) |
| Domain | System Design education |
| Target user | Pengembang solo, belajar mandiri |
| Platform | Windows 10, lokal |
| Status | Active development |

---

## 2. Repository Structure

```
navisha-learn/
├── backend/
│   ├── cmd/server/main.go
│   ├── internal/
│   │   ├── config/config.go
│   │   ├── content/parser.go
│   │   ├── database/db.go
│   │   ├── handlers/
│   │   │   ├── chapter_handler.go
│   │   │   ├── progress_handler.go
│   │   │   └── quiz_handler.go
│   │   ├── middleware/
│   │   │   ├── cors.go
│   │   │   ├── logging.go
│   │   │   ├── ratelimit.go
│   │   │   ├── security.go
│   │   │   └── timeout.go
│   │   ├── models/
│   │   │   ├── chapter.go
│   │   │   ├── progress.go
│   │   │   └── quiz.go
│   │   ├── quiz/
│   │   │   ├── evaluator.go
│   │   │   ├── generator.go
│   │   │   └── service.go
│   │   ├── repository/
│   │   │   ├── chapter_repo.go
│   │   │   ├── progress_repo.go
│   │   │   └── quiz_repo.go
│   │   ├── router/router.go
│   │   └── util/json.go
│   ├── pkg/openrouter/
│   │   ├── backoff.go
│   │   ├── circuit.go
│   │   ├── client.go
│   │   ├── semaphore.go
│   │   └── waitgroup.go
│   ├── notes/                    # Markdown content
│   ├── .env
│   ├── .env.example
│   ├── go.mod
│   └── go.sum
├── web/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── lib/api.ts
│   └── package.json
├── docs/
│   ├── PRD.md
│   ├── SOFTWARE_ARCHITECTURE.md
│   ├── FUNCTIONAL_SPECIFICATION.md
│   ├── DATABASE_ARCHITECTURE.md
│   ├── PANEL_SPECIFICATION.md
│   ├── REST_API_SPECIFICATION.md
│   ├── ENGINEERING_GUIDELINES.md
│   └── PROJECT_BLUEPRINT.md
├── scripts/
├── Makefile
└── README.md
```

---

## 3. Technology Decisions

### 3.1 Backend: Go + Gin

**Alasan:** Single-binary deployment, startup cepat, tidak butuh runtime terpisah, performa tinggi untuk REST API lokal.

### 3.2 Database: SQLite + modernc.org/sqlite

**Alasan:** Single-file, zero-config, single-user, tidak butuh server DB. Driver `modernc.org/sqlite` dipilih karena pure Go — tidak butuh CGO atau C compiler, bisa build di mana saja termasuk Windows tanpa toolchain tambahan.

WAL mode diaktifkan untuk performa concurrent reads yang lebih baik.

### 3.3 Frontend: Next.js 15

**Alasan:** App Router dengan TypeScript, shadcn/ui untuk komponen UI konsisten, hot reload untuk development.

### 3.4 LLM: OpenRouter / DeepSeek

**Alasan:** Keduanya OpenAI-compatible API, mudah diganti tanpa ubah kode. Pilih via `LLM_PROVIDER` env var.

**Evaluasi bersifat boolean** (`is_correct: true/false`), bukan skor numerik 0–100 — sesuai dengan kemampuan LLM yang lebih konsisten untuk penilaian kualitatif dibanding angka.

---

## 4. Core Modules

### 4.1 Content Parser (`internal/content/parser.go`)

Baca `notes/` saat startup. Regex `^(\d+)\.\s+(.+)$` untuk parse folder. UUID baru per bab saat parse. Slug: `fmt.Sprintf("%02d-%s", orderNum, kebabCase)`. Upsert ke DB via `ON CONFLICT(slug)`.

### 4.2 LLM Client (`pkg/openrouter/`)

Package standalone dengan 5 file:
- `client.go` — `NewClient`, `NewClientWithBaseURL`, `Chat`, `doChat`
- `circuit.go` — Circuit breaker: CLOSED→OPEN (5 failures/30s)→HALF-OPEN
- `semaphore.go` — Max 3 concurrent calls, 5s acquire timeout
- `backoff.go` — Exponential backoff + `IsRetryable` untuk error 5xx
- `waitgroup.go` — Graceful shutdown tracking

### 4.3 Quiz System (`internal/quiz/`)

- **Generator** — Prompt LLM, `util.CleanJSON`, unmarshal `[]QuizQuestion`, retry jika gagal, truncate konten ke 3000 char
- **Evaluator** — Prompt LLM, `util.CleanJSON`, unmarshal `EvaluationResult{IsCorrect, Feedback, Explanation}`, truncate referensi ke 2000 char, fallback parse `is_correct` field
- **Service** — Orchestrator + **in-memory question store** (`map[sessionID][]string`) untuk menyimpan teks pertanyaan antar request

### 4.4 Middleware Stack (`internal/middleware/`)

7 middleware (dari 5 file): CORS allowlist, security headers, request ID (keduanya dari `security.go`), logging, timeout (60s), rate limit (100/min/IP), ditambah `gin.Recovery()`.

### 4.5 Util (`internal/util/json.go`)

`CleanJSON(s string) string` — strip markdown code fences (` ```json ... ``` `) dari output LLM sebelum unmarshal.

---

## 5. Data Models

### Chapter
- `id` TEXT UUID, `title`, `slug` (format `NN-kebab`), `folder_name`, `order_num`, `content`

### UserProgress
- `id` INT AUTO, `chapter_id` TEXT (FK), `completed` INT (0/1), `completed_at`

### QuizSession
- `id` TEXT UUID, `chapter_id` TEXT (FK), `difficulty`, `total_questions`, `created_at`

### QuizAnswer
- `id` INT AUTO, `session_id` TEXT (FK), `question_index`, `question`, `user_answer`, `is_correct` INT (0/1), `feedback`, `explanation`

### QuizResult (computed, tidak di DB)
- `answered`, `correct = SUM(is_correct)`, `score = (correct/total)*100`

---

## 6. Development Roadmap

### Fase 1 — Core Backend (Selesai)
- [x] REST API (chapters, progress, quiz)
- [x] SQLite + WAL + migrations
- [x] Content parser (Markdown → DB)
- [x] LLM integration (OpenRouter)
- [x] Circuit breaker + retry + semaphore
- [x] Middleware stack (CORS, security, rate limit, timeout)
- [x] Graceful shutdown

### Fase 2 — Multi-Provider (Selesai)
- [x] DeepSeek provider
- [x] `LLM_PROVIDER` env var
- [x] `NewClientWithBaseURL`

### Fase 3 — Frontend (In Progress)
- [ ] Dashboard dengan progress summary
- [ ] Chapter list dengan status
- [ ] Chapter reader + Markdown render
- [ ] Quiz setup form
- [ ] Quiz session (answer + evaluate loop)
- [ ] Quiz results
- [ ] Quiz history

### Fase 4 — Polish (Planned)
- [ ] TOC otomatis dari Markdown headings
- [ ] Syntax highlighting
- [ ] Filter/search bab
- [ ] "Batalkan selesai" untuk bab (perlu endpoint baru)
- [ ] Export hasil ke PDF

---

## 7. Environment Configuration

### Wajib (tergantung provider)

| Variable | Provider | Keterangan |
|----------|----------|------------|
| `OPENROUTER_API_KEY` | openrouter | Wajib jika `LLM_PROVIDER=openrouter` |
| `DEEPSEEK_API_KEY` | deepseek | Wajib jika `LLM_PROVIDER=deepseek` |

### Opsional

| Variable | Default | Keterangan |
|----------|---------|------------|
| `LLM_PROVIDER` | `openrouter` | `openrouter` atau `deepseek` |
| `OPENROUTER_MODEL` | `openrouter/owl-alpha` | Model OpenRouter |
| `DEEPSEEK_MODEL` | `deepseek-chat` | Model DeepSeek |
| `PORT` | `9200` | Port backend |
| `DB_PATH` | `./navisha-learn.db` | Path file SQLite |
| `CONTENT_DIR` | `./notes` | Path folder Markdown |
| `GIN_MODE` | `debug` | `debug` atau `release` |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins |

---

## 8. Known Limitations & Design Decisions

| Topik | Keputusan | Implikasi |
|-------|-----------|-----------|
| Question store | In-memory map, bukan DB | Hilang saat server restart; client harus kirim `question` text sebagai fallback |
| Mark complete | One-way (tidak ada undo) | Tidak ada endpoint `DELETE /progress` atau toggle |
| Content truncation | 3000 char (generate), 2000 char (evaluate) | Konten panjang terpotong; konteks LLM terbatas |
| Evaluasi boolean | `is_correct: true/false` bukan skor 0–100 | Lebih konsisten tapi kurang granular |
| No DB status column | Status sesi diturunkan dari `answered vs total` | Tidak ada `in_progress`/`completed` eksplisit |
| Restart butuh content reload | Upsert saat startup | Perubahan konten baru aktif setelah restart |

---

## 9. Quick Start

```bash
# 1. Setup env
cp backend/.env.example backend/.env
# Edit: isi DEEPSEEK_API_KEY atau OPENROUTER_API_KEY

# 2. Jalankan backend
cd backend
go run ./cmd/server

# 3. Jalankan frontend (terminal baru)
cd web
npm install
npm run dev

# 4. Buka browser: http://localhost:3000
```

---

## 10. Documentation Index

| Dokumen | Isi |
|---------|-----|
| `PRD.md` | Requirements, features, constraints, scoring model |
| `SOFTWARE_ARCHITECTURE.md` | Diagram sistem, layer, middleware stack, in-memory store |
| `FUNCTIONAL_SPECIFICATION.md` | Perilaku setiap fitur, prompt specs, scoring rules |
| `DATABASE_ARCHITECTURE.md` | Schema 4 tabel, PRAGMA config, ERD, scoring logic |
| `PANEL_SPECIFICATION.md` | Spesifikasi 6 halaman UI, API calls per panel |
| `REST_API_SPECIFICATION.md` | Semua 9 endpoint dengan request/response/error |
| `ENGINEERING_GUIDELINES.md` | Coding standards, db patterns, LLM patterns, security checklist |
| `PROJECT_BLUEPRINT.md` | Dokumen ini — overview, decisions, roadmap |
