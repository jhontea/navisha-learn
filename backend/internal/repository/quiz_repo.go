package repository

import (
	"database/sql"
	"fmt"

	"navisha-learn/internal/database"
	"navisha-learn/internal/models"
)

// QuizRepo handles database operations for quiz sessions and answers.
// Hot-path queries use prepared statements to avoid repeated SQL parsing.
type QuizRepo struct {
	db             *sql.DB
	stmtGetSession *sql.Stmt
	stmtSaveAnswer *sql.Stmt
	stmtUpsertSess *sql.Stmt
}

// NewQuizRepo creates a new QuizRepo and prepares hot-path statements.
func NewQuizRepo() (*QuizRepo, error) {
	db := database.DB
	r := &QuizRepo{db: db}

	var err error
	r.stmtGetSession, err = db.Prepare(
		"SELECT id, chapter_id, difficulty, total_questions, created_at FROM quiz_sessions WHERE id = $1",
	)
	if err != nil {
		return nil, fmt.Errorf("prepare GetSession: %w", err)
	}

	r.stmtSaveAnswer, err = db.Prepare(
		"INSERT INTO quiz_answers (session_id, question_index, question, user_answer, is_correct, feedback, explanation) VALUES ($1, $2, $3, $4, $5, $6, $7)",
	)
	if err != nil {
		return nil, fmt.Errorf("prepare SaveAnswer: %w", err)
	}

	r.stmtUpsertSess, err = db.Prepare(
		`INSERT INTO quiz_sessions (id, chapter_id, difficulty, total_questions, user_id)
		 VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
	)
	if err != nil {
		return nil, fmt.Errorf("prepare UpsertSession: %w", err)
	}

	return r, nil
}

// Close releases prepared statements.
func (r *QuizRepo) Close() {
	if r.stmtGetSession != nil {
		r.stmtGetSession.Close()
	}
	if r.stmtSaveAnswer != nil {
		r.stmtSaveAnswer.Close()
	}
	if r.stmtUpsertSess != nil {
		r.stmtUpsertSess.Close()
	}
}

// UpsertSession inserts a session if it doesn't exist yet (idempotent).
// Called lazily on first answer to avoid storing abandoned sessions.
func (r *QuizRepo) UpsertSession(session *models.QuizSession, userID string) error {
	var arg interface{}
	if userID == "" {
		arg = nil
	} else {
		arg = userID
	}
	_, err := r.stmtUpsertSess.Exec(
		session.ID, session.ChapterID, session.Difficulty, session.TotalQuestions, arg,
	)
	if err != nil {
		return fmt.Errorf("failed to upsert quiz session: %w", err)
	}
	return nil
}

// GetSession retrieves a quiz session by ID.
func (r *QuizRepo) GetSession(sessionID string) (*models.QuizSession, error) {
	row := r.stmtGetSession.QueryRow(sessionID)
	var s models.QuizSession
	err := row.Scan(&s.ID, &s.ChapterID, &s.Difficulty, &s.TotalQuestions, &s.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get quiz session: %w", err)
	}
	return &s, nil
}

// SaveAnswer inserts a quiz answer.
func (r *QuizRepo) SaveAnswer(answer *models.QuizAnswer) error {
	isCorrectInt := 0
	if answer.IsCorrect {
		isCorrectInt = 1
	}
	_, err := r.stmtSaveAnswer.Exec(
		answer.SessionID, answer.QuestionIndex, answer.Question, answer.UserAnswer, isCorrectInt, answer.Feedback, answer.Explanation,
	)
	if err != nil {
		return fmt.Errorf("failed to save answer: %w", err)
	}
	return nil
}

// GetAnswers retrieves all answers for a session.
func (r *QuizRepo) GetAnswers(sessionID string) ([]models.QuizAnswer, error) {
	rows, err := r.db.Query(
		"SELECT id, session_id, question_index, question, user_answer, is_correct, feedback, explanation FROM quiz_answers WHERE session_id = $1 ORDER BY question_index",
		sessionID,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to get answers: %w", err)
	}
	defer rows.Close()

	answers := make([]models.QuizAnswer, 0)
	for rows.Next() {
		var a models.QuizAnswer
		var isCorrectInt int
		err := rows.Scan(&a.ID, &a.SessionID, &a.QuestionIndex, &a.Question, &a.UserAnswer, &isCorrectInt, &a.Feedback, &a.Explanation)
		if err != nil {
			return nil, fmt.Errorf("failed to scan quiz answer row: %w", err)
		}
		a.IsCorrect = isCorrectInt != 0
		answers = append(answers, a)
	}
	return answers, rows.Err()
}

// GetAnswersForSessions retrieves answers for multiple sessions efficiently (solves N+1 query problem).
func (r *QuizRepo) GetAnswersForSessions(sessionIDs []string) (map[string][]models.QuizAnswer, error) {
	if len(sessionIDs) == 0 {
		return make(map[string][]models.QuizAnswer), nil
	}

	// Build placeholders: "$1, $2, $3"
	placeholders := ""
	for i := range sessionIDs {
		if i > 0 {
			placeholders += ", "
		}
		placeholders += fmt.Sprintf("$%d", i+1)
	}

	query := fmt.Sprintf(
		"SELECT id, session_id, question_index, question, user_answer, is_correct, feedback, explanation "+
			"FROM quiz_answers WHERE session_id IN (%s) ORDER BY session_id, question_index",
		placeholders,
	)

	// Convert []string to []interface{}
	args := make([]interface{}, len(sessionIDs))
	for i, id := range sessionIDs {
		args[i] = id
	}

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get bulk answers: %w", err)
	}
	defer rows.Close()

	// Group answers by session_id
	result := make(map[string][]models.QuizAnswer)
	for rows.Next() {
		var a models.QuizAnswer
		var isCorrectInt int
		err := rows.Scan(&a.ID, &a.SessionID, &a.QuestionIndex, &a.Question, &a.UserAnswer, &isCorrectInt, &a.Feedback, &a.Explanation)
		if err != nil {
			return nil, fmt.Errorf("failed to scan bulk quiz answer row: %w", err)
		}
		a.IsCorrect = isCorrectInt != 0
		result[a.SessionID] = append(result[a.SessionID], a)
	}
	return result, rows.Err()
}

// GetAllSessions returns all quiz sessions for a specific user.
func (r *QuizRepo) GetAllSessions(userID string) ([]models.QuizHistoryItem, error) {
	var query string
	var args []interface{}
	if userID == "" {
		query = `
			SELECT s.id, s.chapter_id, COALESCE(c.title, '(deleted chapter)'), s.difficulty, s.total_questions,
			       s.created_at,
			       COUNT(a.id) as answered,
			       COALESCE(SUM(a.is_correct), 0) as correct
			FROM quiz_sessions s
			LEFT JOIN chapters c ON c.id = s.chapter_id
			LEFT JOIN quiz_answers a ON a.session_id = s.id
			WHERE s.user_id IS NULL
			GROUP BY s.id, s.chapter_id, c.title, s.difficulty, s.total_questions, s.created_at
			ORDER BY s.created_at DESC
		`
	} else {
		query = `
			SELECT s.id, s.chapter_id, COALESCE(c.title, '(deleted chapter)'), s.difficulty, s.total_questions,
			       s.created_at,
			       COUNT(a.id) as answered,
			       COALESCE(SUM(a.is_correct), 0) as correct
			FROM quiz_sessions s
			LEFT JOIN chapters c ON c.id = s.chapter_id
			LEFT JOIN quiz_answers a ON a.session_id = s.id
			WHERE s.user_id = $1
			GROUP BY s.id, s.chapter_id, c.title, s.difficulty, s.total_questions, s.created_at
			ORDER BY s.created_at DESC
		`
		args = []interface{}{userID}
	}
	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get quiz history: %w", err)
	}
	defer rows.Close()

	items := make([]models.QuizHistoryItem, 0)
	for rows.Next() {
		var item models.QuizHistoryItem
		err := rows.Scan(
			&item.SessionID, &item.ChapterID, &item.ChapterTitle,
			&item.Difficulty, &item.TotalQuestions, &item.CreatedAt,
			&item.Answered, &item.Correct,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan quiz history row: %w", err)
		}
		if item.Answered > 0 {
			item.Score = float64(item.Correct) / float64(item.TotalQuestions) * 100
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

// DeleteSession deletes a quiz session and all its answers.
func (r *QuizRepo) DeleteSession(sessionID, userID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	if _, err := tx.Exec("DELETE FROM quiz_answers WHERE session_id = $1", sessionID); err != nil {
		return fmt.Errorf("failed to delete quiz answers: %w", err)
	}
	var res sql.Result
	if userID == "" {
		res, err = tx.Exec("DELETE FROM quiz_sessions WHERE id = $1 AND user_id IS NULL", sessionID)
	} else {
		res, err = tx.Exec("DELETE FROM quiz_sessions WHERE id = $1 AND user_id = $2", sessionID, userID)
	}
	if err != nil {
		return fmt.Errorf("failed to delete quiz session: %w", err)
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("quiz session not found or not owned by user")
	}
	return tx.Commit()
}

// DeleteAllSessions deletes all quiz sessions and answers for a specific user.
func (r *QuizRepo) DeleteAllSessions(userID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	if userID == "" {
		if _, err := tx.Exec(
			"DELETE FROM quiz_answers WHERE session_id IN (SELECT id FROM quiz_sessions WHERE user_id IS NULL)",
		); err != nil {
			return fmt.Errorf("failed to delete quiz answers: %w", err)
		}
		if _, err := tx.Exec("DELETE FROM quiz_sessions WHERE user_id IS NULL"); err != nil {
			return fmt.Errorf("failed to delete quiz sessions: %w", err)
		}
	} else {
		if _, err := tx.Exec(
			"DELETE FROM quiz_answers WHERE session_id IN (SELECT id FROM quiz_sessions WHERE user_id = $1)",
			userID,
		); err != nil {
			return fmt.Errorf("failed to delete quiz answers: %w", err)
		}
		if _, err := tx.Exec("DELETE FROM quiz_sessions WHERE user_id = $1", userID); err != nil {
			return fmt.Errorf("failed to delete quiz sessions: %w", err)
		}
	}
	return tx.Commit()
}
