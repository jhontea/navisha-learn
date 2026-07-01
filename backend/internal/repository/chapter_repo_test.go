package repository

import (
	"database/sql"
	"fmt"
	"testing"
)

// newTestChapterRepo creates a ChapterRepo with prepared statements for tests.
func newTestChapterRepo(t *testing.T, db *sql.DB) *ChapterRepo {
	t.Helper()
	repo, err := NewChapterRepo()
	if err != nil {
		t.Fatalf("failed to create ChapterRepo: %v", err)
	}
	return repo
}

func TestChapterRepo_ListAll(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()

	// Seed 28 chapters
	for i := 1; i <= 28; i++ {
		_, err := db.Exec(
			"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
			fmt.Sprintf("ch-%d", i), fmt.Sprintf("Chapter %d", i),
			fmt.Sprintf("0%d-chapter", i), fmt.Sprintf("folder-%d", i), i, "content",
		)
		if err != nil {
			t.Fatalf("failed to seed chapter %d: %v", i, err)
		}
	}

	repo := newTestChapterRepo(t, db)
	chapters, err := repo.ListAll()
	if err != nil {
		t.Fatalf("ListAll failed: %v", err)
	}

	if len(chapters) != 28 {
		t.Errorf("expected 28 chapters, got %d", len(chapters))
	}
}

func TestChapterRepo_GetBySlug_Valid(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()

	_, err := db.Exec(
		"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES (?, ?, ?, ?, ?, ?)",
		"ch-1", "Introduction", "01-introduction", "folder-1", 1, "Hello world content",
	)
	if err != nil {
		t.Fatalf("seed failed: %v", err)
	}

	repo := newTestChapterRepo(t, db)
	ch, err := repo.GetBySlug("01-introduction")
	if err != nil {
		t.Fatalf("GetBySlug failed: %v", err)
	}
	if ch == nil {
		t.Fatal("expected chapter, got nil")
	}
	if ch.Title != "Introduction" {
		t.Errorf("expected title 'Introduction', got '%s'", ch.Title)
	}
	if ch.Content != "Hello world content" {
		t.Errorf("expected content 'Hello world content', got '%s'", ch.Content)
	}
}

func TestChapterRepo_GetBySlug_Invalid(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()

	_, err := db.Exec(
		"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES (?, ?, ?, ?, ?, ?)",
		"ch-1", "Introduction", "01-introduction", "folder-1", 1, "content",
	)
	if err != nil {
		t.Fatalf("seed failed: %v", err)
	}

	repo := newTestChapterRepo(t, db)
	ch, err := repo.GetBySlug("nonexistent-slug")
	if err != nil {
		t.Fatalf("GetBySlug failed: %v", err)
	}
	if ch != nil {
		t.Errorf("expected nil for invalid slug, got %+v", ch)
	}
}

func TestChapterRepo_Count(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()

	for i := 1; i <= 5; i++ {
		_, err := db.Exec(
			"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
			fmt.Sprintf("ch-%d", i), fmt.Sprintf("Chapter %d", i),
			fmt.Sprintf("0%d-chapter", i), fmt.Sprintf("folder-%d", i), i, "content",
		)
		if err != nil {
			t.Fatalf("seed failed: %v", err)
		}
	}

	repo := newTestChapterRepo(t, db)
	count, err := repo.Count()
	if err != nil {
		t.Fatalf("Count failed: %v", err)
	}
	if count != 5 {
		t.Errorf("expected count 5, got %d", count)
	}
}

func TestChapterRepo_Count_Empty(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()

	repo := newTestChapterRepo(t, db)
	count, err := repo.Count()
	if err != nil {
		t.Fatalf("Count failed: %v", err)
	}
	if count != 0 {
		t.Errorf("expected count 0, got %d", count)
	}
}
