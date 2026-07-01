package repository

import (
	"database/sql"
	"fmt"

	"navisha-learn/internal/content"
	"navisha-learn/internal/database"
	"navisha-learn/internal/models"
)

// ChapterRepo handles database operations for chapters.
// Prepared statements are cached for hot-path queries to reduce
// SQL parsing overhead on every request.
type ChapterRepo struct {
	db            *sql.DB
	stmtGetBySlug *sql.Stmt
	stmtGetByID   *sql.Stmt
	stmtListAll   *sql.Stmt
	stmtUpsert    *sql.Stmt
	stmtCount     *sql.Stmt
}

// NewChapterRepo creates a new ChapterRepo and prepares hot-path statements.
func NewChapterRepo() (*ChapterRepo, error) {
	db := database.DB
	r := &ChapterRepo{db: db}

	var err error
	r.stmtGetBySlug, err = db.Prepare(
		"SELECT id, title, slug, folder_name, order_num, book, content FROM chapters WHERE slug = $1",
	)
	if err != nil {
		return nil, fmt.Errorf("prepare GetBySlug: %w", err)
	}

	r.stmtGetByID, err = db.Prepare(
		"SELECT id, title, slug, folder_name, order_num, book, content FROM chapters WHERE id = $1",
	)
	if err != nil {
		return nil, fmt.Errorf("prepare GetByID: %w", err)
	}

	r.stmtListAll, err = db.Prepare(
		"SELECT id, title, slug, order_num, folder_name, book FROM chapters ORDER BY book, order_num",
	)
	if err != nil {
		return nil, fmt.Errorf("prepare ListAll: %w", err)
	}

	r.stmtUpsert, err = db.Prepare(`
		INSERT INTO chapters (id, title, slug, folder_name, order_num, book, content)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT(slug) DO UPDATE SET
			title = excluded.title,
			folder_name = excluded.folder_name,
			order_num = excluded.order_num,
			book = excluded.book,
			content = excluded.content
	`)
	if err != nil {
		return nil, fmt.Errorf("prepare Upsert: %w", err)
	}

	r.stmtCount, err = db.Prepare("SELECT COUNT(*) FROM chapters")
	if err != nil {
		return nil, fmt.Errorf("prepare Count: %w", err)
	}

	return r, nil
}

// Close releases prepared statements.
func (r *ChapterRepo) Close() {
	if r.stmtGetBySlug != nil {
		r.stmtGetBySlug.Close()
	}
	if r.stmtGetByID != nil {
		r.stmtGetByID.Close()
	}
	if r.stmtListAll != nil {
		r.stmtListAll.Close()
	}
	if r.stmtUpsert != nil {
		r.stmtUpsert.Close()
	}
	if r.stmtCount != nil {
		r.stmtCount.Close()
	}
}

// Upsert inserts or updates a chapter.
func (r *ChapterRepo) Upsert(ch content.ParsedChapter) error {
	_, err := r.stmtUpsert.Exec(ch.ID, ch.Title, ch.Slug, ch.FolderName, ch.OrderNum, ch.BookSlug, ch.Content)
	if err != nil {
		return fmt.Errorf("failed to upsert chapter: %w", err)
	}
	return nil
}

// ListAll returns all chapters without content, ordered by book, then order_num.
func (r *ChapterRepo) ListAll() ([]models.ChapterListItem, error) {
	rows, err := r.stmtListAll.Query()
	if err != nil {
		return nil, fmt.Errorf("failed to list chapters: %w", err)
	}
	defer rows.Close()

	chapters := make([]models.ChapterListItem, 0)
	for rows.Next() {
		var c models.ChapterListItem
		if err := rows.Scan(&c.ID, &c.Title, &c.Slug, &c.OrderNum, &c.FolderName, &c.Book); err != nil {
			return nil, fmt.Errorf("failed to scan chapter row: %w", err)
		}
		// Map legacy "default" book slug to "alex-xu" so frontend filters work
		if c.Book == "default" {
			c.Book = "alex-xu"
		}
		chapters = append(chapters, c)
	}
	return chapters, rows.Err()
}

// GetBySlug returns a single chapter by slug (with content).
func (r *ChapterRepo) GetBySlug(slug string) (*models.Chapter, error) {
	row := r.stmtGetBySlug.QueryRow(slug)
	var c models.Chapter
	err := row.Scan(&c.ID, &c.Title, &c.Slug, &c.FolderName, &c.OrderNum, &c.Book, &c.Content)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get chapter: %w", err)
	}
	if c.Book == "default" {
		c.Book = "alex-xu"
	}
	return &c, nil
}

// GetByID returns a single chapter by ID.
func (r *ChapterRepo) GetByID(id string) (*models.Chapter, error) {
	row := r.stmtGetByID.QueryRow(id)
	var c models.Chapter
	err := row.Scan(&c.ID, &c.Title, &c.Slug, &c.FolderName, &c.OrderNum, &c.Book, &c.Content)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get chapter: %w", err)
	}
	if c.Book == "default" {
		c.Book = "alex-xu"
	}
	return &c, nil
}

// Count returns the total number of chapters.
func (r *ChapterRepo) Count() (int, error) {
	var count int
	err := r.stmtCount.QueryRow().Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to count chapters: %w", err)
	}
	return count, nil
}
