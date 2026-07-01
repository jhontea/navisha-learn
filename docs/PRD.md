# Product Requirements Document — Navisha Learn

**Version:** 3.0.0
**Date:** 1 Juli 2026
**Status:** Active

---

## 1. Overview

Navisha Learn adalah aplikasi pembelajaran **System Design** dan **English Writing** berbasis desktop lokal yang berjalan di Windows 10. Aplikasi ini menggabungkan pembacaan materi berbasis Markdown dengan sistem kuis dan koreksi teks yang didukung oleh LLM.

### 1.1 Problem Statement

Materi System Design tersebar di banyak sumber dan sulit dipelajari secara terstruktur. Latihan soal umumnya pilihan ganda yang hanya menguji hafalan. Selain itu, pengembang yang belajar bahasa Inggris untuk dokumentasi teknis tidak memiliki alat latihan menulis yang memberikan koreksi mendetail.

### 1.2 Solution

Aplikasi monorepo lokal dengan backend Go dan frontend Next.js yang:
- Menyajikan materi System Design dari 2 buku: Alex Xu (28 bab) + DDIA Martin Kleppmann (9 bab)
- Menghasilkan pertanyaan kuis open-ended menggunakan LLM berdasarkan konten bab
- Mengevaluasi jawaban dengan penilaian boolean + feedback + penjelasan
- Menyediakan koreksi teks bahasa Inggris dengan skor numerik + detail grammar/vocabulary/coherence
- Melacak progress pembacaan, riwayat kuis, dan riwayat koreksi

---

## 2. Target User

**Single user — pengembang solo yang belajar System Design dan/atau menulis bahasa Inggris secara mandiri di mesin Windows 10 lokal.**

Tidak ada autentikasi, tidak ada multitenancy.

---

## 3. Goals & Non-Goals

### Goals
- Membaca bab-bab materi System Design (Alex Xu + DDIA) dalam antarmuka yang nyaman
- Memulai sesi kuis untuk bab manapun dengan memilih tingkat kesulitan
- LLM menghasilkan pertanyaan open-ended yang relevan dengan konten bab
- LLM mengevaluasi jawaban: `is_correct` (boolean), `feedback`, `explanation`
- Mengoreksi teks bahasa Inggris dengan skor numerik + detail per-aspek
- Progress bab, riwayat kuis, dan riwayat koreksi tersimpan di SQLite lokal

### Non-Goals
- Tidak ada autentikasi atau sistem multi-user
- Tidak ada deployment ke cloud
- Tidak ada soal pilihan ganda
- Tidak ada fitur kolaborasi

---

## 4. Features

### 4.1 Content Management

| ID | Fitur | Prioritas |
|----|-------|-----------|
| C-01 | Parser membaca folder `notes/` dengan pola `NN. Title` saat startup | Must Have |
| C-02 | Slug format: `NN-title-kebab-case` (dua digit prefix) | Must Have |
| C-03 | Semua `.md` dalam folder digabung secara alfabetis | Must Have |
| C-04 | Upsert otomatis ke DB saat startup (`ON CONFLICT slug`) | Must Have |
| C-05 | Buku DDIA (9 bab) dari folder `notes/ddia/` | Nice to Have |
| C-06 | Filter chapters by book (query param `?book=`) | Nice to Have |

### 4.2 Manajemen Bab

| ID | Fitur | Prioritas |
|----|-------|-----------|
| F-01 | Daftar semua bab (slug, order, folder_name, book) | Must Have |
| F-02 | Baca konten bab dalam format Markdown | Must Have |
| F-03 | Tandai bab sebagai selesai via `POST /chapters/:slug/complete` | Must Have |
| F-04 | Progress keseluruhan (selesai / total / persentase) | Must Have |

### 4.3 Sistem Kuis

| ID | Fitur | Prioritas |
|----|-------|-----------|
| Q-01 | Pilih bab + difficulty + count untuk memulai kuis | Must Have |
| Q-02 | LLM generate pertanyaan open-ended (`POST /quiz/start`) | Must Have |
| Q-03 | LLM evaluasi jawaban (`POST /quiz/:id/answer`) | Must Have |
| Q-04 | Hasil sesi (answered, correct, score %) | Must Have |
| Q-05 | Riwayat semua sesi kuis (`GET /quiz/history`) | Must Have |

### 4.4 Koreksi Bahasa Inggris (New in v3.0)

| ID | Fitur | Prioritas |
|----|-------|-----------|
| R-01 | Koreksi teks + skor numerik (0–100) | Must Have |
| R-02 | Detail grammar, vocabulary, coherence | Must Have |
| R-03 | Overall band + CEFR level | Must Have |
| R-04 | Riwayat koreksi (`GET /correction/history`) | Must Have |
| R-05 | Hapus satu item riwayat | Should Have |
| R-06 | Hapus semua riwayat | Should Have |
| R-07 | Halaman `/correction/history` khusus | Nice to Have |
| R-08 | Tombol navigasi "Riwayat" di halaman koreksi | Nice to Have |

### 4.5 LLM Integration

| ID | Fitur | Prioritas |
|----|-------|-----------|
| L-01 | Provider OpenRouter (default: owl-alpha) | Must Have |
| L-02 | Provider DeepSeek | Must Have |
| L-03 | Circuit breaker (5 failures / 30s window) | Must Have |
| L-04 | Retry exponential backoff (max 3 attempts) | Must Have |
| L-05 | Concurrency limit (max 3 simultaneous calls) | Must Have |
| L-06 | Graceful shutdown tunggu in-flight LLM calls | Must Have |
| L-07 | Prompt injection protection (delimiter markers) | Must Have |

---

## 5. User Flows

### 5.1 Membaca Bab
```
Daftar bab (pilih buku: Alex Xu / DDIA) → Klik bab → Baca konten Markdown
  → POST /chapters/:slug/complete → Progress diperbarui
```

### 5.2 Memulai Kuis
```
Form kuis: pilih bab + difficulty + count
  → POST /quiz/start (LLM generate questions)
  → Jawab satu per satu → POST /quiz/:id/answer per pertanyaan (LLM evaluate)
  → GET /quiz/:id/result → Lihat hasil
```

### 5.3 Koreksi Teks
```
Halaman koreksi: tulis teks Inggris
  → POST /correction/correct (LLM koreksi + simpan history)
  → Lihat hasil: corrected text, score, band, detail
  → Buka riwayat → Hapus item jika perlu
```

---

## 6. Technical Constraints

| Constraint | Nilai |
|------------|-------|
| OS | Windows 10 (lokal) |
| Backend port | 9200 |
| Frontend port | 3000 |
| Database | SQLite WAL, `modernc.org/sqlite` (pure Go, no CGO) |
| Request timeout | 80 detik (middleware) |
| LLM timeout | 50 detik per call, 90 detik HTTP client |
| Server WriteTimeout | 100 detik |
| Konten ke LLM (generate) | Maks 3000 karakter |
| Konten ke LLM (evaluate) | Maks 2000 karakter |
| Max concurrent LLM calls | 3 (semaphore) |
| Circuit breaker | 5 kegagalan / 30 detik |
| Rate limit | 100 request/menit per IP |
| CORS | Allowlist, default `http://localhost:3000` |

---

## 7. Content Sources

| Book | Author | Chapters | Content Dir |
|------|--------|----------|-------------|
| System Design Interview | Alex Xu | 28 | `notes/` |
| Designing Data-Intensive Applications | Martin Kleppmann | 9 | `notes/ddia/` |

**Total chapter: 37** (ditambah dari 28 di v2.0)

---

## 8. Scoring Models

### Quiz Scoring (boolean)
| Metrik | Tipe | Keterangan |
|--------|------|------------|
| `is_correct` | boolean | Evaluasi LLM: benar/salah |
| `feedback` | string | Komentar singkat LLM |
| `explanation` | string | Penjelasan mendalam LLM |
| `score` sesi | float % | `(correct / total_questions) * 100` |

### Correction Scoring (numerik)
| Metrik | Tipe | Rentang |
|--------|------|---------|
| `overall_score` | float | 0–100 |
| `overall_band` | string | Very Poor / Poor / Fair / Good / Excellent |
| `cefr_level` | string | A1, A2, B1, B2, C1, C2 |
| `grammar.errors` | integer | Jumlah error grammar |
| `grammar.notes` | string | Catatan grammar |
| `vocabulary.score` | float | 0–100 |
| `coherence.score` | float | 0–100 |

---

## 9. Success Metrics

- Pengguna dapat menyelesaikan satu sesi kuis penuh tanpa error
- Generate pertanyaan berhasil dalam batas timeout 80 detik
- Database tidak corrupt setelah restart
- Semua bab terparsing dengan benar saat startup
- Koreksi teks dengan respons < 50 detik
- Riwayat koreksi dapat diakses dan dihapus

---

## 10. Out of Scope

- Spaced repetition
- Ekspor hasil ke PDF
- Provider LLM tambahan (Anthropic, Gemini, dll.)
- Hot-reload konten tanpa restart
- Grafik progress jangka panjang
- Fitur "batalkan selesai" untuk bab
- Multi-user / autentikasi
