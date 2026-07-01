# REST API Specification — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026
**Base URL:** `http://localhost:9200/api/v1`

---

## 1. Conventions

- Semua request dan response menggunakan `Content-Type: application/json`
- Semua successful response dibungkus dengan `{\"data\": ...}`
- Error response menggunakan format `{\"error\": \"pesan\", \"code\": \"ERROR_CODE\"}`
- IDs bersifat **UUID string** (bukan integer), contoh: `\"550e8400-e29b-41d4-a716-446655440000\"`
- Timestamps menggunakan format RFC3339
- Rate limit: 100 request/menit per IP. Response 429 jika exceeded

### Response Envelope

```json
// Success
{"data": <payload>}

// Error
{"error": "Human readable message", "code": "MACHINE_CODE"}
```

### Error Codes

| Code | HTTP | Kondisi |
|------|------|---------|
| `BAD_REQUEST` | 400 | Input tidak valid / binding gagal |
| `NOT_FOUND` | 404 | Resource tidak ditemukan |
| `DB_ERROR` | 500 | Kegagalan database |
| `LLM_ERROR` | 500 | LLM gagal generate/evaluate |
| `RATE_LIMITED` | 429 | Rate limit terlampaui |
| `TIMEOUT` | 504 | Request timeout (>80 detik) |

---

## 2. Middleware Stack

Semua endpoint diproses oleh middleware berikut (berurutan):

| Middleware | Fungsi |
|-----------|--------|
| `gin.Recovery()` | Recover dari panic, return 500 |
| `CORSMiddleware` | Allowlist origin dari `CORS_ORIGINS` env, default `http://localhost:3000` |
| `SecurityHeadersMiddleware` | Set X-Content-Type-Options, X-Frame-Options, CSP, dll. |
| `RequestIDMiddleware` | Generate UUID per request, set header `X-Request-ID` |
| `LoggingMiddleware` | `gin.LoggerWithFormatter` — log ClientIP, timestamp (RFC1123), method, path, HTTP proto, status, latency |
| `TimeoutMiddleware` | Cancel context setelah **80 detik**, return 504 |
| `RateLimitMiddleware` | 100 req/menit per IP, return 429 dengan `Retry-After` |

**Response headers yang selalu ada:**
```
X-Request-ID: <uuid>
X-RateLimit-Limit: 100
X-RateLimit-Remaining: <n>
X-RateLimit-Reset: <http-date>
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
```

---

## 3. Health

### GET /health

**Response 200:**
```json
{"data": {"status": "healthy"}}
```

---

## 4. Chapters

### GET /chapters

Mengambil semua bab tanpa konten, diurutkan berdasarkan `order_num`. Sekarang mencakup 37 chapter dari 2 buku (alex-xu + ddia).

**Query params (optional):**
- `book` — filter by book: `alex-xu` atau `ddia`

**Response 200:**
```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Introduction to System Design",
      "slug": "01-introduction-to-system-design",
      "order_num": 1,
      "folder_name": "1. Introduction to System Design",
      "book": "alex-xu"
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "title": "Encoding and Evolution",
      "slug": "01-encoding-and-evolution",
      "order_num": 1,
      "folder_name": "01. Encoding and Evolution/Readme.md",
      "book": "ddia"
    }
  ]
}
```

| Field | Tipe | Keterangan |
|-------|------|------------|
| `id` | string (UUID) | ID bab |
| `title` | string | Judul bab |
| `slug` | string | Format `NN-title-kebab`, contoh `01-introduction-to-system-design` |
| `order_num` | integer | Urutan tampil |
| `folder_name` | string | Nama folder asli di `notes/` |
| `book` | string/null | Book identifier: `alex-xu` atau `ddia` |

---

### GET /chapters/:slug

Mengambil detail satu bab termasuk konten Markdown.

**Path param:** `slug` — contoh: `01-introduction-to-system-design`

**Response 200:**
```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "Introduction to System Design",
    "slug": "01-introduction-to-system-design",
    "folder_name": "1. Introduction to System Design",
    "order_num": 1,
    "book": "alex-xu",
    "content": "# Introduction to System Design\n\n..."
  }
}
```

**Response 404:**
```json
{"error": "Chapter not found", "code": "NOT_FOUND"}
```

---

### POST /chapters/:slug/complete

Tandai bab sebagai selesai (upsert — jika sudah ada, update `completed_at`).

**Path param:** `slug` — slug bab yang ingin ditandai selesai

**Request body:** tidak diperlukan (kosong)

**Response 200:**
```json
{
  "data": {
    "chapter_id": "550e8400-e29b-41d4-a716-446655440000",
    "completed": true,
    "completed_at": "2026-06-30T10:00:00Z"
  }
}
```

**Response 404:**
```json
{"error": "Chapter not found", "code": "NOT_FOUND"}
```

---

## 5. Progress

### GET /progress

Mengambil semua entri progress beserta summary agregat.

**Response 200:**
```json
{
  "data": [
    {
      "id": 1,
      "chapter_id": "550e8400-e29b-41d4-a716-446655440000",
      "completed": true,
      "completed_at": "2026-06-30T10:00:00Z"
    }
  ],
  "summary": {
    "total_chapters": 37,
    "completed": 5,
    "percentage": 13.51
  }
}
```

| Field (summary) | Tipe | Keterangan |
|-----------------|------|------------|
| `total_chapters` | integer | Total bab dari tabel `chapters` |
| `completed` | integer | Jumlah bab dengan `completed = 1` |
| `percentage` | float | `(completed / total_chapters) * 100` |

---

## 6. Quiz

### POST /quiz/start

Membuat sesi kuis baru. LLM digunakan untuk generate pertanyaan berdasarkan konten bab.

**Request body:**
```json
{
  "chapter_id": "01-introduction-to-system-design",
  "difficulty": "intermediate",
  "count": 3
}
```

| Field | Tipe | Required | Keterangan |
|-------|------|----------|------------|
| `chapter_id` | string | Ya | **Slug** bab (bukan UUID), contoh: `01-introduction-to-system-design` |
| `difficulty` | string | Ya | `basic` / `intermediate` / `advanced` |
| `count` | integer | Tidak | Jumlah pertanyaan; default 5, max 20, min 1 |

**Response 200:**
```json
{
  "data": {
    "session_id": "7f3a1b2c-4d5e-6f7g-8h9i-0j1k2l3m4n5o",
    "chapter_id": "550e8400-e29b-41d4-a716-446655440000",
    "difficulty": "intermediate",
    "total_questions": 3,
    "questions": [
      {"index": 0, "question": "Jelaskan perbedaan horizontal scaling dan vertical scaling..."},
      {"index": 1, "question": "Apa itu consistent hashing dan mengapa digunakan?"}
    ]
  }
}
```

**Response 400:**
```json
{"error": "Invalid difficulty. Must be basic, intermediate, or advanced", "code": "BAD_REQUEST"}
```

**Response 500 (after retry exhaustion):**
```json
{"error": "Failed to generate quiz. Please try again.", "code": "LLM_ERROR"}
```

---

### POST /quiz/:session_id/answer

Mengirim jawaban untuk satu pertanyaan. LLM mengevaluasi secara sinkron.

**Request body:**
```json
{
  "question_index": 0,
  "question": "Jelaskan perbedaan horizontal scaling dan vertical scaling...",
  "answer": "Horizontal scaling menambah lebih banyak mesin..."
}
```

| Field | Tipe | Required | Keterangan |
|-------|------|----------|------------|
| `question_index` | integer | Tidak | Index pertanyaan (0-based); default 0 |
| `question` | string | Tidak | Teks pertanyaan (fallback jika in-memory store hilang) |
| `answer` | string | **Ya** | Jawaban teks bebas pengguna |

**Response 200:**
```json
{
  "data": {
    "session_id": "7f3a1b2c-4d5e-6f7g-8h9i-0j1k2l3m4n5o",
    "question_index": 0,
    "is_correct": true,
    "feedback": "Jawaban sudah benar dan mencakup konsep utama.",
    "explanation": "Horizontal scaling (scale out) menambah node baru..."
  }
}
```

**Response 400:**
```json
{"error": "Invalid request body. Field 'answer' is required.", "code": "BAD_REQUEST"}
```

**Response 500:**
```json
{"error": "Failed to evaluate answer", "code": "LLM_ERROR"}
```

---

### GET /quiz/:session_id/result

Mengambil hasil lengkap satu sesi kuis.

**Response 200:**
```json
{
  "data": {
    "session_id": "7f3a1b2c-...",
    "chapter_id": "550e8400-...",
    "chapter_slug": "01-introduction-to-system-design",
    "difficulty": "intermediate",
    "total_questions": 3,
    "answered": 3,
    "correct": 2,
    "score": 66.67,
    "created_at": "2026-06-30T10:00:00Z",
    "answers": [
      {
        "id": 1,
        "session_id": "...",
        "question_index": 0,
        "question": "Jelaskan perbedaan...",
        "user_answer": "Horizontal scaling...",
        "is_correct": true,
        "feedback": "Benar.",
        "explanation": "..."
      }
    ]
  }
}
```

**Response 404:**
```json
{"error": "Quiz session not found", "code": "NOT_FOUND"}
```

---

### GET /quiz/history

Mengambil semua sesi kuis, diurutkan dari terbaru.

**Response 200:**
```json
{
  "data": [
    {
      "session_id": "7f3a1b2c-...",
      "chapter_id": "550e8400-...",
      "chapter_title": "Introduction to System Design",
      "difficulty": "intermediate",
      "total_questions": 3,
      "answered": 3,
      "correct": 2,
      "score": 66.67,
      "created_at": "2026-06-30T10:00:00Z"
    }
  ]
}
```

---

## 7. Correction (New in v3.0)

### POST /correction/correct

Mengoreksi teks bahasa Inggris menggunakan LLM. Hasil disimpan ke `correction_history`.

**Request body:**
```json
{
  "text": "I goes to school yesterday",
  "difficulty": "intermediate",
  "language": "en"
}
```

| Field | Tipe | Required | Keterangan |
|-------|------|----------|------------|
| `text` | string | Ya | Teks bahasa Inggris yang akan dikoreksi |
| `difficulty` | string | Tidak | `basic` / `intermediate` / `advanced`; default `intermediate` |
| `language` | string | Tidak | Bahasa target; default `en` |

**Response 200:**
```json
{
  "data": {
    "corrected": "I went to school yesterday.",
    "overall_score": 85.5,
    "overall_band": "Good",
    "cefr_level": "B2",
    "suggestions": ["Use past tense for past events"],
    "grammar": {"errors": 1, "notes": "Good sentence structure overall"},
    "vocabulary": {"score": 90, "suggestions": []},
    "coherence": {"score": 95, "notes": "Clear and concise"}
  }
}
```

| Field | Tipe | Keterangan |
|-------|------|------------|
| `corrected` | string | Teks terkoreksi |
| `overall_score` | float | Skor 0–100 |
| `overall_band` | string | Band kualitatif: Very Poor / Poor / Fair / Good / Excellent |
| `cefr_level` | string | Level CEFR: A1, A2, B1, B2, C1, C2 |
| `suggestions` | array[string] | Saran perbaikan umum |
| `grammar` | object | Detail grammar: errors count, notes |
| `vocabulary` | object | Detail vocabulary: score 0–100, suggestions |
| `coherence` | object | Detail coherence: score 0–100, notes |

**Response 400:**
```json
{"error": "Field 'text' is required", "code": "BAD_REQUEST"}
```

**Response 500:**
```json
{"error": "Failed to correct text", "code": "LLM_ERROR"}
```

---

### GET /correction/history

Mengambil semua riwayat koreksi, diurutkan dari terbaru.

**Response 200:**
```json
{
  "data": [
    {
      "id": 1,
      "original": "I goes to school yesterday",
      "corrected": "I went to school yesterday.",
      "overall_score": 85.5,
      "difficulty": "intermediate",
      "language": "en",
      "created_at": "2026-07-01T06:00:00Z"
    }
  ]
}
```

**Response 200 (empty):**
```json
{"data": []}
```

---

### DELETE /correction/history/:id

Menghapus satu item riwayat koreksi.

**Path param:** `id` — integer ID dari item history

**Response 200:**
```json
{"data": {"message": "Correction history item deleted"}}
```

**Response 404:**
```json
{"error": "Correction history item not found", "code": "NOT_FOUND"}
```

---

### DELETE /correction/history

Menghapus semua riwayat koreksi.

**Response 200:**
```json
{"data": {"message": "All correction history deleted"}}
```

---

## 8. Complete Route Table

| Method | Path | Handler | Keterangan |
|--------|------|---------|------------|
| GET | `/api/v1/health` | inline | Health check |
| GET | `/api/v1/chapters` | `ChapterHandler.ListChapters` | List semua bab (tanpa content) |
| GET | `/api/v1/chapters/:slug` | `ChapterHandler.GetChapter` | Detail bab + content |
| POST | `/api/v1/chapters/:slug/complete` | `ChapterHandler.MarkComplete` | Tandai bab selesai |
| GET | `/api/v1/progress` | `ProgressHandler.GetProgress` | Progress + summary |
| POST | `/api/v1/quiz/start` | `QuizHandler.StartQuiz` | Generate sesi kuis baru |
| GET | `/api/v1/quiz/history` | `QuizHandler.GetHistory` | Riwayat semua sesi |
| POST | `/api/v1/quiz/:session_id/answer` | `QuizHandler.AnswerQuestion` | Submit + evaluasi jawaban |
| GET | `/api/v1/quiz/:session_id/result` | `QuizHandler.GetResult` | Hasil lengkap sesi |
| **POST** | **`/api/v1/correction/correct`** | **`CorrectionHandler.Correct`** | **Koreksi teks + simpan history** |
| **GET** | **`/api/v1/correction/history`** | **`CorrectionHandler.GetHistory`** | **Riwayat koreksi** |
| **DELETE** | **`/api/v1/correction/history/:id`** | **`CorrectionHandler.DeleteSession`** | **Hapus satu item** |
| **DELETE** | **`/api/v1/correction/history`** | **`CorrectionHandler.DeleteAllHistory`** | **Hapus semua riwayat** |

> **Baris baru (v3.0):** Correction endpoints ditandai **bold**.

---

## 9. CORS Policy

CORS **tidak menggunakan wildcard `*`**. Origin yang diizinkan dibaca dari env var `CORS_ORIGINS` (comma-separated). Default development: `http://localhost:3000`.

```
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

Hanya method `GET`, `POST`, `OPTIONS` yang diizinkan.

---

## 10. Timeout Configuration

| Layer | Timeout | Notes |
|-------|---------|-------|
| Middleware (context) | 80s | Inject deadline via `TimeoutMiddleware` |
| Server WriteTimeout | 100s | Gin HTTP server |
| LLM HTTP client | 90s | `http.Client.Timeout` |
| Per-LLM-call | 50s | Context per individual LLM request |
| Graceful shutdown | 5s | Context for `http.Server.Shutdown` |

> **Perubahan:** Middleware timeout dinaikkan dari 60s ke 80s untuk memberi ruang LLM calls (50s per call + retry).
