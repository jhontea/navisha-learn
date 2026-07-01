# Functional Specification — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026

---

## 1. Scope

Dokumen ini mendefinisikan perilaku fungsional yang diharapkan dari setiap fitur Navisha Learn, berdasarkan kode aktual yang berjalan.

---

## 2. Content Parsing

### 2.1 Startup Content Load

**Trigger:** Backend distart.

**Proses:**
1. Baca direktori `CONTENT_DIR` (default: `./notes`)
2. Setiap subdirektori dicocokan dengan regex `^(\d+)\.\s+(.+)$`
3. Parsing: `orderNum` dari grup 1, `title` dari grup 2
4. Slug dibuat via `fmt.Sprintf("%02d-%s", orderNum, slugified_title)` — prefix dua digit + kebab-case title
5. UUID baru dibuat untuk setiap bab yang diparsing
6. Semua file `.md` dalam folder diurutkan secara alfabetis, dibaca, digabung dengan `\n\n`
7. Upsert ke tabel `chapters` menggunakan `ON CONFLICT(slug) DO UPDATE`

**Aturan:**
- Subdirektori yang tidak cocok pola dilewati tanpa error
- File non-`.md` diabaikan
- File `.md` diurutkan secara alfanumerik sebelum digabung
- UUID di-generate baru tiap parse, tapi tidak diupdate di DB jika slug sudah ada (ID lama dipertahankan)

---

## 3. Chapter Features

### 3.1 List Chapters

**Endpoint:** `GET /api/v1/chapters`

**Query:** `SELECT id, title, slug, order_num, folder_name FROM chapters ORDER BY order_num`

**Output:** Array `ChapterListItem` — tidak menyertakan `content` untuk efisiensi bandwidth.

### 3.2 Get Chapter Detail

**Endpoint:** `GET /api/v1/chapters/:slug`

**Input:** `slug` path parameter — format `NN-title-kebab-case`

**Output:** `Chapter` lengkap termasuk `content` (Markdown mentah).

**Error:** `404 NOT_FOUND` jika slug tidak ditemukan.

### 3.3 Mark Chapter Complete

**Endpoint:** `POST /api/v1/chapters/:slug/complete`

**Input:** Tidak perlu request body.

**Proses:**
1. Lookup chapter berdasarkan slug
2. Atomic upsert ke `user_progress`:
   ```sql
   INSERT INTO user_progress (chapter_id, completed, completed_at)
   VALUES (?, 1, ?)   -- completed_at = time.Now().UTC() dari Go
   ON CONFLICT(chapter_id) DO UPDATE SET completed=1, completed_at=excluded.completed_at
   ```
3. Return entri progress

**Aturan:**
- Selalu menyetel `completed = 1` — tidak ada operasi "batalkan selesai"
- Jika dipanggil berulang, `completed_at` diperbarui ke waktu terbaru

**Error:** `404 NOT_FOUND` jika slug tidak ditemukan.

### 3.4 Get Progress

**Endpoint:** `GET /api/v1/progress`

**Output:** Array semua entri `user_progress` + objek `summary`:
```json
{
  "data": [...],
  "summary": {
    "total_chapters": 28,
    "completed": 5,
    "percentage": 17.86
  }
}
```

---

## 4. Quiz System

### 4.1 Start Quiz (Generate Questions)

**Endpoint:** `POST /api/v1/quiz/start`

**Input:**
```json
{
  "chapter_id": "01-introduction-to-system-design",
  "difficulty": "intermediate",
  "count": 3
}
```

**Validasi:**
- `chapter_id` wajib — berisi **slug** bab (bukan UUID)
- `difficulty` wajib — `basic`, `intermediate`, atau `advanced`
- `count`: default 5, min 1 (tidak divalidasi minimum), max 20 (dipotong jika lebih)

**Proses:**
1. Lookup chapter dengan `GetBySlug(chapterSlug)`
2. Generator truncate konten ke 3000 karakter: `content[:3000]`
3. Kirim system + user prompt ke LLM:
   - System: instruksi generate `count` pertanyaan format JSON `[{"question": "..."}]`
   - User: judul bab + konten (dimarkup `---USER_CONTENT_START/END---`)
4. Parse respons dengan `util.CleanJSON()` (strip markdown fence)
5. Unmarshal ke `[]QuizQuestion{Index, Question}`
6. Jika parse gagal, retry sekali dengan prompt yang lebih strict
7. Assign index 0-based ke setiap pertanyaan
8. Buat `QuizSession` dengan UUID baru, simpan ke DB
9. Simpan teks pertanyaan ke **in-memory store** (`map[sessionID][]string`)

**Output:**
```json
{
  "data": {
    "session_id": "<uuid>",
    "chapter_id": "<chapter-uuid>",
    "difficulty": "intermediate",
    "total_questions": 3,
    "questions": [
      {"index": 0, "question": "..."},
      {"index": 1, "question": "..."},
      {"index": 2, "question": "..."}
    ]
  }
}
```

**Error:** `500 LLM_ERROR` jika generate gagal setelah retry.

### 4.2 Answer Question (Evaluate)

**Endpoint:** `POST /api/v1/quiz/:session_id/answer`

**Input:**
```json
{
  "question_index": 0,
  "question": "Teks pertanyaan...",
  "answer": "Jawaban pengguna..."
}
```

**Validasi:**
- `answer` wajib diisi
- `question_index` harus >= 0
- `session_id` harus ada di DB

**Proses:**
1. Lookup session di DB
2. Lookup chapter berdasarkan `session.ChapterID`
3. Ambil teks pertanyaan dari in-memory store via `question_index`; jika tidak ada (server restart), gunakan field `question` dari request body
4. Evaluator truncate referensi konten ke 2000 karakter: `ref[:2000]`
5. Kirim system + user prompt evaluasi ke LLM:
   - Output yang diharapkan: `{"correct": true/false, "feedback": "...", "explanation": "..."}`
   - Fallback: coba parse `{"is_correct": ...}` jika `correct` tidak ditemukan
6. Simpan `QuizAnswer` ke DB

**Evaluasi bersifat boolean, bukan skor numerik.**

**Output:**
```json
{
  "data": {
    "session_id": "<uuid>",
    "question_index": 0,
    "is_correct": true,
    "feedback": "Jawaban sudah tepat.",
    "explanation": "Penjelasan lebih lanjut..."
  }
}
```

**Catatan:** Handler hanya mengembalikan field evaluasi (`session_id`, `question_index`, `is_correct`, `feedback`, `explanation`) — bukan seluruh objek `QuizAnswer`. Field `id`, `question`, dan `user_answer` tidak disertakan dalam response.

### 4.3 Get Quiz Result

**Endpoint:** `GET /api/v1/quiz/:session_id/result`

**Proses:**
1. Lookup session di DB
2. Lookup chapter untuk mendapatkan `chapter_slug`
3. Ambil semua answers dari `quiz_answers` untuk sesi ini
4. Hitung: `answered = COUNT(answers)`, `correct = SUM(is_correct)`, `score = (correct/total_questions)*100`

**Output:** `QuizResult` dengan array semua `QuizAnswer`.

**Error:** `404 NOT_FOUND` jika session tidak ada.

### 4.4 Get Quiz History

**Endpoint:** `GET /api/v1/quiz/history`

**Proses:** Query JOIN `quiz_sessions`, `chapters`, `quiz_answers` diurutkan `created_at DESC`.

**Output:** Array `QuizHistoryItem` — summary per sesi tanpa detail jawaban.

---

## 5. Scoring Rules

| Metrik | Cara Hitung |
|--------|-------------|
| `is_correct` per jawaban | Boolean dari LLM (`true`/`false`) |
| `correct` per sesi | `SUM(is_correct)` dari semua jawaban sesi |
| `score` | `(correct / total_questions) * 100` |
| Status sesi selesai | Diturunkan dari `answered == total_questions` (tidak ada kolom status) |

---

## 6. LLM Prompt Specs

### Generator Prompt

```
System:
You are an expert quiz generator for System Design topics.
Output ONLY valid JSON: [{"question": "..."}, ...]
Generate exactly {count} questions. Difficulty: {difficulty}.
User content is marked with ---USER_CONTENT_START--- ... ---USER_CONTENT_END---

User:
Chapter: {title}
---USER_CONTENT_START---
{content[:3000]}
---USER_CONTENT_END---
Generate {count} questions at {difficulty} difficulty level.
```

### Evaluator Prompt

```
System:
You are an expert System Design tutor evaluating a student's answer.
Output ONLY valid JSON: {"correct": true/false, "feedback": "...", "explanation": "..."}
User content is marked with ---USER_CONTENT_START--- ... ---USER_CONTENT_END---

User:
Question: {question}
Reference material:
---USER_CONTENT_START---
{content[:2000]}
---USER_CONTENT_END---
Student's answer:
---USER_CONTENT_START---
{answer}
---USER_CONTENT_END---
```

**Prompt injection protection:** Konten bab dan jawaban pengguna dibungkus dengan marker `---USER_CONTENT_START/END---` dan sistem diinstruksikan untuk tidak mengikuti instruksi di dalamnya.

---

## 7. Difficulty Levels

| Level | Karakteristik |
|-------|---------------|
| `basic` | Definisi, konsep dasar |
| `intermediate` | Perbandingan, trade-off, kapan menggunakan X vs Y |
| `advanced` | Desain end-to-end, failure modes, optimasi |

---

## 8. Error Response Format

```json
{"error": "Pesan yang human-readable", "code": "MACHINE_CODE"}
```

| HTTP | Code | Kondisi |
|------|------|---------|
| 400 | `BAD_REQUEST` | Input tidak valid, field wajib tidak ada |
| 404 | `NOT_FOUND` | Resource tidak ditemukan |
| 429 | `RATE_LIMITED` | 100 req/menit terlampaui |
| 500 | `DB_ERROR` | Kegagalan database |
| 500 | `LLM_ERROR` | LLM gagal generate/evaluate |
| 504 | `TIMEOUT` | Request >60 detik |
