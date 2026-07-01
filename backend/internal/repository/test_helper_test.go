package repository

import (
	"database/sql"
	"fmt"
	"os"
	"testing"

	"navisha-learn/internal/database"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func getTestDSN() string {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		return "postgres://localhost:5432/navisha_test?sslmode=disable"
	}
	return dsn
}

func setupTestDB(t *testing.T) *sql.DB {
	t.Helper()
	dsn := getTestDSN()
	db, err := sql.Open("pgx", dsn)
	if err != nil {
		t.Fatalf("failed to open test db: %v", err)
	}

	migrations := []string{
		`CREATE TABLE IF NOT EXISTS chapters (
			id          TEXT PRIMARY KEY,
			title       TEXT NOT NULL,
			slug        TEXT UNIQUE NOT NULL,
			folder_name TEXT NOT NULL,
			order_num   INTEGER NOT NULL,
			book        TEXT NOT NULL DEFAULT 'alex-xu',
			content     TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS user_progress (
			id           SERIAL PRIMARY KEY,
			chapter_id   TEXT UNIQUE REFERENCES chapters(id),
			completed    SMALLINT DEFAULT 0,
			completed_at TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS quiz_sessions (
			id               TEXT PRIMARY KEY,
			chapter_id       TEXT REFERENCES chapters(id),
			difficulty       TEXT NOT NULL,
			total_questions  INTEGER NOT NULL,
			created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS quiz_answers (
			id              SERIAL PRIMARY KEY,
			session_id      TEXT REFERENCES quiz_sessions(id),
			question_index  INTEGER NOT NULL,
			question        TEXT NOT NULL,
			user_answer     TEXT NOT NULL,
			is_correct      SMALLINT NOT NULL,
			feedback        TEXT,
			explanation     TEXT
		)`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_user_progress_chapter_unique ON user_progress(chapter_id)`,
	}

	for _, m := range migrations {
		if _, err := db.Exec(m); err != nil {
			t.Fatalf("migration failed: %v", err)
		}
	}

	// Clean tables before each test
	db.Exec("DELETE FROM quiz_answers")
	db.Exec("DELETE FROM quiz_sessions")
	db.Exec("DELETE FROM user_progress")
	db.Exec("DELETE FROM chapters")

	// Set as global DB so NewChapterRepo/NewQuizRepo can prepare statements
	database.DB = db
	t.Cleanup(func() { database.DB = nil })

	return db
}

func seedChapters(db *sql.DB, count int) error {
	for i := 1; i <= count; i++ {
		slug := ""
		title := ""
		switch i {
		case 1:
			slug = "01-introduction"
			title = "Introduction"
		case 2:
			slug = "02-arrays-strings"
			title = "Arrays & Strings"
		default:
			slug = fmt.Sprintf("0%d-chapter", i)
			title = fmt.Sprintf("Chapter %d", i)
		}
		_, err := db.Exec(
			"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
			fmt.Sprintf("ch-%d", i), title, slug, fmt.Sprintf("%02d-folder", i), i, "test content",
		)
		if err != nil {
			return err
		}
	}
	return nil
}

