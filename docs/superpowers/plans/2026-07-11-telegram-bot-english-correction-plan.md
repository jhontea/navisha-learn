# Telegram Bot English Correction — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambah Telegram bot dengan command `/correct` yang menggunakan correction service yang sudah ada.

**Architecture:** Bot sebagai goroutine di server Gin yang sama, long polling dengan `gotgbot/v2`, reuse `correction.Service.Correct()` tanpa perubahan.

**Tech Stack:** Go, gotgbot/v2, OpenRouter (existing)

## Global Constraints

- Hanya 1 command: `/correct`
- Language untuk penjelasan: `"id"` (Bahasa Indonesia)
- ALLOWED_USERS: comma-separated user IDs, kosong = open
- Max teks input: 2000 karakter, min: 5 karakter
- Hasil koreksi TIDAK disimpan ke database
- Format output: HTML (Telegram ParseModeHTML)
- Pesan perchat max 4096 karakter, split atau kirim file `.txt` jika lebih

---

### Task 1: Config — tambah Telegram Bot Token & Allowed Users

**Files:**
- Modify: `backend/internal/config/config.go`

**Produces:** Config struct dengan field `TelegramBotToken` dan `TelegramAllowedUsers`

- [ ] **Tambah field di struct Config**

```go
// Config holds application configuration from environment variables.
type Config struct {
    // ... existing fields ...

    // Telegram bot
    TelegramBotToken      string
    TelegramAllowedUsers string
}
```

- [ ] **Load dari environment variable**

Di `Load()` function, tambah setelah bagian OpenRouter/DeepSeek:

```go
cfg.TelegramBotToken = os.Getenv("TELEGRAM_BOT_TOKEN")
cfg.TelegramAllowedUsers = getEnv("TELEGRAM_ALLOWED_USERS", "")
```

- [ ] **Commit**

```bash
git add backend/internal/config/config.go
git commit -m "feat: add telegram bot config fields"
```

---

### Task 2: Formatter — format CorrectionResult ke HTML Telegram

**Files:**
- Create: `backend/internal/tgbot/formatter.go`

**Produces:** Function `FormatCorrectionResult(result) -> [][]string` (array of message parts, each < 4000 chars)

- [ ] **Create `backend/internal/tgbot/formatter.go`**

```go
package tgbot

import (
    "fmt"
    "html"
    "math"
    "strings"

    "navisha-learn/internal/models"
)

func FormatCorrectionResult(r *models.CorrectionResult) []string {
    var b strings.Builder

    write := func(s string) { b.WriteString(s) }
    writeln := func(s string) { b.WriteString(s); b.WriteByte('\n') }

    writeln("<b>✏️English Correction</b>")
    writeln("")

    writeln(fmt.Sprintf("<b>Score:</b> %d/100 (%s — %s)", r.OverallScore, r.EstimatedCEFR, r.DifficultyLevel))
    writeln("")

    writeln("<b>Before:</b>")
    writeln(html.EscapeString(r.Original))
    writeln("")

    writeln("<b>After:</b>")
    writeln(html.EscapeString(r.Corrected))
    writeln("")

    writeln(fmt.Sprintf("<b>Summary:</b> %s", html.EscapeString(r.Summary)))
    writeln("")

    if len(r.GrammarAnalysis) > 0 {
        writeln("<b>Grammar Analysis:</b>")
        for i, g := range r.GrammarAnalysis {
            writeln(fmt.Sprintf("%d. <b>%s</b>", i+1, html.EscapeString(g.Issue)))
            writeln(fmt.Sprintf("   Before: %s", html.EscapeString(g.Original)))
            writeln(fmt.Sprintf("   After: %s", html.EscapeString(g.Corrected)))
            writeln(fmt.Sprintf("   Rule: %s", html.EscapeString(g.Rule)))
        }
        writeln("")
    }

    if len(r.VocabularyTips) > 0 {
        writeln("<b>Vocabulary Tips:</b>")
        for i, v := range r.VocabularyTips {
            writeln(fmt.Sprintf("%d. <b>%s</b> → <b>%s</b>", i+1, html.EscapeString(v.Original), html.EscapeString(v.Suggestion)))
            writeln(fmt.Sprintf("   %s", html.EscapeString(v.Reason)))
            writeln(fmt.Sprintf("   Example: %s", html.EscapeString(v.Example)))
        }
        writeln("")
    }

    // Split into chunks of max 4000 chars (leaving room for Telegram overhead)
    full := b.String()
    if len(full) <= 4000 {
        return []string{full}
    }

    var parts []string
    for len(full) > 0 {
        cut := int(math.Min(float64(len(full)), 4000))
        parts = append(parts, full[:cut])
        full = full[cut:]
    }
    return parts
}
```

- [ ] **Commit**

```bash
git add backend/internal/tgbot/formatter.go
git commit -m "feat: add telegram message formatter for correction result"
```

---

### Task 3: Bot — init, /correct handler, auth guard

**Files:**
- Create: `backend/internal/tgbot/bot.go`

**Consumes:** `config.Config.TelegramBotToken`, `config.Config.TelegramAllowedUsers`, `correction.Service.Correct()`, `FormatCorrectionResult()`

**Produces:** `Bot` struct with `Start()`, `Stop()` methods

- [ ] **Create `backend/internal/tgbot/bot.go`**

```go
package tgbot

import (
    "context"
    "fmt"
    "log"
    "strconv"
    "strings"
    "time"

    "github.com/PaulSonOfLars/gotgbot/v2"
    "github.com/PaulSonOfLars/gotgbot/v2/ext"
    "github.com/PaulSonOfLars/gotgbot/v2/ext/handlers"

    "navisha-learn/internal/correction"
)

type Bot struct {
    bot          *gotgbot.Bot
    updater      *ext.Updater
    svc          *correction.Service
    allowedUsers map[int64]bool // empty = allow all
}

func New(token string, allowedUsers string, svc *correction.Service) (*Bot, error) {
    b, err := gotgbot.NewBot(token, &gotgbot.BotOpts{
        BotClient: &gotgbot.BaseBotClient{
            Client: gotgbot.GetDefaultClient(),
        },
    })
    if err != nil {
        return nil, fmt.Errorf("failed to create bot: %w", err)
    }

    allowed := make(map[int64]bool)
    for _, s := range strings.Split(allowedUsers, ",") {
        s = strings.TrimSpace(s)
        if s == "" {
            continue
        }
        id, err := strconv.ParseInt(s, 10, 64)
        if err != nil {
            log.Printf("WARN: invalid allowed user ID %q: %v", s, err)
            continue
        }
        allowed[id] = true
    }

    updater := ext.NewUpdater(&ext.UpdaterOpts{})
    return &Bot{bot: b, updater: updater, svc: svc, allowedUsers: allowed}, nil
}

func (b *Bot) Start() {
    disp := b.updater.Dispatcher
    disp.AddHandler(handlers.NewCommand("correct", b.onCorrect))

    err := b.updater.StartPolling(b.bot, &ext.PollingOpts{
        DropPendingUpdates: true,
        Timeout:            10,
    })
    if err != nil {
        log.Fatalf("tgbot: polling failed: %v", err)
    }

    log.Printf("Telegram bot started: @%s", b.bot.User.Username)
    b.updater.Idle()
}

func (b *Bot) Stop() {
    b.updater.Stop()
}

func (b *Bot) isAllowed(userID int64) bool {
    if len(b.allowedUsers) == 0 {
        return true
    }
    return b.allowedUsers[userID]
}

func (b *Bot) onCorrect(c *ext.Context) error {
    if !b.isAllowed(c.EffectiveUser.Id) {
        return nil
    }

    text := strings.Join(c.Args(), " ")
    if text == "" {
        _, err := c.EffectiveMessage.Reply(c.Bot, "Send the text you want corrected, e.g.: /correct He go to school", &gotgbot.SendMessageOpts{})
        return err
    }

    if len(text) < 5 {
        _, err := c.EffectiveMessage.Reply(c.Bot, "Text too short. Minimum 5 characters.", &gotgbot.SendMessageOpts{})
        return err
    }
    if len(text) > 2000 {
        _, err := c.EffectiveMessage.Reply(c.Bot, "Text too long. Maximum 2000 characters.", &gotgbot.SendMessageOpts{})
        return err
    }

    // Send typing indicator
    _, _ = c.Bot.SendChatAction(c.EffectiveChat.Id, "typing", nil)

    ctx, cancel := context.WithTimeout(context.Background(), 310*time.Second)
    defer cancel()

    result, err := b.svc.Correct(ctx, text, "id")
    if err != nil {
        log.Printf("tgbot: correction failed: %v", err)
        _, replyErr := c.EffectiveMessage.Reply(c.Bot, "Correction service is busy. Please try again.", &gotgbot.SendMessageOpts{})
        return replyErr
    }

    parts := FormatCorrectionResult(result)
    for _, part := range parts {
        _, err := c.EffectiveMessage.Reply(c.Bot, part, &gotgbot.SendMessageOpts{
            ParseMode: "HTML",
        })
        if err != nil {
            log.Printf("tgbot: failed to send message: %v", err)
            break
        }
    }
    return nil
}
```

- [ ] **Add dependency**

```bash
cd backend
go get github.com/PaulSonOfLars/gotgbot/v2
```

- [ ] **Verify compile**

```bash
cd backend
go build ./internal/tgbot/...
```

Expected: no errors

- [ ] **Commit**

```bash
git add backend/internal/tgbot/bot.go backend/internal/tgbot/formatter.go backend/go.mod backend/go.sum
git commit -m "feat: add telegram bot with /correct command"
```

---

### Task 4: Main — wire bot ke cmd/server/main.go

**Files:**
- Modify: `backend/cmd/server/main.go`

**Consumes:** `config.Config.TelegramBotToken`, `config.Config.TelegramAllowedUsers`, `correction.Service`

- [ ] **Tambah import tgbot**

```go
import (
    // ... existing imports ...
    "navisha-learn/internal/tgbot"
)
```

- [ ] **Tambah init bot setelah correction service (setelah step 9)**

```go
// 10. Start Telegram bot (if token configured)
if cfg.TelegramBotToken != "" {
    bot, err := tgbot.New(cfg.TelegramBotToken, cfg.TelegramAllowedUsers, correctionSvc)
    if err != nil {
        log.Printf("WARN: Failed to start Telegram bot: %v", err)
    } else {
        log.Println("Starting Telegram bot...")
        go bot.Start()
        defer bot.Stop()
    }
}

// (existing step 10 becomes step 11)
```

- [ ] **Rename existing step numbering** — step 10 `// 10. Setup router` → `// 11. Setup router`, step 11 → 12, step 12 → 13

- [ ] **Verify compile**

```bash
cd backend
go build ./cmd/server/...
```

Expected: no errors

- [ ] **Commit**

```bash
git add backend/cmd/server/main.go
git commit -m "feat: wire telegram bot into main server"
```

---

### Task 5: Env example — tambah konfigurasi bot

**Files:**
- Modify: `.env.example`

- [ ] **Tambah env vars di `.env.example`**

```env
# Telegram bot (optional — English correction via Telegram)
TELEGRAM_BOT_TOKEN=
TELEGRAM_ALLOWED_USERS=
```

- [ ] **Commit**

```bash
git add .env.example
git commit -m "chore: add telegram bot env vars to example"
```

---

## Verification

1. Set `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_ALLOWED_USERS` di `.env`
2. `cd backend && go run ./cmd/server/...`
3. Buka Telegram → cari bot → kirim `/correct He go to school`
4. Expected: balasan dengan score, corrected text, grammar analysis, vocab tips
5. Kirim `/correct` tanpa teks → expected: pesan petunjuk
6. Kirim `hi` → expected: error teks terlalu pendek
7. Bot dari user yang tidak di ALLOWED_USERS → expected: no response (silent)
