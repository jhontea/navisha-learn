# Telegram Bot — English Correction for Navisha Learn

**Date:** 2026-07-11
**Status:** Draft

## Problem

Fitur koreksi bahasa Inggris saat ini hanya bisa diakses melalui web (Next.js frontend).
Pengguna ingin bisa mengakses fitur yang sama melalui Telegram bot.

## Solution

Tambahkan Telegram bot sebagai goroutine di server Gin yang sudah ada, menggunakan
`gotgbot/v2` dengan long polling. Bot hanya punya satu command: `/correct`.
Semua logic koreksi di-reuse dari `correction.Service.Correct()` yang sudah ada.

## Components

### 1. Config — `backend/internal/config/config.go`

Tambah field baru:

| Field | Env | Default | Description |
|-------|-----|---------|-------------|
| `TelegramBotToken` | `TELEGRAM_BOT_TOKEN` | `""` | Bot token dari BotFather |
| `TelegramAllowedUsers` | `TELEGRAM_ALLOWED_USERS` | `""` | Comma-separated user IDs, kosong = open |

### 2. Bot Service — `backend/internal/tgbot/bot.go`

Init bot dengan `gotgbot/v2` + long polling.

**Handler `/correct`:**

1. Parse teks dari command payload (setelah `/correct`)
2. Jika payload kosong, reply: "Kirim teks yang ingin dikoreksi, contoh: /correct He go to school"
3. Validasi input: 5-2000 karakter, jika kurang reply error
4. Panggil `correctionSvc.Correct(ctx, text, "id")`
5. Format hasil via formatter
6. Kirim balasan ke chat
7. Jika error (timeout, LLM down, dsb.), reply pesan error yang jelas

**Auth guard:** Semua handler dibungkus dengan ALLOWED_USERS check (sama seperti catatku).

### 3. Formatter — `backend/internal/tgbot/formatter.go`

Format `CorrectionResult` ke HTML (didukung Telegram parse mode):

```
<b>✏️ Koreksi Bahasa Inggris</b>

<b>📊 Skor:</b> {score}/100 ({cefr} — {difficulty})

<b>❌ Sebelum:</b>
{original}

<b>✅ Sesudah:</b>
{corrected}

<b>📝 Ringkasan:</b>
{summary}

<b>📋 Analisis Grammar:</b>
{for each grammar item}
{index}. {issue}
  ❌ {original} → ✅ {corrected}
  📖 {rule}

<b>💡 Tips Vocabulary:</b>
{for each vocab tip}
{index}. {original} → {suggestion}
  💬 {reason}
  📝 {example}
```

**Batasan:** Telegram max 4096 karakter per message.
- Jika total < 4000: kirim 1 message
- Jika > 4000: kirim teks terkoreksi dulu, lalu grammar + vocab split ke message berikutnya
- Jika masih > 4000: kirim sebagai file `.txt`

### 4. Main — `backend/cmd/server/main.go`

Tambah inisialisasi bot setelah correction service dibuat (setelah step 9):

```go
if cfg.TelegramBotToken != "" {
    bot, err := tgbot.New(cfg.TelegramBotToken, cfg.TelegramAllowedUsers, correctionSvc)
    if err != nil {
        log.Printf("WARN: Failed to start Telegram bot: %v", err)
    } else {
        go bot.Start()
        defer bot.Stop()
    }
}
```

Graceful shutdown: bot di-stop sebelum server HTTP shutdown.

## Data Flow

```
User → /correct He go to school
  → bot.go: parse text, auth check
  → correction.Service.Correct() [reuse existing]
    → openrouter.Client.ChatWithMaxTokens() [reuse]
    → parseCorrectionResponse() [reuse]
  → formatter.go: format result ke HTML
  → bot.sendMessage(chatID, formattedHTML, ParseMode: "HTML")
```

## Edge Cases

| Case | Handling |
|------|----------|
| Teks < 5 chars | Reply: "Teks terlalu pendek. Minimal 5 karakter." |
| Teks > 2000 chars | Reply: "Teks terlalu panjang. Maksimal 2000 karakter." |
| LLM timeout (300s) | Reply: "Koreksi gagal: LLM timeout. Coba lagi." |
| LLM down | Reply: "Layanan koreksi sedang sibuk. Coba lagi nanti." |
| User tidak diizinkan | Silent ignore (seperti catatku) |
| Hasil > 4096 chars | Split jadi beberapa message atau kirim sebagai file |

## Dependencies

`go get github.com/PaulSonOfLars/gotgbot/v2`

## File Changes Summary

| File | Change |
|------|--------|
| `backend/internal/config/config.go` | +2 fields |
| `backend/internal/tgbot/bot.go` | **New file** — init, handler, auth |
| `backend/internal/tgbot/formatter.go` | **New file** — format result to HTML |
| `backend/cmd/server/main.go` | +10 lines untuk init bot goroutine |
| No DB changes | — |

Total perubahan: ~3 file disentuh, 2 file baru, ~150 lines baru.
