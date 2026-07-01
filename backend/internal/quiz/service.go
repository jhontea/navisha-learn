package quiz

import (
	"context"
	"errors"
	"fmt"
	"log"
	"sort"
	"sync"
	"time"

	"navisha-learn/internal/models"
	"navisha-learn/internal/repository"
	"navisha-learn/pkg/openrouter"

	"github.com/google/uuid"
)

// ErrSessionNotFound is returned when a quiz session does not exist.
var ErrSessionNotFound = errors.New("quiz session not found")

// ErrChapterNotFound is returned when a chapter cannot be found for a session.
var ErrChapterNotFound = errors.New("chapter not found for session")

// ErrInvalidQuestionIndex is returned when question_index is out of bounds.
var ErrInvalidQuestionIndex = errors.New("question index out of bounds")

// Service orchestrates quiz generation and evaluation.
type Service struct {
	client      *openrouter.Client
	generator   *Generator
	evaluator   *Evaluator
	chapterRepo *repository.ChapterRepo
	quizRepo    *repository.QuizRepo
}

// NewService constructs a new quiz Service.
func NewService(client *openrouter.Client, chRepo *repository.ChapterRepo, qRepo *repository.QuizRepo) *Service {
	startQuestionStoreEviction()
	return &Service{
		client:      client,
		generator:   NewGenerator(client),
		evaluator:   NewEvaluator(client),
		chapterRepo: chRepo,
		quizRepo:    qRepo,
	}
}

// StartQuiz creates a new quiz session and generates questions.
// chapterID can be either a UUID or a slug — both are accepted.
func (s *Service) StartQuiz(ctx context.Context, chapterID, difficulty string, count int, language string, userID string) (*models.QuizSession, []models.QuizQuestion, error) {
	// Try UUID first, then fall back to slug lookup.
	chapter, err := s.chapterRepo.GetByID(chapterID)
	if err != nil || chapter == nil {
		chapter, err = s.chapterRepo.GetBySlug(chapterID)
		if err != nil {
			return nil, nil, fmt.Errorf("failed to look up chapter: %w", err)
		}
	}
	if chapter == nil {
		return nil, nil, ErrChapterNotFound
	}

	questions, err := s.generator.GenerateQuestions(ctx, chapter, difficulty, count, language)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to generate questions: %w", err)
	}

	session := &models.QuizSession{
		ID:             uuid.New().String(),
		ChapterID:      chapter.ID,
		Difficulty:     difficulty,
		TotalQuestions: len(questions),
	}

	// Store question texts, language, session metadata, and userID in memory.
	// The session is NOT written to the DB yet — it will be persisted
	// lazily on the first answer so abandoned sessions are never stored.
	storeQuestions(session.ID, questions, language, session, userID)

	return session, questions, nil
}

// AnswerQuestion evaluates the user's answer and saves it.
// The question text is intentionally read from the server-side in-memory store
// rather than from the client request to prevent prompt injection attacks.
func (s *Service) AnswerQuestion(ctx context.Context, sessionID string, questionIndex int, answer string, userID string) (*models.QuizAnswer, error) {
	// Get session from in-memory store first (not yet persisted to DB).
	// Falls back to DB for sessions that were persisted in a previous run.
	session := getSessionFromStore(sessionID)
	fromStore := session != nil
	if session == nil {
		// Try DB as fallback (e.g. after server restart)
		var err error
		session, err = s.quizRepo.GetSession(sessionID)
		if err != nil {
			return nil, fmt.Errorf("failed to get session: %w", err)
		}
	}
	if session == nil {
		return nil, ErrSessionNotFound
	}

	// Validate question index bounds
	if questionIndex < 0 || questionIndex >= session.TotalQuestions {
		return nil, ErrInvalidQuestionIndex
	}

	chapter, err := s.chapterRepo.GetByID(session.ChapterID)
	if err != nil {
		return nil, fmt.Errorf("failed to get chapter for session: %w", err)
	}
	if chapter == nil {
		return nil, ErrChapterNotFound
	}

	// Lazily persist session to DB on first answer so abandoned sessions
	// are never written to storage. Skip if session was loaded from DB
	// (already persisted in a previous run).
	if fromStore {
		uid := userID
		if uid == "" {
			uid = getUserIDFromStore(sessionID)
		}
		if err := s.quizRepo.UpsertSession(session, uid); err != nil {
			return nil, fmt.Errorf("failed to persist session: %w", err)
		}
	}

	// Always use the server-side question text — never trust the client-supplied value.
	questionText := getQuestionFromStore(sessionID, questionIndex)

	// Retrieve the language that was used when the quiz was started.
	// Falls back to "id" if the session is not in the in-memory store
	// (e.g. after server restart — language cannot be recovered from DB).
	language := getLanguageFromStore(sessionID)

	evaluation, err := s.evaluator.EvaluateAnswer(ctx, questionText, answer, chapter.Content, language)
	if err != nil {
		return nil, fmt.Errorf("failed to evaluate answer: %w", err)
	}

	quizAnswer := &models.QuizAnswer{
		SessionID:     sessionID,
		QuestionIndex: questionIndex,
		Question:      questionText,
		UserAnswer:    answer,
		IsCorrect:     evaluation.IsCorrect,
		Feedback:      evaluation.Feedback,
		Explanation:   evaluation.Explanation,
	}

	if err := s.quizRepo.SaveAnswer(quizAnswer); err != nil {
		return nil, fmt.Errorf("failed to save answer: %w", err)
	}

	return quizAnswer, nil
}

// GetResult returns the aggregated result of a quiz session.
func (s *Service) GetResult(ctx context.Context, sessionID string) (*models.QuizResult, error) {
	// Check in-memory store first (session may not be in DB yet if unanswered).
	session := getSessionFromStore(sessionID)
	if session == nil {
		var err error
		session, err = s.quizRepo.GetSession(sessionID)
		if err != nil {
			return nil, fmt.Errorf("failed to get session: %w", err)
		}
	}
	if session == nil {
		return nil, ErrSessionNotFound
	}

	chapter, err := s.chapterRepo.GetByID(session.ChapterID)
	if err != nil {
		log.Printf("WARN GetResult: failed to look up chapter %s: %v", session.ChapterID, err)
	}
	chapterSlug := ""
	if chapter != nil {
		chapterSlug = chapter.Slug
	}

	answers, err := s.quizRepo.GetAnswers(sessionID)
	if err != nil {
		return nil, fmt.Errorf("failed to get answers: %w", err)
	}

	correct := 0
	for _, a := range answers {
		if a.IsCorrect {
			correct++
		}
	}

	result := &models.QuizResult{
		SessionID:      session.ID,
		ChapterID:      session.ChapterID,
		ChapterSlug:    chapterSlug,
		Difficulty:     session.Difficulty,
		TotalQuestions: session.TotalQuestions,
		Answered:       len(answers),
		Correct:        correct,
		CreatedAt:      session.CreatedAt,
		Answers:        answers,
	}
	if result.Answered > 0 {
		result.Score = float64(correct) / float64(session.TotalQuestions) * 100
	}

	// Cleanup: remove from in-memory store after result is retrieved
	deleteQuestionStore(sessionID)

	return result, nil
}

// GetHistory returns all past quiz sessions for a specific user.
func (s *Service) GetHistory(ctx context.Context, userID string) ([]models.QuizHistoryItem, error) {
	items, err := s.quizRepo.GetAllSessions(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get history: %w", err)
	}
	return items, nil
}

// RegenerateQuestion replaces a single question in the session with a new one.
func (s *Service) RegenerateQuestion(ctx context.Context, sessionID string, questionIndex int) (*models.QuizQuestion, error) {
	// Check memory store first (session may not be in DB yet if unanswered).
	session := getSessionFromStore(sessionID)
	if session == nil {
		var err error
		session, err = s.quizRepo.GetSession(sessionID)
		if err != nil {
			return nil, fmt.Errorf("failed to get session: %w", err)
		}
	}
	if session == nil {
		return nil, ErrSessionNotFound
	}

	// Validate question index bounds
	if questionIndex < 0 || questionIndex >= session.TotalQuestions {
		return nil, ErrInvalidQuestionIndex
	}

	chapter, err := s.chapterRepo.GetByID(session.ChapterID)
	if err != nil {
		return nil, fmt.Errorf("failed to get chapter for session: %w", err)
	}
	if chapter == nil {
		return nil, ErrChapterNotFound
	}

	language := getLanguageFromStore(sessionID)

	// Pass all current question texts so the LLM avoids repeating them.
	existingTexts := getAllQuestionsFromStore(sessionID)

	// Generate a single replacement question, excluding existing ones.
	questions, err := s.generator.GenerateQuestions(ctx, chapter, session.Difficulty, 1, language, existingTexts...)
	if err != nil {
		return nil, fmt.Errorf("failed to regenerate question: %w", err)
	}
	if len(questions) == 0 {
		return nil, fmt.Errorf("no question generated")
	}

	newQuestion := &models.QuizQuestion{
		Index:    questionIndex,
		Question: questions[0].Question,
	}

	// Update the in-memory store with the new question text
	replaceQuestionInStore(sessionID, questionIndex, newQuestion.Question)

	return newQuestion, nil
}

// DeleteSession deletes a single quiz session and its answers.
func (s *Service) DeleteSession(ctx context.Context, sessionID, userID string) error {
	if err := s.quizRepo.DeleteSession(sessionID, userID); err != nil {
		return fmt.Errorf("failed to delete session: %w", err)
	}
	deleteQuestionStore(sessionID)
	return nil
}

// DeleteAllSessions deletes all quiz history for a specific user.
func (s *Service) DeleteAllSessions(ctx context.Context, userID string) error {
	if err := s.quizRepo.DeleteAllSessions(userID); err != nil {
		return fmt.Errorf("failed to delete all sessions: %w", err)
	}
	clearQuestionStore()
	return nil
}

// Shutdown stops background goroutines (question store eviction).
// Call during graceful server shutdown to prevent goroutine leaks.
func (s *Service) Shutdown() {
	stopQuestionStoreEviction()
}

// --- Question Store (in-memory, thread-safe with TTL + LRU eviction) ---

const (
	questionStoreTTL      = 2 * time.Hour // evict sessions older than this
	questionStoreMaxSize  = 1000          // max sessions in memory (LRU eviction)
)

var (
	questionStore   = make(map[string]questionEntry)
	questionStoreMu sync.RWMutex
	storeCleanOnce  sync.Once
	storeShutdown   chan struct{}
)

type questionEntry struct {
	texts      []string
	language   string        // "id" or "en" — language used when quiz was started
	session    *models.QuizSession // stored in memory; persisted to DB on first answer
	userID     string        // the user who owns this quiz session
	storedAt   time.Time
	lastAccess time.Time     // for LRU eviction
}

// startQuestionStoreEviction starts a background goroutine that evicts stale
// entries every hour. It is started exactly once via sync.Once.
func startQuestionStoreEviction() {
	storeCleanOnce.Do(func() {
		storeShutdown = make(chan struct{})
		go func() {
			ticker := time.NewTicker(time.Hour)
			defer ticker.Stop()
			for {
				select {
				case <-ticker.C:
					evictStaleQuestions()
				case <-storeShutdown:
					return
				}
			}
		}()
	})
}

// stopQuestionStoreEviction stops the background eviction goroutine.
// Call this during graceful shutdown or in test cleanup.
func stopQuestionStoreEviction() {
	if storeShutdown != nil {
		close(storeShutdown)
	}
}

func evictStaleQuestions() {
	now := time.Now()
	questionStoreMu.Lock()
	defer questionStoreMu.Unlock()

	// First pass: evict by TTL
	for id, entry := range questionStore {
		if now.Sub(entry.storedAt) >= questionStoreTTL {
			delete(questionStore, id)
		}
	}

	// Second pass: enforce size limit with LRU eviction
	if len(questionStore) > questionStoreMaxSize {
		// Collect all entries with their IDs and sort by lastAccess (oldest first)
		type entryWithID struct {
			id         string
			lastAccess time.Time
		}
		entries := make([]entryWithID, 0, len(questionStore))
		for id, entry := range questionStore {
			entries = append(entries, entryWithID{id: id, lastAccess: entry.lastAccess})
		}
		// Sort by lastAccess ascending (oldest first)
		sort.Slice(entries, func(i, j int) bool {
			return entries[i].lastAccess.Before(entries[j].lastAccess)
		})
		// Evict oldest entries until we're under the limit
		toEvict := len(questionStore) - questionStoreMaxSize
		for i := 0; i < toEvict && i < len(entries); i++ {
			delete(questionStore, entries[i].id)
		}
	}
}

func storeQuestions(sessionID string, questions []models.QuizQuestion, language string, session *models.QuizSession, userID string) {
	texts := make([]string, len(questions))
	for i, q := range questions {
		texts[i] = q.Question
	}
	now := time.Now()
	questionStoreMu.Lock()
	defer questionStoreMu.Unlock()
	questionStore[sessionID] = questionEntry{
		texts:      texts,
		language:   language,
		session:    session,
		userID:     userID,
		storedAt:   now,
		lastAccess: now,
	}
}

func getQuestionFromStore(sessionID string, index int) string {
	questionStoreMu.Lock() // Use Lock instead of RLock to update lastAccess
	defer questionStoreMu.Unlock()
	entry, ok := questionStore[sessionID]
	if !ok || index < 0 || index >= len(entry.texts) {
		return "(question text unavailable)"
	}
	// Update last access time for LRU
	entry.lastAccess = time.Now()
	questionStore[sessionID] = entry
	return entry.texts[index]
}

// getLanguageFromStore returns the language that was stored when the quiz started.
// Falls back to "id" (Indonesian) if the session is not found.
func getLanguageFromStore(sessionID string) string {
	questionStoreMu.RLock()
	defer questionStoreMu.RUnlock()
	if entry, ok := questionStore[sessionID]; ok {
		return entry.language
	}
	return "id"
}

// getSessionFromStore returns the in-memory session (set at StartQuiz, not yet in DB).
func getSessionFromStore(sessionID string) *models.QuizSession {
	questionStoreMu.Lock() // Use Lock to update lastAccess
	defer questionStoreMu.Unlock()
	if entry, ok := questionStore[sessionID]; ok {
		// Update last access time for LRU
		entry.lastAccess = time.Now()
		questionStore[sessionID] = entry
		return entry.session
	}
	return nil
}

// getUserIDFromStore returns the userID stored with the in-memory session.
func getUserIDFromStore(sessionID string) string {
	questionStoreMu.RLock()
	defer questionStoreMu.RUnlock()
	if entry, ok := questionStore[sessionID]; ok {
		return entry.userID
	}
	return ""
}

// getAllQuestionsFromStore returns all question texts for a session.
// Returns a defensive copy to prevent external modification of the slice.
func getAllQuestionsFromStore(sessionID string) []string {
	questionStoreMu.Lock() // Use Lock to update lastAccess
	defer questionStoreMu.Unlock()
	if entry, ok := questionStore[sessionID]; ok {
		// Update last access time for LRU
		entry.lastAccess = time.Now()
		questionStore[sessionID] = entry
		// Return defensive copy
		result := make([]string, len(entry.texts))
		copy(result, entry.texts)
		return result
	}
	return nil
}

func deleteQuestionStore(sessionID string) {
	questionStoreMu.Lock()
	defer questionStoreMu.Unlock()
	delete(questionStore, sessionID)
}

// replaceQuestionInStore replaces a single question text at the given index.
// Uses copy-on-write to prevent data race with concurrent readers.
func replaceQuestionInStore(sessionID string, index int, text string) {
	questionStoreMu.Lock()
	defer questionStoreMu.Unlock()
	entry, ok := questionStore[sessionID]
	if !ok || index < 0 || index >= len(entry.texts) {
		return
	}
	// Copy-on-write to prevent data race with concurrent readers
	newTexts := make([]string, len(entry.texts))
	copy(newTexts, entry.texts)
	newTexts[index] = text
	entry.texts = newTexts
	entry.lastAccess = time.Now() // Update access time
	questionStore[sessionID] = entry
}

// clearQuestionStore removes all entries from the in-memory question store.
// Used when deleting all sessions to prevent memory leaks.
func clearQuestionStore() {
	questionStoreMu.Lock()
	defer questionStoreMu.Unlock()
	questionStore = make(map[string]questionEntry)
}
