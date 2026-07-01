# Dokumen Desain Backend — Navisha Learn

> **Versi:** 3.0.0
> **Tanggal:** 1 Juli 2026
> **Bahasa:** Indonesia
> **Lokal:** Windows 10, single-user

---

## Daftar Isi

1. [Deskripsi Umum](#1-deskripsi-umum)
2. [Tumpukan Teknologi](#2-tumpukan-teknologi)
3. [Struktur Proyek](#3-struktur-proyek)
4. [Konfigurasi & Variabel Lingkungan](#4-konfigurasi--variabel-lingkungan)
5. [Skema Database (SQLite)](#5-skema-database-sqlite)
6. [Desain API Endpoints](#6-desain-api-endpoints)
7. [Content Parser](#7-content-parser)
8. [OpenRouter / DeepSeek Client](#8-openrouter--deepseek-client)
9. [Prompt Templates](#9-prompt-templates)
10. [Penanganan Error](#10-penanganan-error)
11. [Alur Kerja Quiz](#11-alur-kerja-quiz)
12. [Middleware](#12-middleware)
13. [Startup & Shutdown Sequence](#13-startup--shutdown-sequence)
14. [Catatan Implementasi](#14-catatan-implementasi)

---

## 1. Deskripsi Umum

Navisha Learn adalah aplikasi pembelajaran pribadi yang menyajikan 28 bab System Design dan menyediakan kuis open-ended berbantuan LLM. Aplikasi berjalan secara lokal di Windows 10 untuk satu pengguna (single-user, tanpa autentikasi).

Direktori konten (`notes/`) berisi folder-folder bab (format nama: `NN. Title`) yang masing-masing berisi file-file Markdown. Saat server dinyalakan, `content parser` membaca, mem-parsing, dan melakukan upsert semua bab ke database SQLite.

---

## 2. Tumpukan Teknologi

| Komponen | Teknologi |
|----------|-----------|
| **Bahasa** | Go 1.25+ |
| **Web Framework** | Gin v1.12.0 |
| **Database** | SQLite (driver `modernc.org/sqlite` v1.53.0 — pure Go, tanpa CGO) |
| **Query Layer** | `database/sql` + query manual + prepared statements |
| **LLM Provider** | OpenRouter (`openrouter/owl-alpha`) **atau** DeepSeek (configurable via `LLM_PROVIDER`) |
| **HTTP Client** | `net/http` |
| **Config** | `os.Getenv` + `github.com/joho/godotenv` |
| **ID Generator** | `github.com/google/uuid` v1.6.0 |

---

## 3. Struktur Proyek

Menggunakan **Clean Architecture** dengan pemisahan `internal/` (kode privat) dan `pkg/` (kode yang dapat digunakan ulang).

```mermaid
flowchart TB
    root[backend/]
    root --> cmd[cmd/server/main.go<br/>Entrypoint]
    root --> internal
    root --> pkg[pkg/openrouter/]
    root --> env[.env, .env.example, go.mod]

    internal --> config[config/<br/>Env var loading]
    internal --> content[content/<br/>Markdown parser]
    internal --> database[database/<br/>SQLite open/migrate]
    internal --> handlers[handlers/<br/>HTTP handlers]
    internal --> middleware[middleware/<br/>CORS/Security/RateLimit/Timeout]
    internal --> models[models/<br/>Domain structs]
    internal --> quiz[quiz/<br/>Generator + Evaluator + Service]
    internal --> correction[correction/<br/>Text correction service]
    internal --> repository[repository/<br/>DB queries + prepared stmt]
    internal --> router[router/<br/>Gin route setup]
    internal --> util[util/<br/>CleanJSON helper]

    pkg --> client[client.go<br/>LLM HTTP client]
    pkg --> circuit[circuit.go<br/>CircuitBreaker]
    pkg --> backoff[backoff.go<br/>Retry + IsRetryable]
    pkg --> semaphore[semaphore.go<br/>Concurrency limiter]
```

**File utama:**

| File | Tanggung Jawab |
|------|----------------|
| `cmd/server/main.go` | Entrypoint: init config, DB, parser, router, run server, graceful shutdown |
| `internal/config/config.go` | Membaca & memvalidasi variabel lingkungan |
| `internal/database/db.go` | Koneksi SQLite, PRAGMA, migrasi `CREATE TABLE IF NOT EXISTS` |
| `internal/content/parser.go` | Walk folder, parse nama folder, baca `.md` files |
| `internal/handlers/*.go` | HTTP handlers untuk chapters, progress, quiz, correction |
| `internal/middleware/*.go` | CORS, security headers, request ID, logging, timeout, rate limit |
| `internal/models/*.go` | Struct Chapter, UserProgress, QuizSession, QuizAnswer, dll |
| `internal/quiz/service.go` | Orkestrasi quiz + in-memory question store |
| `internal/quiz/generator.go` | Generate pertanyaan via LLM |
| `internal/quiz/evaluator.go` | Evaluasi jawaban via LLM |
| `internal/correction/service.go` | Koreksi teks/jawaban via LLM |
| `internal/repository/*.go` | Query DB (chapter, progress, quiz) dengan prepared statements |
| `internal/router/router.go` | Definisi semua route + middleware chain |
| `internal/util/json.go` | `CleanJSON` — strip markdown code fences dari output LLM |
| `pkg/openrouter/client.go` | HTTP client ke OpenRouter/DeepSeek API |
| `pkg/openrouter/circuit.go` | Circuit breaker (5 failures / 30s reset) |
| `pkg/openrouter/backoff.go` | Exponential backoff + `IsRetryable` |
| `pkg/openrouter/semaphore.go` | Concurrency limiter (max 3 LLM calls) |

---

## 4. Konfigurasi & Variabel Lingkungan

Semuanya dibaca di `internal/config/config.go` menggunakan `godotenv` untuk load `.env` file.

| Variabel | Wajib | Default | Deskripsi |
|----------|-------|---------|-----------|
| `PORT` | Tidak | `9200` | Port HTTP server |
| `DB_PATH` | Tidak | `./navisha-learn.db` | Path file SQLite |
| `LLM_PROVIDER` | Tidak | `openrouter` | `openrouter` atau `deepseek` |
| `OPENROUTER_API_KEY` | Ya* | — | API key OpenRouter (*wajib jika provider=openrouter*) |
| `OPENROUTER_MODEL` | Tidak | `openrouter/owl-alpha` | Model LLM OpenRouter |
| `DEEPSEEK_API_KEY` | Ya* | — | API key DeepSeek (*wajib jika provider=deepseek*) |
| `DEEPSEEK_MODEL` | Tidak | — | Model DeepSeek |
| `CONTENT_DIR` | Tidak | `../notes` | Path folder konten bab |
| `CORS_ORIGINS` | Tidak | `http://localhost:3000` | Comma-separated allowed origins |

**Saat startup**, jika API key untuk provider terpilih tidak ada, server **gagal berjalan** (`log.Fatal`).

```go
// internal/config/config.go
type Config struct {
    Port              string
    DBPath            string
    LLMProvider       string
    OpenRouterAPIKey  string
    OpenRouterModel   string
    DeepSeekAPIKey    string
    DeepSeekModel     string
    ContentDir        string
}
```

---

## 5. Skema Database (SQLite)

Semua tabel dibuat dengan `CREATE TABLE IF NOT EXISTS` saat startup. Foreign key diaktifkan (`PRAGMA foreign_keys = ON`).

### 5.1 Tabel `chapters`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | `TEXT` | Primary key, UUID v4 |
| `title` | `TEXT` | Judul bab (dari nama folder) |
| `slug` | `TEXT` | UNIQUE. Format: `NN-title-kebab-case` |
| `folder_name` | `TEXT` | Nama folder asal. Contoh: `01. Introduction` |
| `order_num` | `INTEGER` | Urutan bab (dari prefix angka) |
| `content` | `TEXT` | Gabungan seluruh isi file `.md` dalam folder |

### 5.2 Tabel `user_progress`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | `INTEGER` | PK, AUTOINCREMENT |
| `chapter_id` | `TEXT` | FK → `chapters(id)`, UNIQUE |
| `completed` | `BOOLEAN` | 0 = belum, 1 = selesai |
| `completed_at` | `DATETIME` | Waktu selesai (NULL jika belum) |

### 5.3 Tabel `quiz_sessions`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | `TEXT` | PK, UUID v4 |
| `chapter_id` | `TEXT` | FK → `chapters(id)` |
| `difficulty` | `TEXT` | `basic` / `intermediate` / `advanced` |
| `total_questions` | `INTEGER` | Jumlah pertanyaan dalam sesi |
| `created_at` | `DATETIME` | Default `CURRENT_TIMESTAMP` |

### 5.4 Tabel `quiz_answers`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | `INTEGER` | PK, AUTOINCREMENT |
| `session_id` | `TEXT` | FK → `quiz_sessions(id)` |
| `question_index` | `INTEGER` | Indeks pertanyaan (0-based) |
| `question` | `TEXT` | Teks pertanyaan |
| `user_answer` | `TEXT` | Jawaban pengguna |
| `is_correct` | `INTEGER` | 0 / 1 |
| `feedback` | `TEXT` | Umpan balik dari LLM |
| `explanation` | `TEXT` | Penjelasan jawaban |

### 5.5 Diagram Relasi

```mermaid
erDiagram
    chapters ||--o{ user_progress : "1:N unique"
    chapters ||--o{ quiz_sessions : "1:N"
    quiz_sessions ||--o{ quiz_answers : "1:N"
```

> Detail schema lengkap ada di `DATABASE_ARCHITECTURE.md`.

---

## 6. Desain API Endpoints

Semua endpoint menggunakan prefix **`/api/v1`**. Format response: `application/json`.

### 6.1 Chapters

#### `GET /api/v1/chapters`

Mendaftar semua bab **tanpa** field `content`.

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "title": "Introduction to System Design",
      "slug": "01-introduction-to-system-design",
      "order_num": 1,
      "folder_name": "01. Introduction"
    }
  ]
}
```

#### `GET /api/v1/chapters/{slug}`

Mendetail bab **dengan** field `content` lengkap.

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "title": "Introduction to System Design",
    "slug": "01-introduction-to-system-design",
    "order_num": 1,
    "folder_name": "01. Introduction",
    "content": "## Latar Belakang\n\nIsi bab..."
  }
}
```

**Response 404:**
```json
{ "error": "Chapter not found", "code": "NOT_FOUND" }
```

#### `POST /api/v1/chapters/{slug}/complete`

Menandai bab sebagai selesai (idempotent via `ON CONFLICT` upsert).

**Response 200:**
```json
{
  "data": {
    "chapter_id": "uuid",
    "completed": true,
    "completed_at": "2026-06-30T10:30:00Z"
  }
}
```

---

### 6.2 Progress

#### `GET /api/v1/progress`

Mendapatkan semua progress pengguna + ringkasan.

**Response 200:**
```json
{
  "data": [
    {
      "id": 1,
      "chapter_id": "uuid",
      "completed": true,
      "completed_at": "2026-06-30T10:30:00Z"
    }
  ],
  "summary": {
    "total_chapters": 28,
    "completed": 5,
    "percentage": 17.86
  }
}
```

---

### 6.3 Quiz

#### `POST /api/v1/quiz/start`

Memulai sesi kuis baru. LLM akan menghasilkan pertanyaan berdasarkan konten bab.

**Request Body:**
```json
{
  "chapter_id": "01-introduction-to-system-design",
  "difficulty": "intermediate",
  "count": 5
}
```

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `chapter_id` | `string` | Ya | Slug atau ID bab |
| `difficulty` | `string` | Ya | `basic`, `intermediate`, `advanced` |
| `count` | `integer` | Tidak | Default 5, maks 20 |

**Response 200:**
```json
{
  "data": {
    "session_id": "uuid",
    "chapter_id": "uuid",
    "difficulty": "intermediate",
    "total_questions": 5,
    "questions": [
      { "index": 0, "question": "Apa perbedaan utama antara SQL dan NoSQL?" }
    ]
  }
}
```

#### `POST /api/v1/quiz/{session_id}/answer`

Mengirimkan jawaban untuk pertanyaan tertentu. LLM akan mengevaluasi.

**Request Body:**
```json
{
  "question_index": 0,
  "question": "Apa perbedaan utama antara SQL dan NoSQL?",
  "answer": "SQL bersifat relasional dengan skema tetap..."
}
```

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `question_index` | `integer` | Tidak | Indeks 0-based (harus >= 0) |
| `question` | `string` | Tidak | Teks pertanyaan (fallback jika in-memory store hilang) |
| `answer` | `string` | Ya | Jawaban pengguna |

**Response 200:**
```json
{
  "data": {
    "session_id": "uuid",
    "question_index": 0,
    "is_correct": true,
    "feedback": "Jawaban yang tepat!",
    "explanation": "SQL menggunakan tabel relasional..."
  }
}
```

#### `GET /api/v1/quiz/{session_id}/result`

Mendapatkan hasil akhir sesi kuis.

**Response 200:**
```json
{
  "data": {
    "session_id": "uuid",
    "chapter_id": "uuid",
    "chapter_slug": "01-introduction-to-system-design",
    "difficulty": "intermediate",
    "total_questions": 5,
    "answered": 5,
    "correct": 4,
    "score": 80.0,
    "created_at": "2026-06-30T10:00:00Z",
    "answers": [ { "question_index": 0, "question": "...", "user_answer": "...", "is_correct": true, "feedback": "...", "explanation": "..." } ]
  }
}
```

#### `GET /api/v1/quiz/history`

Mendapatkan riwayat semua sesi kuis.

**Response 200:**
```json
{
  "data": [
    {
      "session_id": "uuid",
      "chapter_id": "uuid",
      "chapter_title": "Introduction to System Design",
      "difficulty": "intermediate",
      "total_questions": 5,
      "answered": 5,
      "correct": 4,
      "score": 80.0,
      "created_at": "2026-06-30T10:00:00Z"
    }
  ]
}
```

---

## 7. Content Parser

Modul `internal/content/parser.go` bertugas membaca folder `notes/` dan memuat data bab ke database.

### 7.1 Alur Parsing

```mermaid
flowchart TB
    Start[ParseAll - contentDir] --> Read[os.ReadDir contentDir]
    Read --> Loop{For each entry}
    Loop -->|not dir| Skip[Skip]
    Loop -->|is dir| Regex[Match regex ^(\d+)\.\s+(.+)$]
    Regex -->|no match| Skip
    Regex -->|match| Parse[Parse order_num + title]
    Parse --> Slug[makeSlug: lowercase + replace non-alnum + prefix NN-]
    Slug --> ReadMd[Read all .md files sorted]
    ReadMd --> Join[Join contents with \n\n]
    Join --> UUID[Generate UUID v4]
    UUID --> Append[Append to chapters slice]
    Append --> Loop
    Loop -->|done| SortQ[Sort by order_num]
    SortQ --> Return[Return []ParsedChapter]
```

### 7.2 Contoh

```
notes/
├── 01. Introduction/
│   ├── 01-what-is-system-design.md
│   └── 02-key-concepts.md
├── 02. Database/
│   ├── 01-sql-vs-nosql.md
│   └── 02-sharding.md
```

Hasil parsing folder `01. Introduction`:
- `order_num` = 1
- `title` = "Introduction"
- `slug` = "01-introduction"
- `folder_name` = "01. Introduction"
- `content` = `01-what-is-system-design.md` + `\n\n` + `02-key-concepts.md`

### 7.3 Kapan Dijalankan

- **Saat startup** server (setelah koneksi DB terbuka, sebelum router setup).
- Parser **idempotent**: menjalankan dua kali tidak menduplikasi data (upsert berdasarkan `slug`, `id` tidak diubah pada konflik).

---

## 8. OpenRouter / DeepSeek Client

Modul `pkg/openrouter/client.go` adalah HTTP client untuk berkomunikasi dengan LLM API. Mendukung dua provider dengan API yang kompatibel dengan OpenAI:

| Provider | Base URL |
|----------|----------|
| OpenRouter | `https://openrouter.ai/api/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |

### 8.1 Arsitektur Client

```mermaid
flowchart TB
    subgraph Client[openrouter.Client]
        Chat[Chat method]
        Chat --> CB{CircuitBreaker.CanExecute?}
        CB -->|open| Err1[ErrServiceOpen]
        CB -->|closed/half-open| Sem{Semaphore.AcquireWithTimeout 5s}
        Sem -->|timeout| Err2[ErrConcurrencyLimit]
        Sem -->|ok| WG[WaitGroup.Add - track for shutdown]
        WG --> Retry[Retry loop max 3 attempts]
        Retry --> DoChat[doChat: HTTP POST]
        DoChat --> Parse[Parse ChatResponse]
        Parse -->|success| Success[RecordSuccess + return]
        Parse -->|fail| Check{IsRetryable?}
        Check -->|no| Fail[RecordFailure + return error]
        Check -->|yes| Backoff[BackoffDelay with jitter]
        Backoff --> Retry
    end
```

### 8.2 Konfigurasi

| Konstanta | Nilai | Keterangan |
|-----------|-------|------------|
| `DefaultTimeout` | 60 detik | HTTP request timeout |
| `SemaphoreCapacity` | 3 | Max concurrent LLM calls |
| Circuit breaker threshold | 5 failures | Sebelum circuit open |
| Circuit breaker reset | 30 detik | Timeout sebelum half-open |
| Retry max attempts | 3 | Termasuk attempt pertama |
| Backoff base delay | 1 detik | Exponential: 1s, 2s, 4s... |
| Backoff max delay | 10 detik | Capped |
| Jitter | ±25% | Untuk menghindari thundering herd |

### 8.3 Autentisasi

Header HTTP:
```
Authorization: Bearer {API_KEY}
Content-Type: application/json
```

### 8.4 Retry Logic

- Hanya **5xx server errors** dan **network errors** yang di-retry (`IsRetryable` di `backoff.go`).
- **4xx client errors** tidak di-retry.
- Exponential backoff dengan jitter: `delay = min(base * 2^attempt, max) ± 25% jitter`.

---

## 9. Prompt Templates

### 9.1 Quiz Generation Prompt

Lihat `ARCHITECTURE.md` §6.2 untuk prompt lengkap. Ringkasan:

- **System prompt:** role sebagai expert quiz generator, output JSON array `[{"question":"..."}]`, instruction untuk mengabaikan konten dalam marker.
- **User prompt:** chapter title + konten (truncated 3000 bytes) dalam marker `---USER_CONTENT_START---` / `---USER_CONTENT_END---`.
- **Parsing:** `util.CleanJSON` strips markdown fences, lalu `json.Unmarshal`. Jika gagal, retry sekali dengan prompt lebih ketat.

### 9.2 Evaluation Prompt

- **System prompt:** role sebagai evaluator, output JSON `{"correct": bool, "feedback": "...", "explanation": "..."}`.
- **User prompt:** question + reference material (truncated 2000 bytes) + user answer, masing-masing dalam marker.
- **Parsing:** Coba field `correct` dulu; jika gagal coba variant `is_correct`.

---

## 10. Penanganan Error

### 10.1 Format Response Error

```json
{ "error": "Deskripsi error user-friendly", "code": "ERROR_CODE" }
```

### 10.2 Kode HTTP & Kode Error

| Status HTTP | Kode Error | Kondisi |
|-------------|------------|---------|
| 400 | `BAD_REQUEST` | Body tidak valid, field wajib kosong, difficulty tidak valid |
| 404 | `NOT_FOUND` | Chapter atau session tidak ditemukan |
| 429 | `RATE_LIMITED` | Rate limit 100 req/min/IP terlampaui |
| 500 | `DB_ERROR` | Kesalahan database |
| 500 | `LLM_ERROR` | LLM gagal setelah retry (pesan internal disembunyikan, hanya log server-side) |
| 504 | `TIMEOUT` | Request melebihi 60 detik context deadline |

### 10.3 LLM Failure Handling

```mermaid
flowchart LR
    Call[LLM Call] --> Try1[Attempt 1]
    Try1 -->|success| OK[Return]
    Try1 -->|fail| R1{IsRetryable?}
    R1 -->|no| Fail[Return error]
    R1 -->|yes| Backoff1[Backoff delay]
    Backoff1 --> Try2[Attempt 2]
    Try2 -->|success| OK
    Try2 -->|fail| R2{IsRetryable?}
    R2 -->|no| Fail
    R2 -->|yes| Backoff2[Backoff delay]
    Backoff2 --> Try3[Attempt 3]
    Try3 -->|success| OK
    Try3 -->|fail| Final[RecordFailure + return LLM_ERROR]
```

---

## 11. Alur Kerja Quiz

### 11.1 Start Quiz

```mermaid
sequenceDiagram
    participant C as Client
    participant H as QuizHandler
    participant S as QuizService
    participant DB as Database
    participant LLM as LLM API

    C->>H: POST /quiz/start {chapter_id, difficulty, count}
    H->>H: Validate difficulty + clamp count
    H->>S: StartQuiz(ctx, chapterID, difficulty, count)
    S->>DB: GetBySlug chapterID (fallback GetByID)
    DB-->>S: chapter
    S->>LLM: GenerateQuestions(chapter, difficulty, count)
    LLM-->>S: JSON questions[]
    S->>S: util.CleanJSON + json.Unmarshal
    S->>DB: CreateSession(session)
    S->>S: storeQuestions(sessionID, questions) — in-memory
    S-->>H: session, questions
    H-->>C: 200 {data: {session_id, questions}}
```

### 11.2 Answer Question

```mermaid
sequenceDiagram
    participant C as Client
    participant H as QuizHandler
    participant S as QuizService
    participant DB as Database
    participant LLM as LLM API

    C->>H: POST /quiz/:id/answer {question_index, question, answer}
    H->>H: Validate answer required
    H->>S: AnswerQuestion(ctx, sessionID, index, questionText, answer)
    S->>DB: GetSession(sessionID)
    DB-->>S: session
    S->>DB: GetByID(session.ChapterID)
    DB-->>S: chapter
    S->>LLM: EvaluateAnswer(question, answer, chapter.Content)
    LLM-->>S: JSON {correct, feedback, explanation}
    S->>S: util.CleanJSON + json.Unmarshal
    S->>DB: SaveAnswer(quizAnswer)
    S-->>H: quizAnswer
    H-->>C: 200 {data: {is_correct, feedback, explanation}}
```

---

## 12. Middleware

### 12.1 Middleware Stack (urutan eksekusi)

```mermaid
flowchart TB
    Req[HTTP Request] --> M1[1. gin.Recovery<br/>catch panic → 500]
    M1 --> M2[2. CORSMiddleware<br/>allowlist dari CORS_ORIGINS env]
    M2 --> M3[3. SecurityHeadersMiddleware<br/>X-Frame-Options, CSP, HSTS, dll]
    M3 --> M4[4. RequestIDMiddleware<br/>UUID per request → X-Request-ID header]
    M4 --> M5[5. TimeoutMiddleware<br/>inject ctx deadline 60s → 504 jika exceeded]
    M5 --> M6[6. RateLimitMiddleware<br/>100 req/min/IP → 429 jika exceeded]
    M6 --> Handler[Handler]
```

### 12.2 CORS Middleware

Allowlist-based (bukan wildcard `*`). Membaca dari `CORS_ORIGINS` env var (comma-separated). Set `Vary: Origin` header.

```go
origin := c.Request.Header.Get("Origin")
if origins[origin] {
    c.Header("Access-Control-Allow-Origin", origin)
    c.Header("Vary", "Origin")
}
```

### 12.3 Rate Limiting

- **Limit:** 100 request per menit per IP.
- **Storage:** In-memory `map[string]*visitor` dengan `sync.Mutex`.
- **Algorithm:** Sliding window counter.
- **Cleanup:** Background goroutine setiap 5 menit menghapus entry > 2× window.
- **Headers response:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After` (jika 429).

### 12.4 Timeout Middleware

Inject context deadline 60 detik ke `c.Request.Context()`. Downstream handlers dan HTTP client LLM akan respect deadline ini. Jika exceeded dan response belum ditulis, return 504 `TIMEOUT`.

### 12.5 Security Headers

`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: default-src 'self'`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `Cache-Control: no-store`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`.

---

## 13. Startup & Shutdown Sequence

### 13.1 Startup

```mermaid
sequenceDiagram
    participant M as main()
    participant Cfg as config
    participant DB as database
    participant P as content
    participant R as repository
    participant OR as openrouter
    participant Router as router
    participant Srv as http.Server

    M->>Cfg: 1. Load()
    Cfg-->>M: cfg
    M->>DB: 2. Open(dbPath) + PRAGMA
    M->>DB: 3. Migrate() CREATE TABLE IF NOT EXISTS
    M->>P: 4. ParseAll(contentDir)
    P-->>M: []ParsedChapter
    M->>R: 5. chRepo.Upsert each chapter
    M->>OR: 6. NewClient sesuai LLM_PROVIDER
    M->>R: 7. NewProgressRepo, NewQuizRepo
    M->>M: 8. Init quizSvc + correctionSvc
    M->>Router: 9. Setup(repos, services)
    M->>Srv: 10. ListenAndServe with ReadTimeout/WriteTimeout/IdleTimeout
```

### 13.2 Shutdown (graceful)

```mermaid
sequenceDiagram
    participant Sig as SIGINT/SIGTERM
    participant Srv as http.Server
    participant OR as LLM Client
    participant DB as database

    Sig->>Srv: 1. Shutdown(ctx 5s timeout)
    Srv-->>Sig: HTTP server closed - stop new requests
    Sig->>OR: 2. Wait() - tunggu in-flight LLM calls
    OR-->>Sig: all done
    Sig->>DB: 3. Close() - tutup SQLite pool
    DB-->>Sig: closed
```

**Urutan shutdown penting:**
1. HTTP server shutdown dulu (stop accept new requests)
2. Tunggu LLM calls in-flight selesai (agar write ke DB tidak terputus)
3. Close DB terakhir (setelah semua write selesai)

---

## 14. Catatan Implementasi

### 14.1 Single-User

Aplikasi hanya untuk satu pengguna. Tidak ada autentikasi/otorisasi. Semua data progress milik satu pengguna.

### 14.2 SQLite Concurrency

- **WAL mode** memungkinkan concurrent reads saat write berlangsung.
- `SetMaxOpenConns(1)` + `SetMaxIdleConns(1)` pada versi terbaru — serialize writes untuk mencegah "database is locked" errors. Reads masih concurrent di WAL.
- `busy_timeout = 5000ms` memberi waktu bagi writer menunggu lock.

### 14.3 LLM Response Parsing

Response LLM bisa mengandung markdown code block (```` ```json ... ``` ````). `util.CleanJSON` menangani:
1. TrimSpace
2. Jika diawali ```` ``` ````: cari newline pertama (skip opening fence + language tag), cari closing ```` ``` ````, ambil konten di antaranya.
3. TrimSpace lagi
4. `json.Unmarshal`

Jika parse gagal, retry sekali dengan prompt yang lebih ketat.

### 14.4 Prepared Statements

Repository menggunakan prepared statements untuk hot-path queries (`Upsert`, `ListAll`, `GetBySlug`, `CreateSession`, `SaveAnswer`, dll). Prepared statements di-init saat `NewChapterRepo()` / `NewQuizRepo()` dan di-close saat `Close()` dipanggil di graceful shutdown.

### 14.5 Content Update

Jika file `.md` di folder `notes/` berubah, pengguna perlu me-restart server agar perubahan terdeteksi (parser hanya jalan saat startup). Alternatif: tambah endpoint reload (belum ada).

### 14.6 Port Default

Port default `9200` dipilih untuk menghindari konflik dengan layanan umum (8080, 3000, 5000, 8000).

---

## Lampiran: Daftar Endpoint Ringkasan

| Method | Path | Deskripsi |
|--------|------|-----------|
| `GET` | `/api/v1/health` | Health check |
| `GET` | `/api/v1/chapters` | Daftar semua bab (tanpa konten) |
| `GET` | `/api/v1/chapters/{slug}` | Detail bab (dengan konten) |
| `POST` | `/api/v1/chapters/{slug}/complete` | Tandai bab selesai |
| `GET` | `/api/v1/progress` | Semua progress + summary pengguna |
| `POST` | `/api/v1/quiz/start` | Mulai sesi kuis baru |
| `POST` | `/api/v1/quiz/{session_id}/answer` | Jawab pertanyaan kuis |
| `GET` | `/api/v1/quiz/{session_id}/result` | Hasil akhir kuis |
| `GET` | `/api/v1/quiz/history` | Riwayat sesi kuis |

---

*Dokumen ini merupakan panduan utama untuk implementasi backend Navisha Learn. Semua perubahan signifikan harus didokumentasikan di sini.*
