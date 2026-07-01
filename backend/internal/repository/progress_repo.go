package repository

import (
	"database/sql"
	"fmt"
	"time"

	"navisha-learn/internal/database"
	"navisha-learn/internal/models"
)

// ProgressRepo handles database operations for user progress.
type ProgressRepo struct {
	db               *sql.DB
	stmtMarkComplete *sql.Stmt
	stmtGetAll       *sql.Stmt
	stmtCount        *sql.Stmt
}

// NewProgressRepo creates a new ProgressRepo with prepared statements.
func NewProgressRepo() (*ProgressRepo, error) {
	db := database.DB
	r := &ProgressRepo{db: db}

	var err error
	r.stmtMarkComplete, err = db.Prepare(
		`INSERT INTO user_progress (user_id, chapter_id, completed, completed_at) VALUES ($1, $2, 1, $3)
		 ON CONFLICT(user_id, chapter_id) DO UPDATE SET completed = 1, completed_at = excluded.completed_at`)
	if err != nil {
		return nil, fmt.Errorf("failed to prepare mark complete statement: %w", err)
	}

	r.stmtGetAll, err = db.Prepare(
		"SELECT id, chapter_id, completed, completed_at FROM user_progress WHERE user_id = $1 ORDER BY id")
	if err != nil {
		r.stmtMarkComplete.Close()
		return nil, fmt.Errorf("failed to prepare get all statement: %w", err)
	}

	r.stmtCount, err = db.Prepare(
		"SELECT COUNT(*) FROM user_progress WHERE user_id = $1 AND completed = 1")
	if err != nil {
		r.stmtMarkComplete.Close()
		r.stmtGetAll.Close()
		return nil, fmt.Errorf("failed to prepare count statement: %w", err)
	}

	return r, nil
}

// Close closes all prepared statements.
func (r *ProgressRepo) Close() error {
	var errs []error
	if err := r.stmtMarkComplete.Close(); err != nil {
		errs = append(errs, err)
	}
	if err := r.stmtGetAll.Close(); err != nil {
		errs = append(errs, err)
	}
	if err := r.stmtCount.Close(); err != nil {
		errs = append(errs, err)
	}
	if len(errs) > 0 {
		return fmt.Errorf("failed to close statements: %v", errs)
	}
	return nil
}

// MarkCompleted sets a chapter as completed for a specific user using atomic upsert.
// Uses INSERT ... ON CONFLICT(user_id, chapter_id) DO UPDATE to eliminate race conditions.
func (r *ProgressRepo) MarkCompleted(chapterID, userID string) (*models.UserProgress, error) {
	now := time.Now().UTC()

	// Atomic upsert: insert or update in a single statement
	_, err := r.stmtMarkComplete.Exec(userID, chapterID, now)
	if err != nil {
		return nil, fmt.Errorf("failed to mark chapter %s as completed: %w", chapterID, err)
	}

	return &models.UserProgress{
		ChapterID:   chapterID,
		Completed:   true,
		CompletedAt: &now,
	}, nil
}

// GetAll returns all progress entries for a specific user.
func (r *ProgressRepo) GetAll(userID string) ([]models.UserProgress, error) {
	rows, err := r.stmtGetAll.Query(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get progress: %w", err)
	}
	defer rows.Close()

	entries := make([]models.UserProgress, 0)
	for rows.Next() {
		var e models.UserProgress
		var completedInt int
		err := rows.Scan(&e.ID, &e.ChapterID, &completedInt, &e.CompletedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan progress row: %w", err)
		}
		e.Completed = completedInt != 0
		entries = append(entries, e)
	}
	return entries, rows.Err()
}

// CompletedCount returns how many chapters are marked completed for a specific user.
func (r *ProgressRepo) CompletedCount(userID string) (int, error) {
	var count int
	err := r.stmtCount.QueryRow(userID).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to count completed progress: %w", err)
	}
	return count, nil
}
