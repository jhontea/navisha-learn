package repository

import (
	"database/sql"
	"testing"
	"time"

	"navisha-learn/internal/database"
	"navisha-learn/internal/models"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func setupQuizTestDB(t *testing.T) {
	t.Helper()
	dsn := getTestDSN()
	db, err := sql.Open("pgx", dsn)
	if err != nil {
		t.Fatalf("failed to open test db: %v", err)
	}
	t.Cleanup(func() { db.Close() })

	migrations := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id    TEXT PRIMARY KEY,
			email TEXT UNIQUE NOT NULL,
			name  TEXT NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS chapters (
			id          TEXT PRIMARY KEY,
			title       TEXT NOT NULL,
			slug        TEXT UNIQUE NOT NULL,
			folder_name TEXT NOT NULL,
			order_num   INTEGER NOT NULL,
			book        TEXT NOT NULL DEFAULT 'alex-xu',
			content     TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS quiz_sessions (
			id               TEXT PRIMARY KEY,
			user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
	}

	for _, m := range migrations {
		if _, err := db.Exec(m); err != nil {
			t.Fatalf("migration failed: %v", err)
		}
	}

	// Clean
	db.Exec("DELETE FROM quiz_answers")
	db.Exec("DELETE FROM quiz_sessions")
	db.Exec("DELETE FROM chapters")
	db.Exec("DELETE FROM users")

	// Seed a test user
	_, err = db.Exec(
		"INSERT INTO users (id, email, name) VALUES ($1, $2, $3)",
		"test-user-1", "test@example.com", "Test User",
	)
	if err != nil {
		t.Fatalf("seed user failed: %v", err)
	}

	_, err = db.Exec(
		"INSERT INTO chapters (id, title, slug, folder_name, order_num, content) VALUES ($1, $2, $3, $4, $5, $6)",
		"ch-1", "Introduction", "01-introduction", "folder-1", 1, "content",
	)
	if err != nil {
		t.Fatalf("seed failed: %v", err)
	}

	database.DB = db
}

func TestQuizRepo_UpsertSession(t *testing.T) {
	setupQuizTestDB(t)

	repo, err := NewQuizRepo()
	if err != nil {
		t.Fatalf("NewQuizRepo failed: %v", err)
	}
	defer repo.Close()
	session := &models.QuizSession{
		ID:             "session-1",
		ChapterID:      "ch-1",
		Difficulty:     "basic",
		TotalQuestions: 5,
	}

	err = repo.UpsertSession(session, "test-user-1")
	if err != nil {
		t.Fatalf("UpsertSession failed: %v", err)
	}

	got, err := repo.GetSession("session-1")
	if err != nil {
		t.Fatalf("GetSession failed: %v", err)
	}
	if got == nil {
		t.Fatal("expected session, got nil")
	}
	if got.ChapterID != "ch-1" {
		t.Errorf("expected chapter_id 'ch-1', got '%s'", got.ChapterID)
	}
}

func TestQuizRepo_GetSession_NotFound(t *testing.T) {
	setupQuizTestDB(t)

	repo, err := NewQuizRepo()
	if err != nil {
		t.Fatalf("NewQuizRepo failed: %v", err)
	}
	defer repo.Close()
	session, err := repo.GetSession("nonexistent-id")
	if err != nil {
		t.Fatalf("GetSession failed: %v", err)
	}
	if session != nil {
		t.Errorf("expected nil session, got %+v", session)
	}
}

func TestQuizRepo_SaveAnswer(t *testing.T) {
	setupQuizTestDB(t)

	repo, err := NewQuizRepo()
	if err != nil {
		t.Fatalf("NewQuizRepo failed: %v", err)
	}
	defer repo.Close()

	session := &models.QuizSession{
		ID:             "session-2",
		ChapterID:      "ch-1",
		Difficulty:     "basic",
		TotalQuestions: 5,
	}
	err = repo.UpsertSession(session, "test-user-1")
	if err != nil {
		t.Fatalf("UpsertSession failed: %v", err)
	}

	answer := &models.QuizAnswer{
		SessionID:     "session-2",
		QuestionIndex: 0,
		Question:      "What is Go?",
		UserAnswer:    "A programming language",
		IsCorrect:     true,
		Feedback:      "Correct!",
		Explanation:   "Go is a programming language by Google.",
	}
	err = repo.SaveAnswer(answer)
	if err != nil {
		t.Fatalf("SaveAnswer failed: %v", err)
	}

	answers, err := repo.GetAnswers("session-2")
	if err != nil {
		t.Fatalf("GetAnswers failed: %v", err)
	}
	if len(answers) != 1 {
		t.Fatalf("expected 1 answer, got %d", len(answers))
	}
	if !answers[0].IsCorrect {
		t.Error("expected is_correct=true")
	}
	if answers[0].Feedback != "Correct!" {
		t.Errorf("expected feedback 'Correct!', got '%s'", answers[0].Feedback)
	}
}

func TestQuizRepo_GetAllSessions(t *testing.T) {
	setupQuizTestDB(t)

	repo, err := NewQuizRepo()
	if err != nil {
		t.Fatalf("NewQuizRepo failed: %v", err)
	}
	defer repo.Close()

	session := &models.QuizSession{
		ID:             "session-3",
		ChapterID:      "ch-1",
		Difficulty:     "intermediate",
		TotalQuestions: 3,
		CreatedAt:      time.Now(),
	}
	err = repo.UpsertSession(session, "test-user-1")
	if err != nil {
		t.Fatalf("UpsertSession failed: %v", err)
	}

	answer := &models.QuizAnswer{
		SessionID:     "session-3",
		QuestionIndex: 0,
		Question:      "What is caching?",
		UserAnswer:    "Storing data temporarily",
		IsCorrect:     true,
		Feedback:      "Good answer",
		Explanation:   "Caching stores frequently accessed data.",
	}
	err = repo.SaveAnswer(answer)
	if err != nil {
		t.Fatalf("SaveAnswer failed: %v", err)
	}

	items, err := repo.GetAllSessions("test-user-1")
	if err != nil {
		t.Fatalf("GetAllSessions failed: %v", err)
	}
	if len(items) != 1 {
		t.Fatalf("expected 1 history item, got %d", len(items))
	}
	if items[0].Answered != 1 {
		t.Errorf("expected 1 answered, got %d", items[0].Answered)
	}
	if items[0].Correct != 1 {
		t.Errorf("expected 1 correct, got %d", items[0].Correct)
	}
	if items[0].ChapterTitle != "Introduction" {
		t.Errorf("expected chapter title 'Introduction', got '%s'", items[0].ChapterTitle)
	}
	if items[0].Score == 0 {
		t.Error("expected non-zero score")
	}
}

func TestQuizRepo_GetAllSessions_EmptyAnswers(t *testing.T) {
	setupQuizTestDB(t)

	repo, err := NewQuizRepo()
	if err != nil {
		t.Fatalf("NewQuizRepo failed: %v", err)
	}
	defer repo.Close()

	session := &models.QuizSession{
		ID:             "session-4",
		ChapterID:      "ch-1",
		Difficulty:     "basic",
		TotalQuestions: 5,
		CreatedAt:      time.Now(),
	}
	err = repo.UpsertSession(session, "test-user-1")
	if err != nil {
		t.Fatalf("UpsertSession failed: %v", err)
	}

	items, err := repo.GetAllSessions("test-user-1")
	if err != nil {
		t.Fatalf("GetAllSessions failed: %v", err)
	}
	if len(items) != 1 {
		t.Fatalf("expected 1 history item, got %d", len(items))
	}
	if items[0].Answered != 0 {
		t.Errorf("expected 0 answered, got %d", items[0].Answered)
	}
	if items[0].Score != 0 {
		t.Errorf("expected score 0 for unanswered, got %f", items[0].Score)
	}
}
