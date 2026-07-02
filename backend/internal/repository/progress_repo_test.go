package repository

import (
	"database/sql"
	"fmt"
	"testing"

	"navisha-learn/internal/database"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func setupProgressTestDB(t *testing.T) {
	t.Helper()
	dsn := getTestDSN()
	db, err := sql.Open("pgx", dsn)
	if err != nil {
		t.Fatalf("failed to open test db: %v", err)
	}
	t.Cleanup(func() { db.Close() })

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
			user_id      TEXT NOT NULL,
			chapter_id   TEXT NOT NULL REFERENCES chapters(id),
			completed    SMALLINT DEFAULT 0,
			completed_at TIMESTAMP,
			UNIQUE(user_id, chapter_id)
		)`,
	}

	for _, m := range migrations {
		if _, err := db.Exec(m); err != nil {
			t.Fatalf("migration failed: %v", err)
		}
	}

	// Clean
	db.Exec("DELETE FROM user_progress")
	db.Exec("DELETE FROM chapters")

	// Seed a chapter
	_, err = db.Exec(
		"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
		"ch-1", "Introduction", "01-introduction", "folder-1", 1, "content",
	)
	if err != nil {
		t.Fatalf("seed failed: %v", err)
	}

	database.DB = db
}

const testUserID = "test-user-1"

func TestProgressRepo_MarkCompleted_NewChapter(t *testing.T) {
	setupProgressTestDB(t)

	repo, err := NewProgressRepo()
	if err != nil {
		t.Fatalf("NewProgressRepo failed: %v", err)
	}
	defer repo.Close()

	progress, err := repo.MarkCompleted("ch-1", testUserID)
	if err != nil {
		t.Fatalf("MarkCompleted failed: %v", err)
	}

	if !progress.Completed {
		t.Error("expected completed=true")
	}
	if progress.CompletedAt == nil {
		t.Error("expected completed_at to be set")
	}
	if progress.ChapterID != "ch-1" {
		t.Errorf("expected chapter_id 'ch-1', got '%s'", progress.ChapterID)
	}
}

func TestProgressRepo_MarkCompleted_Idempotent(t *testing.T) {
	setupProgressTestDB(t)

	repo, err := NewProgressRepo()
	if err != nil {
		t.Fatalf("NewProgressRepo failed: %v", err)
	}
	defer repo.Close()

	// Mark completed twice - should not error (upsert)
	_, err = repo.MarkCompleted("ch-1", testUserID)
	if err != nil {
		t.Fatalf("first MarkCompleted failed: %v", err)
	}

	progress, err := repo.MarkCompleted("ch-1", testUserID)
	if err != nil {
		t.Fatalf("second MarkCompleted failed: %v", err)
	}

	if !progress.Completed {
		t.Error("expected completed=true on second call")
	}

	// Verify only one row exists
	var count int
	err = database.DB.QueryRow("SELECT COUNT(*) FROM user_progress WHERE chapter_id = $1 AND user_id = $2", "ch-1", testUserID).Scan(&count)
	if err != nil {
		t.Fatalf("count query failed: %v", err)
	}
	if count != 1 {
		t.Errorf("expected 1 progress row, got %d", count)
	}
}

func TestProgressRepo_GetAll(t *testing.T) {
	setupProgressTestDB(t)

	// Seed additional chapters
	for i := 2; i <= 3; i++ {
		_, err := database.DB.Exec(
			"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
			fmt.Sprintf("ch-%d", i), fmt.Sprintf("Chapter %d", i),
			fmt.Sprintf("0%d-slug", i), fmt.Sprintf("folder-%d", i), i, "content",
		)
		if err != nil {
			t.Fatalf("seed chapter %d failed: %v", i, err)
		}
	}

	repo, err := NewProgressRepo()
	if err != nil {
		t.Fatalf("NewProgressRepo failed: %v", err)
	}
	defer repo.Close()

	for i := 1; i <= 3; i++ {
		_, err := repo.MarkCompleted(fmt.Sprintf("ch-%d", i), testUserID)
		if err != nil {
			t.Fatalf("mark completed %d failed: %v", i, err)
		}
	}

	entries, err := repo.GetAll(testUserID)
	if err != nil {
		t.Fatalf("GetAll failed: %v", err)
	}
	if len(entries) != 3 {
		t.Errorf("expected 3 entries, got %d", len(entries))
	}
}

func TestProgressRepo_CompletedCount(t *testing.T) {
	setupProgressTestDB(t)

	repo, err := NewProgressRepo()
	if err != nil {
		t.Fatalf("NewProgressRepo failed: %v", err)
	}
	defer repo.Close()

	count, err := repo.CompletedCount(testUserID)
	if err != nil {
		t.Fatalf("CompletedCount failed: %v", err)
	}
	if count != 0 {
		t.Errorf("expected 0 completed, got %d", count)
	}

	_, err = repo.MarkCompleted("ch-1", testUserID)
	if err != nil {
		t.Fatalf("MarkCompleted failed: %v", err)
	}

	count, err = repo.CompletedCount(testUserID)
	if err != nil {
		t.Fatalf("CompletedCount failed: %v", err)
	}
	if count != 1 {
		t.Errorf("expected 1 completed, got %d", count)
	}
}
