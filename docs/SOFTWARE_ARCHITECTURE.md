# Software Architecture — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026

---

## 1. Overview

Navisha Learn adalah aplikasi monolith lokal dengan arsitektur client-server yang berjalan di satu mesin Windows 10 (single-user, tanpa autentikasi). Aplikasi ini menyajikan **37 bab** dari 2 buku:

| Book | Chapters | Source |
|------|----------|--------|
| System Design Interview (Alex Xu) | 28 | `notes/` |
| Designing Data-Intensive Applications (Martin Kleppmann) | 9 | `notes/ddia/` |

```mermaid
flowchart TB
    subgraph Local["Windows 10 (Local)"]
        subgraph FE["Next.js 16 — port 3000"]
            UI["React 19 / TypeScript\nPages: / /chapters /quiz /correction"]
            FEStore["Zustand Stores\n(chapterStore, progressStore, quizStore, uiStore)"]
        end
        subgraph BE["Go Backend — port 9200"]
            Gin["Gin + REST API\n13 endpoints"]
            SQLite["SQLite DB (WAL)\n5 tables, 7 indexes"]
            Notes["notes/ + notes/ddia/\n(Markdown files)"]
            MemStore["In-Memory Store\n(question texts + circuit breaker state)"]
        end
        FE <-->|HTTP/JSON| Gin
        Gin --> SQLite
        Gin --> MemStore
        Gin --> Notes
    end
    Gin -.->|HTTPS| LLM["LLM API (External):<br/>OpenRouter atau DeepSeek"]
```

---

## 2. Backend Architecture

### 2.1 Directory Structure

```mermaid
flowchart TB
    root[backend/]
    root --> cmd[cmd/server/main.go<br/>Entrypoint + graceful shutdown]
    root --> internal
    root --> pkg[pkg/openrouter/]
    root --> env[go.mod, .env, .env.example]

    internal --> config[config/config.go]
    internal --> content[content/parser.go]
    internal --> database[database/db.go]
    internal --> handlers[handlers/]
    internal --> middleware[middleware/]
    internal --> models[models/]
    internal --> quiz[quiz/]
    internal --> correction[correction/]
    internal --> repository[repository/]
    internal --> router[router/router.go]
    internal --> util[util/json.go]

    pkg --> client[client.go - LLM HTTP client]
    pkg --> circuit[circuit.go - CircuitBreaker]
    pkg --> backoff[backoff.go - retry logic]
    pkg --> semaphore[semaphore.go - concurrency limiter]
```

### 2.2 Layer Architecture

```mermaid
flowchart TB
    Req[HTTP Request]
    Req --> MW[Middleware Stack]
    MW --> H[Handlers Layer]
    H --> S[Service Layer]
    S --> Repo[Repository Layer]
    S --> LLM[LLM Client]
    Repo --> DB[(SQLite)]
    LLM -.->|HTTPS| Ext[External LLM API]

    subgraph MW_Stack["Middleware Stack (urutan)"]
        M1[1. gin.Recovery]
        M2[2. CORS - allowlist]
        M3[3. SecurityHeaders]
        M4[4. RequestID]
        M5[5. Logging]
        M6[6. Timeout 80s]
        M7[7. RateLimit 100/min]
        M1 --> M2 --> M3 --> M4 --> M5 --> M6 --> M7
    end
```

### 2.3 Middleware Stack (urutan eksekusi)

| # | Middleware | Fungsi |
|---|-----------|--------|
| 1 | `gin.Recovery()` | Catch panic, return 500 |
| 2 | `CORSMiddleware` | Allowlist origin dari `CORS_ORIGINS` env |
| 3 | `SecurityHeadersMiddleware` | X-Frame-Options, CSP, HSTS, Cache-Control, Permissions-Policy |
| 4 | `RequestIDMiddleware` | UUID per request → header `X-Request-ID` + post-request log |
| 5 | `LoggingMiddleware` | `gin.LoggerWithFormatter` — ClientIP, timestamp (RFC1123), method, path, proto, status, latency |
| 6 | `TimeoutMiddleware` | Inject context deadline **80s** → 504 jika exceeded (cek `!c.Writer.Written()`) |
| 7 | `RateLimitMiddleware` | 100 req/menit per IP, in-memory `sync.Mutex` sliding window |

### 2.4 LLM Client Architecture

```mermaid
flowchart TB
    subgraph Client[openrouter.Client]
        Chat[Chat method]
        Chat --> CB{CircuitBreaker<br/>CanExecute?}
        CB -->|open| Err1[ErrServiceOpen]
        CB -->|closed/half-open| Sem{Semaphore<br/>AcquireWithTimeout 5s<br/>max 3 concurrent}
        Sem -->|timeout| Err2[ErrConcurrencyLimit]
        Sem -->|ok| WG[WaitGroup.Add<br/>track for graceful shutdown]
        WG --> Retry[Retry loop<br/>max 3 attempts]
        Retry --> DoChat[doChat: HTTP POST]
        DoChat --> Success{Response ok?}
        Success -->|yes| OK[RecordSuccess<br/>return content]
        Success -->|no| Check{IsRetryable?<br/>5xx atau network error}
        Check -->|no| Fail[RecordFailure<br/>return error]
        Check -->|yes| Backoff[BackoffDelay<br/>exponential + jitter]
        Backoff --> Retry
    end

    subgraph Providers["Providers - OpenAI-compatible API"]
        OR[OpenRouter<br/>openrouter.ai/api/v1]
        DS[DeepSeek<br/>api.deepseek.com/v1]
    end

    DoChat -.-> OR
    DoChat -.-> DS
```

### 2.5 Circuit Breaker State Machine

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN: 5 failures terkumpul
    OPEN --> HALF_OPEN: 30 detik berlalu sejak failure terakhir
    HALF_OPEN --> CLOSED: 1 request trial sukses → reset failureCount
    HALF_OPEN --> OPEN: trial gagal
    OPEN --> [*]: service shutdown
```

### 2.6 In-Memory Question Store

Quiz service mempertahankan in-memory map untuk teks pertanyaan:

```go
var (
    questionStore   = make(map[string][]string)  // sessionID → []questionText
    questionStoreMu sync.RWMutex
)
```

**Lifecycle:**
- `storeQuestions(sessionID, questions)` — dipanggil setelah generate di `StartQuiz`
- `getQuestionFromStore(sessionID, index)` — dipanggil saat `AnswerQuestion` (fallback jika client tak kirim `question` di body)
- `deleteQuestionStore(sessionID)` — dipanggil setelah `GetResult` diambil

**Caveat:** Jika server di-restart, store hilang. Client harus mengirim `question` text dalam request body `POST /quiz/:id/answer` sebagai fallback.

---

## 3. Frontend Architecture

### 3.1 Directory Structure

```mermaid
flowchart TB
    root[web/src/]
    root --> app[app/<br/>Next.js App Router]
    root --> comp[components/]
    root --> hooks[hooks/]
    root --> lib[lib/api.ts]
    root --> store[store/]
    root --> types[types/index.ts]

    app --> layout[layout.tsx - root layout]
    app --> home[page.tsx - homepage]
    app --> chapters[chapters/]
    app --> quiz[quiz/]

    chapters --> clist[page.tsx - list]
    chapters --> reader["[slug]/page.tsx - reader"]
    quiz --> qsetup[page.tsx - setup]
    quiz --> qsession["[sessionId]/page.tsx"]
    quiz --> qresult["result/[sessionId]/page.tsx"]

    comp --> chaptersC[chapters/ - 4 files]
    comp --> quizC[quiz/ - 5 files]
    comp --> sharedC[shared/ - 7 files]

    store --> cs[chapterStore.ts - localStorage]
    store --> ps[progressStore.ts - localStorage]
    store --> qs[quizStore.ts - sessionStorage]
    store --> us[uiStore.ts - ephemeral]
```

### 3.2 Routing

| Route | Halaman | Component Type |
|-------|---------|----------------|
| `/` | Homepage hero | Server Component |
| `/chapters` | Chapter list | Server Component (wrapper) + Client Component (ChapterList) |
| `/chapters/[slug]` | Chapter reader | Async Server Component |
| `/quiz` | Quiz setup | Server Component (wrapper) + Client Component (QuizSetup) |
| `/quiz/[sessionId]` | Active quiz session | Client Component |
| `/quiz/result/[sessionId]` | Quiz result | Client Component |
| `/correction` | **English text correction** | **Client Component** |
| `/correction/history` | **Correction history** | **Client Component** |

> **New in v3.0:** 2 new pages — `/correction` untuk koreksi teks, `/correction/history` untuk riwayat koreksi.

### 3.3 State Management

```mermaid
flowchart TB
    subgraph Persisted["Persisted (localStorage)"]
        CS[chapterStore.ts<br/>completedChapters Set<br/>readingProgress]
        PS[progressStore.ts<br/>progress, isLoading, error]
    end
    subgraph Session["Persisted (sessionStorage)"]
        QS[quizStore.ts<br/>phase, sessionId, questions, answers<br/>TTL: 1 hour]
    end
    subgraph Ephemeral["Ephemeral (in-memory)"]
        US[uiStore.ts<br/>sidebarOpen, theme, toasts]
    end

    CS -->|fetchChapters / markChapterComplete| API[lib/api.ts - fetch]
    PS -->|fetchProgress| API
    QS -->|startQuiz / submitAnswer| API
```

| Store | Persistence | Key Fields |
|-------|-------------|------------|
| `chapterStore` | `localStorage: "navisha-chapter-storage"` | `chapters`, `completedChapters` (Set), `readingProgress`, `isLoading`, `error` |
| `progressStore` | `localStorage: "navisha-progress-storage"` | `progress`, `isLoading`, `error` |
| `quizStore` | `sessionStorage: "navisha_quiz_state"` (TTL 1 jam) | `phase`, `sessionId`, `questions`, `answers`, `feedbacks`, `currentIndex` |
| `uiStore` | tidak di-persist | `sidebarOpen`, `theme`, `toasts` |

---

## 4. Data Architecture

### 4.1 Tables

```mermaid
erDiagram
    chapters ||--o{ user_progress : "1:N unique"
    chapters ||--o{ quiz_sessions : "1:N"
    quiz_sessions ||--o{ quiz_answers : "1:N"

    chapters {
        TEXT id PK "UUID v4"
        TEXT title
        TEXT slug UK
        TEXT folder_name
        INTEGER order_num
        TEXT content
    }
    user_progress {
        INTEGER id PK
        TEXT chapter_id FK "UNIQUE"
        BOOLEAN completed
        DATETIME completed_at
    }
    quiz_sessions {
        TEXT id PK "UUID v4"
        TEXT chapter_id FK
        TEXT difficulty
        INTEGER total_questions
        DATETIME created_at
    }
    quiz_answers {
        INTEGER id PK
        TEXT session_id FK
        INTEGER question_index
        TEXT question
        TEXT user_answer
        INTEGER is_correct
        TEXT feedback
        TEXT explanation
    }
```

### 4.2 Content Storage

File Markdown di `notes/` (sibling dari `backend/`). Dibaca dan di-upsert ke DB saat startup via `content.ParseAll()`. Tidak ada hot-reload — perlu restart server untuk deteksi perubahan file.

---

## 5. Startup & Shutdown Sequence

### 5.1 Startup

```mermaid
sequenceDiagram
    participant M as main()
    participant Cfg as config.Load
    participant DB as database
    participant P as content.ParseAll
    participant Repo as repositories
    participant OR as openrouter.Client
    participant Router as router.Setup
    participant Srv as http.Server

    M->>Cfg: 1. Load env vars + validasi API key
    Cfg-->>M: cfg
    M->>DB: 2. Open(dbPath) + PRAGMA
    M->>DB: 3. Migrate() CREATE TABLE IF NOT EXISTS
    M->>P: 4. ParseAll(contentDir)
    P-->>M: []ParsedChapter
    M->>Repo: 5. chRepo.Upsert each chapter
    M->>OR: 6. NewClient sesuai LLM_PROVIDER
    M->>Repo: 7. NewProgressRepo, NewQuizRepo
    M->>M: 8. Init quizSvc + correctionSvc
    M->>Router: 9. Setup routes + middleware
    M->>Srv: 10. ListenAndServe dengan ReadTimeout/WriteTimeout/IdleTimeout
```

### 5.2 Shutdown (graceful)

```mermaid
sequenceDiagram
    participant Sig as SIGINT/SIGTERM
    participant Srv as http.Server
    participant OR as LLM Client
    participant DB as database

    Sig->>Srv: 1. Shutdown(ctx 5s timeout)
    Srv-->>Sig: HTTP server closed - stop new requests
    Sig->>OR: 2. Wait() tunggu in-flight LLM calls
    OR-->>Sig: all LLM calls selesai
    Sig->>DB: 3. Close() tutup SQLite pool
    DB-->>Sig: closed
```

**Urutan shutdown penting:**
1. HTTP server shutdown dulu (stop accept new requests)
2. Tunggu LLM calls in-flight selesai (agar write ke DB tidak terputus)
3. Close DB terakhir (setelah semua write selesai)

---

## 6. Technology Stack

| Komponen | Teknologi | Catatan |
|----------|-----------|---------|
| Backend language | Go 1.25+ | |
| HTTP framework | Gin v1.12.0 | |
| SQLite driver | `modernc.org/sqlite` v1.53.0 | Pure Go, tanpa CGO |
| Query layer | `database/sql` + prepared statements | Tanpa ORM |
| UUID | `github.com/google/uuid` v1.6.0 | Untuk chapter ID dan session ID |
| Env loading | `github.com/joho/godotenv` v1.5.1 | Untuk load `.env` file |
| LLM providers | OpenRouter, DeepSeek | OpenAI-compatible API, configurable via `LLM_PROVIDER` |
| Frontend | Next.js 16 | App Router |
| UI language | TypeScript | |
| UI library | React 19 | |
| State management | Zustand v5 | dengan `persist` middleware |
| Styling | Tailwind CSS v4 | |
| Markdown rendering | `react-markdown` + `remark-gfm` + `rehype-highlight` + `rehype-sanitize` | |
| HTTP client (frontend) | `fetch` bawaan browser | Tanpa Axios/React Query |

---

## 7. Key Design Decisions

| Keputusan | Pilihan | Alasan |
|-----------|---------|--------|
| Tanpa ORM | `database/sql` + prepared statements | Kontrol penuh query, performa, tanpa overhead ORM |
| Pure Go SQLite driver | `modernc.org/sqlite` | Tanpa CGO, kompilasi cross-platform mudah |
| In-memory question store | `map[string][]string` di service layer | Hindari duplikasi data besar di DB; pertanyaan hanya perlu selama sesi aktif |
| Circuit breaker + semaphore | LLM client wrapper | Lindungi dari LLM API downtime + batasi concurrency (max 3) |
| Server Components first | Next.js App Router | SSR/SSG untuk chapter list, hanya komponen interaktif yang `'use client'` |
| sessionStorage untuk quiz state | Zustand + custom persist function | Survive page reload, auto-expire 1 jam |
| Optimistic updates | `markChapterComplete` di chapterStore | UI responsif, rollback on API fail |
| CORS allowlist | `CORS_ORIGINS` env var | Lebih aman dari wildcard `*` |
| Slug-based chapter URLs | `NN-title-kebab-case` | SEO-friendly, deterministic dari nama folder |
