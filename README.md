# Navisha Learn

![CI](https://github.com/navisha/navisha-learn/actions/workflows/ci.yml/badge.svg)

An interactive learning platform for System Design topics. Features AI-generated quizzes, progress tracking, and chapter-based content delivery.

## Quick Start

### Clone and run (one-liner)
```bash
git clone https://github.com/navisha/navisha-learn.git
cd navisha-learn
make run
```

### Quick start manually

**1. Backend:**
```bash
cd backend
cp .env.example .env
# Edit .env with your OpenRouter API key
go run cmd/server/main.go
```

**2. Frontend (new terminal):**
```bash
cd web
npm install
npm run dev
```

Then open http://localhost:3000.

---

## Architecture

- **Backend**: Go (Gin framework) with SQLite database via `modernc.org/sqlite`
- **Frontend**: Next.js (TypeScript, Zustand for state management)
- **AI**: OpenRouter API for quiz generation and answer evaluation

## Project Structure

```
navisha-learn/
├── backend/
│   ├── cmd/server/main.go          # Entry point
│   ├── internal/
│   │   ├── config/                 # Environment config
│   │   ├── database/               # DB connection & migrations
│   │   ├── handlers/               # HTTP handlers (Gin)
│   │   ├── middleware/             # CORS, logging, rate limit, timeout
│   │   ├── models/                 # Data models
│   │   ├── repository/             # Database repositories
│   │   ├── quiz/                   # Quiz service (generate & evaluate)
│   │   ├── router/                 # Route setup
│   │   └── util/                   # Shared utilities
│   └── pkg/openrouter/             # OpenRouter API client
├── web/
│   ├── src/
│   │   ├── app/                    # Next.js App Router pages
│   │   ├── components/             # React components
│   │   ├── lib/                    # API client
│   │   ├── store/                  # Zustand stores
│   │   └── types/                  # TypeScript types
│   └── package.json
├── scripts/
│   ├── start.sh                    # Build & start both services
│   └── seed.sh                     # Reset and verify database
├── .github/workflows/ci.yml        # GitHub Actions CI
├── Makefile                        # Build automation
├── .gitignore
└── docs/                           # Design documents
```

## Prerequisites

- Go 1.25+
- Node.js 18+ and npm
- OpenRouter AI API key (for quiz generation)

---

## Development Setup

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `9200` | Server port |
| `DB_PATH` | `./navisha-learn.db` | SQLite database file |
| `OPENROUTER_API_KEY` | *(required)* | OpenRouter API key |
| `OPENROUTER_MODEL` | `openrouter/owl-alpha` | Model for quiz AI |
| `CONTENT_DIR` | `./notes` | Path to markdown chapters |
| `GIN_MODE` | `release` | Gin framework mode |

### Install Dependencies

```bash
make backend-vet     # Verify Go toolchain
make frontend-install  # Install npm packages
```

### Build

```bash
make build           # Build both backend + frontend
make backend-build   # Build backend only
make frontend-build  # Production build frontend only
```

### Run

```bash
make run             # Start backend + frontend dev simultaneously
make backend-run     # Start backend only (requires OPENROUTER_API_KEY env var)
make frontend-dev    # Start frontend dev server only
```

### Database Seeding

```bash
./scripts/seed.sh    # Reset DB and verify content endpoint
```

---

## Testing

### Run All Tests
```bash
make test
```

### Backend Tests
```bash
make backend-test    # Run Go tests with verbose output
make backend-vet     # Static analysis
```

### Frontend Tests
```bash
make frontend-test   # Run Jest/Vitest tests
make frontend-lint   # ESLint
```

### CI Pipeline

The CI workflow (`.github/workflows/ci.yml`) runs on every push and PR to `main`:
- **Backend job**: `go build` → `go vet` → `go test ./...`
- **Frontend job**: `npm ci` → `tsc --noEmit` → `npm run build`

---

## API Reference

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/health` | Health check – returns `{"status":"healthy"}` |

### Chapters
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/chapters` | List all available chapters |
| GET | `/api/v1/chapters/:slug` | Get a single chapter by slug (includes content) |
| POST | `/api/v1/chapters/:slug/complete` | Mark chapter as complete for user |

### Progress
| Method | Path | Body | Description |
|--------|------|------|-------------|
| GET | `/api/v1/progress` | — | Get current user progress (`completed_chapters`, `total_score`) |

### Quiz
| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/v1/quiz/start` | `{"chapter_slug":"..."}` | Start a new quiz session; returns `session_id` + questions |
| POST | `/api/v1/quiz/:session_id/answer` | `{"answer":"..."}` | Submit an answer for the current question |
| GET | `/api/v1/quiz/:session_id/result` | — | Get final quiz results (score, breakdown) |
| GET | `/api/v1/quiz/history` | — | Quiz history for the current user |

### Example Request/Response

**Start a quiz:**
```bash
curl -X POST http://localhost:9200/api/v1/quiz/start \
  -H "Content-Type: application/json" \
  -d '{"chapter_slug":"intro-to-system-design"}'
```
Response:
```json
{
  "session_id": "abc-123",
  "question": "What is the primary benefit of horizontal scaling?",
  "options": ["A) Cheaper hardware", "B) Add more machines", "C) Faster CPU", "D) Less RAM"],
  "question_number": 1
}
```

---

## Contributing

We welcome contributions! Here's how to get started:

1. **Fork** the repository
2. **Create a feature branch**: `git checkout -b feature/my-feature`
3. **Make your changes** and add tests
4. **Verify locally**:
   ```bash
   make test           # Run all tests
   make backend-vet    # Go static analysis
   make frontend-lint  # TypeScript / ESLint
   ```
5. **Commit** with a clear message in English
6. **Push** and open a Pull Request

### Coding Standards

**Go:**
- Follow [Effective Go](https://go.dev/doc/effective_go) conventions
- All exported types/functions must have doc comments
- Run `go vet ./...` – zero warnings required

**TypeScript/Next.js:**
- Follow the existing ESLint config
- All APIs must be typed (no `any` unless strictly necessary)
- Components should be functional with hooks

### Pull Request Checklist

- [ ] Tests pass locally (`make test`)
- [ ] Lint passes (`make frontend-lint && make backend-vet`)
- [ ] New endpoints documented in API Reference section
- [ ] New environment variables added to `.env.example`
- [ ] No secrets committed to the repo

---

## Scripts

```bash
./scripts/start.sh    # Build and start both services
./scripts/seed.sh     # Reset DB and verify content endpoint
```
