package database

import (
	"database/sql"
	"fmt"

	_ "github.com/jackc/pgx/v5/stdlib"
)

// DB is the global database connection pool.
var DB *sql.DB

// Open initializes the PostgreSQL connection using the provided DSN.
// dsn should be a PostgreSQL connection string, e.g.:
// postgres://user:pass@host/db?sslmode=require
func Open(dsn string) error {
	var err error
	DB, err = sql.Open("pgx", dsn)
	if err != nil {
		return fmt.Errorf("failed to open database: %w", err)
	}

	// Pool settings for PostgreSQL
	DB.SetMaxOpenConns(10)
	DB.SetMaxIdleConns(2)

	if err := DB.Ping(); err != nil {
		return fmt.Errorf("failed to ping database: %w", err)
	}

	return nil
}

// Close closes the database connection and clears the global reference.
func Close() error {
	if DB != nil {
		err := DB.Close()
		DB = nil
		return err
	}
	return nil
}

// Migrate creates all required tables if they don't exist.
func Migrate() error {
	// Users table
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS users (
		id          TEXT PRIMARY KEY,
		email       TEXT UNIQUE NOT NULL,
		name        TEXT NOT NULL,
		picture     TEXT,
		created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		last_login  TIMESTAMP
	)`); err != nil {
		return fmt.Errorf("migration users: %w", err)
	}

	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS chapters (
		id          TEXT PRIMARY KEY,
		title       TEXT NOT NULL,
		slug        TEXT UNIQUE NOT NULL,
		folder_name TEXT NOT NULL,
		order_num   INTEGER NOT NULL,
		content     TEXT,
		book        TEXT NOT NULL DEFAULT 'alex-xu'
	)`); err != nil {
		return fmt.Errorf("migration chapters: %w", err)
	}

	// Sessions table
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS sessions (
		token      TEXT PRIMARY KEY,
		user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		expires_at TIMESTAMP NOT NULL,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	)`); err != nil {
		return fmt.Errorf("migration sessions: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`); err != nil {
		return fmt.Errorf("migration idx_sessions_expires: %w", err)
	}
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS user_progress (
		id           SERIAL PRIMARY KEY,
		user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		chapter_id   TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
		completed    SMALLINT DEFAULT 0,
		completed_at TIMESTAMP,
		UNIQUE(user_id, chapter_id)
	)`); err != nil {
		return fmt.Errorf("migration user_progress: %w", err)
	}
	// Migrate existing user_progress
	DB.Exec(`ALTER TABLE user_progress ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE`)
	// Drop the old single-column unique constraint on chapter_id (auto-named by Postgres)
	// so the new composite unique on (user_id, chapter_id) can be created.
	DB.Exec(`DO $$ BEGIN
		IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_progress_chapter_id_key') THEN
			ALTER TABLE user_progress DROP CONSTRAINT user_progress_chapter_id_key;
		END IF;
	END $$`)
	DB.Exec(`DROP INDEX IF EXISTS idx_user_progress_chapter_unique`)
	// Ensure the composite unique index exists for ON CONFLICT(user_id, chapter_id)
	DB.Exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_user_progress_user_chapter ON user_progress(user_id, chapter_id)`)
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS quiz_sessions (
		id               TEXT PRIMARY KEY,
		user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		chapter_id       TEXT REFERENCES chapters(id) ON DELETE SET NULL,
		difficulty       TEXT NOT NULL,
		total_questions  INTEGER NOT NULL,
		score            REAL DEFAULT 0,
		correct          INTEGER DEFAULT 0,
		answered         INTEGER DEFAULT 0,
		created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	)`); err != nil {
		return fmt.Errorf("migration quiz_sessions: %w", err)
	}
	// Migrate existing tables that lack user_id
	DB.Exec(`ALTER TABLE quiz_sessions ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE`)
	DB.Exec(`ALTER TABLE quiz_sessions ALTER COLUMN user_id DROP NOT NULL`)
	DB.Exec(`ALTER TABLE quiz_sessions ADD COLUMN IF NOT EXISTS score REAL DEFAULT 0`)
	DB.Exec(`ALTER TABLE quiz_sessions ADD COLUMN IF NOT EXISTS correct INTEGER DEFAULT 0`)
	DB.Exec(`ALTER TABLE quiz_sessions ADD COLUMN IF NOT EXISTS answered INTEGER DEFAULT 0`)
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS quiz_answers (
		id              SERIAL PRIMARY KEY,
		session_id      TEXT NOT NULL REFERENCES quiz_sessions(id) ON DELETE CASCADE,
		question_index  INTEGER NOT NULL,
		question        TEXT NOT NULL,
		user_answer     TEXT NOT NULL,
		is_correct      SMALLINT NOT NULL,
		feedback        TEXT,
		explanation     TEXT
	)`); err != nil {
		return fmt.Errorf("migration quiz_answers: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_quiz_answers_session ON quiz_answers(session_id)`); err != nil {
		return fmt.Errorf("migration idx_quiz_answers_session: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_quiz_answers_session_question ON quiz_answers(session_id, question_index)`); err != nil {
		return fmt.Errorf("migration idx_quiz_answers_session_question: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_quiz_sessions_chapter ON quiz_sessions(chapter_id)`); err != nil {
		return fmt.Errorf("migration idx_quiz_sessions_chapter: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_quiz_sessions_created ON quiz_sessions(created_at)`); err != nil {
		return fmt.Errorf("migration idx_quiz_sessions_created: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_quiz_sessions_user ON quiz_sessions(user_id)`); err != nil {
		return fmt.Errorf("migration idx_quiz_sessions_user: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_user_progress_user ON user_progress(user_id)`); err != nil {
		return fmt.Errorf("migration idx_user_progress_user: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_chapters_slug ON chapters(slug)`); err != nil {
		return fmt.Errorf("migration idx_chapters_slug: %w", err)
	}

	// Correction history table
	if _, err := DB.Exec(`CREATE TABLE IF NOT EXISTS correction_history (
		id            SERIAL PRIMARY KEY,
		user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		original      TEXT NOT NULL,
		corrected     TEXT NOT NULL,
		overall_score REAL NOT NULL,
		difficulty    TEXT NOT NULL,
		language      TEXT NOT NULL,
		details       TEXT,
		created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	)`); err != nil {
		return fmt.Errorf("migration correction_history: %w", err)
	}
	// Migrate existing correction_history
	DB.Exec(`ALTER TABLE correction_history ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE`)
	DB.Exec(`ALTER TABLE correction_history ALTER COLUMN user_id DROP NOT NULL`)
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_correction_history_created ON correction_history(created_at)`); err != nil {
		return fmt.Errorf("migration idx_correction_history_created: %w", err)
	}
	if _, err := DB.Exec(`CREATE INDEX IF NOT EXISTS idx_correction_history_user ON correction_history(user_id)`); err != nil {
		return fmt.Errorf("migration idx_correction_history_user: %w", err)
	}

	// Index on book + order_num
	if _, err := DB.Exec("CREATE INDEX IF NOT EXISTS idx_chapters_book ON chapters(book, order_num)"); err != nil {
		return fmt.Errorf("failed to create book index: %w", err)
	}

	return nil
}
