package models

import "time"

// QuizSession represents a quiz session for a chapter.
type QuizSession struct {
	ID              string    `json:"session_id" db:"id"`
	ChapterID       string    `json:"chapter_id" db:"chapter_id"`
	Difficulty      string    `json:"difficulty" db:"difficulty"`
	TotalQuestions  int       `json:"total_questions" db:"total_questions"`
	CreatedAt       time.Time `json:"created_at" db:"created_at"`
}

// QuizQuestion represents a single question in a quiz.
type QuizQuestion struct {
	Index    int    `json:"index"`
	Question string `json:"question"`
}

// QuizAnswer records a user's answer to a question.
type QuizAnswer struct {
	ID             int    `json:"id" db:"id"`
	SessionID      string `json:"session_id" db:"session_id"`
	QuestionIndex  int    `json:"question_index" db:"question_index"`
	Question       string `json:"question" db:"question"`
	UserAnswer     string `json:"user_answer" db:"user_answer"`
	IsCorrect      bool   `json:"is_correct" db:"is_correct"`
	Feedback       string `json:"feedback" db:"feedback"`
	Explanation    string `json:"explanation" db:"explanation"`
}

// QuizResult is the aggregated result of a quiz session.
type QuizResult struct {
	SessionID      string       `json:"session_id"`
	ChapterID      string       `json:"chapter_id"`
	ChapterSlug    string       `json:"chapter_slug,omitempty"`
	Difficulty     string       `json:"difficulty"`
	TotalQuestions int          `json:"total_questions"`
	Answered       int          `json:"answered"`
	Correct        int          `json:"correct"`
	Score          float64      `json:"score"`
	CreatedAt      time.Time    `json:"created_at"`
	Answers        []QuizAnswer `json:"answers"`
}

// QuizHistoryItem is a summary of past quiz sessions.
type QuizHistoryItem struct {
	SessionID      string    `json:"session_id"`
	ChapterID      string    `json:"chapter_id"`
	ChapterTitle   string    `json:"chapter_title"`
	Difficulty     string    `json:"difficulty"`
	TotalQuestions int       `json:"total_questions"`
	Answered       int       `json:"answered"`
	Correct        int       `json:"correct"`
	Score          float64   `json:"score"`
	CreatedAt      time.Time `json:"created_at"`
}
