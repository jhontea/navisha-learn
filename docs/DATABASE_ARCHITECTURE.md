# Database Architecture — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026

---

## 1. Overview

Navisha Learn menggunakan **SQLite 3** sebagai database tunggal yang disimpan sebagai file lokal.

| Property | Nilai |
|----------|-------|
| Engine | SQLite 3 |
| Driver Go | `modernc.org/sqlite` (pure Go, tanpa CGO) |
| File path | `./navisha-learn.db` (dapat dikonfigurasi via `DB_PATH`) |
| Journal mode | **WAL** (Write-Ahead Logging) |
| Synchronous | NORMAL |
| Cache size | 20 MB |
| Busy timeout | 5 detik |
| Max open conns | 1 (serialized writes — cegah `database is locked`) |
| Max idle conns | 1 |

> **Perubahan signifikan sejak v2.0:** Penambahan tabel `correction_history`, kolom `book` di `chapters`, dan `MaxOpenConns(1)` untuk mencegah `SQLITE_BUSY` dengan driver modernc.org.

Driver `modernc.org/sqlite` dipilih karena tidak memerlukan CGO, sehingga bisa dikompilasi sebagai pure Go binary tanpa toolchain C.

---

## 2. SQLite PRAGMA Configuration

Dijalankan saat `database.Open()`:

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA cache_size = -20000;    -- 20 MB
PRAGMA temp_store = MEMORY;
PRAGMA mmap_size = 268435456;  -- 256 MB (optional)
PRAGMA busy_timeout = 5000;    -- 5 detik
```

---

## 3. Schema

### 3.1 Tabel `chapters`

Menyimpan semua bab materi yang diparsing dari folder `notes/` (2 sumber: Alex Xu + DDIA Martin Kleppmann).

```sql
CREATE TABLE IF NOT EXISTS chapters (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    slug        TEXT UNIQUE NOT NULL,
    folder_name TEXT NOT NULL,
    order_num   INTEGER NOT NULL,
    content     TEXT,
    book        TEXT
);

-- Index untuk filter book
CREATE INDEX IF NOT EXISTS idx_chapters_book
    ON chapters(book);
```

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | TEXT (UUID v4) | PK, dibuat oleh `github.com/google/uuid` saat parse |
| `slug` | TEXT UNIQUE | Format: `NN-title-kebab-case`, contoh: `01-introduction-to-system-design` |
| `title` | TEXT NOT NULL | Nama bab, diparsing dari nama folder |
| `folder_name` | TEXT NOT NULL | Nama folder asli, contoh: `1. Introduction to System Design` |
| `order_num` | INTEGER NOT NULL | Angka prefix dari nama folder |
| `content` | TEXT (nullable) | Gabungan semua `.md` dalam folder, dipisah `\n\n`. NULL jika folder kosong |
| `book` | TEXT (nullable) | Book identifier: `alex-xu` (System Design Interview) atau `ddia` (Designing Data-Intensive Applications) |

**Upsert logic (`ON CONFLICT(slug) DO UPDATE`):**
- Jika slug sudah ada: update `title`, `folder_name`, `order_num`, `content`, `book`
- `id` tidak ikut diupdate — ID asli dipertahankan

**Book identifiers:**
- `alex-xu` — System Design Interview by Alex Xu (28 chapters)
- `ddia` — Designing Data-Intensive Applications by Martin Kleppmann (9 chapters)
- **Total: 37 chapters**

---

### 3.2 Tabel `user_progress`

Melacak status penyelesaian bab oleh pengguna.

```sql
CREATE TABLE IF NOT EXISTS user_progress (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    chapter_id   TEXT UNIQUE REFERENCES chapters(id),
    completed    BOOLEAN DEFAULT 0,
    completed_at DATETIME
);

-- Redundant but explicit unique index for ON CONFLICT upsert
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_progress_chapter_unique
    ON user_progress(chapter_id);

CREATE INDEX IF NOT EXISTS idx_user_progress_chapter
    ON user_progress(chapter_id);
```

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | INTEGER AUTOINCREMENT | PK internal |
| `chapter_id` | TEXT UNIQUE | FK ke `chapters.id`; UNIQUE dideklarasikan inline di kolom |
| `completed` | BOOLEAN (alias INTEGER) | 0 = belum, 1 = selesai |
| `completed_at` | DATETIME | Timestamp UTC saat ditandai selesai; NULL jika belum |

**Catatan:** `chapter_id` sudah `UNIQUE` secara inline di DDL, sehingga `idx_user_progress_chapter_unique` bersifat redundan — tetapi tetap dibuat oleh migration untuk kejelasan dan kompatibilitas `ON CONFLICT` syntax.

**Upsert (`POST /chapters/:slug/complete`):**
```sql
INSERT INTO user_progress (chapter_id, completed, completed_at)
VALUES (?, 1, ?)
ON CONFLICT(chapter_id) DO UPDATE SET
    completed = 1,
    completed_at = excluded.completed_at
```

---

### 3.3 Tabel `quiz_sessions`

Menyimpan metadata sesi kuis.

```sql
CREATE TABLE IF NOT EXISTS quiz_sessions (
    id              TEXT     PRIMARY KEY,
    chapter_id      TEXT     NOT NULL REFERENCES chapters(id),
    difficulty      TEXT     NOT NULL,
    total_questions INTEGER  NOT NULL DEFAULT 0,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_quiz_sessions_chapter
    ON quiz_sessions(chapter_id);

CREATE INDEX IF NOT EXISTS idx_quiz_sessions_created
    ON quiz_sessions(created_at);
```

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | TEXT (UUID v4) | PK, dibuat saat `StartQuiz` |
| `chapter_id` | TEXT (UUID) | FK ke `chapters.id` |
| `difficulty` | TEXT | `basic` / `intermediate` / `advanced` |
| `total_questions` | INTEGER | Jumlah pertanyaan yang di-generate |
| `created_at` | DATETIME | Waktu sesi dibuat, default `CURRENT_TIMESTAMP` |

---

### 3.4 Tabel `quiz_answers`

Menyimpan setiap jawaban pengguna beserta hasil evaluasi LLM.

```sql
CREATE TABLE IF NOT EXISTS quiz_answers (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id      TEXT    REFERENCES quiz_sessions(id),
    question_index  INTEGER NOT NULL,
    question        TEXT    NOT NULL,
    user_answer     TEXT    NOT NULL,
    is_correct      INTEGER NOT NULL,
    feedback        TEXT,
    explanation     TEXT
);

CREATE INDEX IF NOT EXISTS idx_quiz_answers_session
    ON quiz_answers(session_id);
```

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | INTEGER AUTOINCREMENT | PK internal |
| `session_id` | TEXT (UUID) | FK ke `quiz_sessions.id` |
| `question_index` | INTEGER | Indeks pertanyaan (0-based) |
| `question` | TEXT | Teks pertanyaan dari LLM |
| `user_answer` | TEXT | Jawaban teks bebas pengguna |
| `is_correct` | INTEGER | 0 atau 1 (evaluasi boolean dari LLM) |
| `feedback` | TEXT | Feedback singkat dari LLM |
| `explanation` | TEXT | Penjelasan lebih lanjut dari LLM |

---

### 3.5 Tabel `correction_history`

Menyimpan riwayat koreksi teks bahasa Inggris.

```sql
CREATE TABLE IF NOT EXISTS correction_history (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    original      TEXT    NOT NULL,
    corrected     TEXT    NOT NULL,
    overall_score REAL,
    difficulty    TEXT,
    language      TEXT,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_correction_history_created
    ON correction_history(created_at);
```

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | INTEGER AUTOINCREMENT | PK internal |
| `original` | TEXT | Teks asli yang dikoreksi |
| `corrected` | TEXT | Teks setelah dikoreksi |
| `overall_score` | REAL | Skor keseluruhan (0–100) |
| `difficulty` | TEXT | `basic` / `intermediate` / `advanced` |
| `language` | TEXT | Bahasa target (contoh: `en`) |
| `created_at` | DATETIME | Waktu koreksi, default `CURRENT_TIMESTAMP` |

---

## 4. Entity Relationship Diagram

```mermaid
erDiagram
    chapters ||--o{ user_progress : "1:N (unique chapter_id)"
    chapters ||--o{ quiz_sessions : "1:N"
    quiz_sessions ||--o{ quiz_answers : "1:N"

    chapters {
        TEXT id PK "UUID v4"
        TEXT title
        TEXT slug UK
        TEXT folder_name
        INTEGER order_num
        TEXT content "nullable"
        TEXT book "nullable"
    }

    user_progress {
        INTEGER id PK "AUTOINCREMENT"
        TEXT chapter_id FK "UNIQUE"
        BOOLEAN completed "0/1"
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
        INTEGER id PK "AUTOINCREMENT"
        TEXT session_id FK
        INTEGER question_index
        TEXT question
        TEXT user_answer
        INTEGER is_correct "0/1"
        TEXT feedback
        TEXT explanation
    }

    correction_history {
        INTEGER id PK "AUTOINCREMENT"
        TEXT original
        TEXT corrected
        REAL overall_score
        TEXT difficulty
        TEXT language
        DATETIME created_at
    }
```

---

## 5. Scoring Logic

### Quiz Scoring
Skor dihitung di layer repository (tidak di DB):

```go
if item.Answered > 0 {
    item.Score = float64(item.Correct) / float64(item.TotalQuestions) * 100
}
```

| Input | Keterangan |
|-------|------------|
| `correct` | `SUM(is_correct)` dari `quiz_answers` untuk sesi tersebut |
| `total_questions` | Dari `quiz_sessions.total_questions` |
| `score` | `(correct / total_questions) * 100` |

**Catatan:** `is_correct` adalah boolean (0/1), bukan skor numerik. Evaluasi LLM menghasilkan `{"correct": true/false, "feedback": "...", "explanation": "..."}`.

### Correction Scoring
Koreksi teks menggunakan skor numerik 0–100 dari LLM, ditambah `overall_band` dan `cefr_level`.

---

## 6. In-Memory Question Store

Teks pertanyaan yang di-generate LLM disimpan sementara di memori (bukan di DB):

```go
var (
    questionStore   = make(map[string][]string)  // session_id → []question_text
    questionStoreMu sync.RWMutex
)
```

**Alasan:** Menghindari duplikasi data besar di DB. Jika server restart sebelum semua jawaban disubmit, client harus mengirim `question` text dalam body request.

---

## 7. Migration Strategy

Migrasi dijalankan otomatis saat startup via `database.Migrate()`. Semua statement menggunakan `CREATE TABLE IF NOT EXISTS` dan `CREATE INDEX IF NOT EXISTS`.

Urutan migrasi:
1. `CREATE TABLE chapters`
2. `CREATE TABLE user_progress`
3. `CREATE TABLE quiz_sessions`
4. `CREATE TABLE quiz_answers`
5. `CREATE TABLE correction_history`
6. `CREATE UNIQUE INDEX idx_user_progress_chapter_unique`
7. Performance indexes (6 buah): `idx_user_progress_chapter`, `idx_quiz_answers_session`, `idx_quiz_sessions_chapter`, `idx_quiz_sessions_created`, `idx_chapters_book`, `idx_correction_history_created`
8. `CREATE INDEX idx_chapters_book` (jika belum ada saat kolom `book` ditambahkan ke DB lama)

---

## 8. Index Summary

| Index | Table | Purpose |
|-------|-------|---------|
| `idx_user_progress_chapter_unique` | `user_progress(chapter_id)` | Unique constraint untuk ON CONFLICT upsert |
| `idx_user_progress_chapter` | `user_progress(chapter_id)` | Fast lookup by chapter |
| `idx_quiz_answers_session` | `quiz_answers(session_id)` | Get all answers for a session |
| `idx_quiz_sessions_chapter` | `quiz_sessions(chapter_id)` | Filter sessions by chapter |
| `idx_quiz_sessions_created` | `quiz_sessions(created_at)` | Order history by date |
| `idx_chapters_book` | `chapters(book)` | Filter chapters by book (alex-xu / ddia) |
| `idx_correction_history_created` | `correction_history(created_at)` | Order correction history by date |

---

## 9. Performance Notes

| Setting | Value | Reason |
|---------|-------|--------|
| WAL mode | ON | Allows concurrent reads while writes in progress |
| Max connections | 1 | Serialize writes to prevent `database is locked` errors with `modernc.org/sqlite` |
| Cache | 20 MB | Reduce disk I/O for frequently accessed chapters |
| mmap | 256 MB | Read directly from memory-mapped file (if supported) |
| Indexes | 7 total | All FK columns and frequently-queried columns |
