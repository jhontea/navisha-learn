package models

import "time"

// UserProgress tracks whether a chapter has been completed.
type UserProgress struct {
	ID          int        `json:"id" db:"id"`
	ChapterID   string     `json:"chapter_id" db:"chapter_id"`
	Completed   bool       `json:"completed" db:"completed"`
	CompletedAt *time.Time `json:"completed_at,omitempty" db:"completed_at"`
}

// ProgressSummary provides aggregate progress info.
type ProgressSummary struct {
	TotalChapters int     `json:"total_chapters"`
	Completed     int     `json:"completed"`
	Percentage    float64 `json:"percentage"`
}
