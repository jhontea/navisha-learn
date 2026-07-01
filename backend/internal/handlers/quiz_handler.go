package handlers

import (
	"errors"
	"log"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"navisha-learn/internal/auth"
	appQuiz "navisha-learn/internal/quiz"
)

// QuizHandler handles quiz-related endpoints.
type QuizHandler struct {
	quizService *appQuiz.Service
}

// NewQuizHandler creates a new handler.
func NewQuizHandler(svc *appQuiz.Service) *QuizHandler {
	return &QuizHandler{quizService: svc}
}

// StartQuiz handles POST /api/v1/quiz/start
func (h *QuizHandler) StartQuiz(c *gin.Context) {
	var req struct {
		ChapterID  string `json:"chapter_id" binding:"required"`
		Difficulty string `json:"difficulty" binding:"required"`
		Count      int    `json:"count"`
		Language   string `json:"language"` // "id" or "en", defaults to "id"
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body", "code": "BAD_REQUEST"})
		return
	}

	// Validate difficulty
	validDifficulties := map[string]bool{"basic": true, "intermediate": true, "advanced": true}
	if !validDifficulties[req.Difficulty] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid difficulty. Must be basic, intermediate, or advanced", "code": "BAD_REQUEST"})
		return
	}

	// Validate count
	if req.Count <= 0 {
		req.Count = 5
	}
	if req.Count > 20 {
		req.Count = 20
	}

	// Normalise language — default to Indonesian
	if req.Language != "en" {
		req.Language = "id"
	}

	session, questions, err := h.quizService.StartQuiz(c.Request.Context(), req.ChapterID, req.Difficulty, req.Count, req.Language, auth.GetUserID(c))
	if err != nil {
		if errors.Is(err, appQuiz.ErrChapterNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Chapter not found", "code": "NOT_FOUND"})
			return
		}
		log.Printf("ERROR StartQuiz chapter=%s difficulty=%s count=%d: %v", req.ChapterID, req.Difficulty, req.Count, err)
		// Never expose internal error details (may contain API keys, DB info, etc.)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate quiz. Please try again.", "code": "LLM_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"session_id":      session.ID,
			"chapter_id":      session.ChapterID,
			"difficulty":      session.Difficulty,
			"total_questions": session.TotalQuestions,
			"questions":       questions,
		},
	})
}

// AnswerQuestion handles POST /api/v1/quiz/{session_id}/answer
func (h *QuizHandler) AnswerQuestion(c *gin.Context) {
	sessionID := c.Param("session_id")

	// Validate session ID is a plausible UUID to prevent unnecessary DB lookups.
	if len(sessionID) != 36 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid session ID format", "code": "BAD_REQUEST"})
		return
	}

	var req struct {
		QuestionIndex int    `json:"question_index"`
		Answer        string `json:"answer" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body. Field 'answer' is required.", "code": "BAD_REQUEST"})
		return
	}

	if req.QuestionIndex < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question_index", "code": "BAD_REQUEST"})
		return
	}

	// Enforce minimum answer length server-side (mirrors frontend MIN_ANSWER_LENGTH=50).
	const minAnswerLength = 10 // server-side minimum is more lenient to allow non-Latin scripts
	if len([]rune(req.Answer)) < minAnswerLength {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Answer is too short. Please provide a more complete response.", "code": "ANSWER_TOO_SHORT"})
		return
	}

	// Enforce maximum answer length to prevent DoS via extremely large LLM requests.
	const maxAnswerLength = 10000 // ~2000 words
	if len([]rune(req.Answer)) > maxAnswerLength {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Answer is too long. Please limit your response.", "code": "ANSWER_TOO_LONG"})
		return
	}

	answer, err := h.quizService.AnswerQuestion(c.Request.Context(), sessionID, req.QuestionIndex, req.Answer, auth.GetUserID(c))
	if err != nil {
		if errors.Is(err, appQuiz.ErrSessionNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Quiz session not found", "code": "NOT_FOUND"})
			return
		}
		if errors.Is(err, appQuiz.ErrInvalidQuestionIndex) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question index", "code": "BAD_REQUEST"})
			return
		}
		if errors.Is(err, appQuiz.ErrChapterNotFound) {
			c.JSON(http.StatusUnprocessableEntity, gin.H{"error": "Quiz chapter no longer available", "code": "CHAPTER_NOT_FOUND"})
			return
		}
		// Log internally; never expose err.Error() to the client.
		log.Printf("ERROR AnswerQuestion session=%s q=%d: %v", sessionID, req.QuestionIndex, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to evaluate answer. Please try again.", "code": "LLM_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"session_id":     answer.SessionID,
			"question_index": answer.QuestionIndex,
			"is_correct":     answer.IsCorrect,
			"feedback":       answer.Feedback,
			"explanation":    answer.Explanation,
		},
	})
}

// GetResult handles GET /api/v1/quiz/{session_id}/result
func (h *QuizHandler) GetResult(c *gin.Context) {
	sessionID := c.Param("session_id")

	if len(sessionID) != 36 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid session ID format", "code": "BAD_REQUEST"})
		return
	}

	result, err := h.quizService.GetResult(c.Request.Context(), sessionID)
	if err != nil {
		if errors.Is(err, appQuiz.ErrSessionNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Quiz session not found", "code": "NOT_FOUND"})
			return
		}
		// Log the internal error server-side; do not expose it to the client.
		log.Printf("ERROR GetResult session=%s: %v", sessionID, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get result. Please try again.", "code": "DB_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

// GetHistory handles GET /api/v1/quiz/history
func (h *QuizHandler) GetHistory(c *gin.Context) {
	history, err := h.quizService.GetHistory(c.Request.Context(), auth.GetUserID(c))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get history", "code": "DB_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": history})
}

// DeleteSession handles DELETE /api/v1/quiz/:session_id
func (h *QuizHandler) DeleteSession(c *gin.Context) {
	sessionID := c.Param("session_id")
	if len(sessionID) != 36 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid session ID format", "code": "BAD_REQUEST"})
		return
	}
	if err := h.quizService.DeleteSession(c.Request.Context(), sessionID, auth.GetUserID(c)); err != nil {
		log.Printf("ERROR DeleteSession session=%s: %v", sessionID, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete session", "code": "DB_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"deleted": sessionID}})
}

// DeleteAllHistory handles DELETE /api/v1/quiz/history
func (h *QuizHandler) DeleteAllHistory(c *gin.Context) {
	if err := h.quizService.DeleteAllSessions(c.Request.Context(), auth.GetUserID(c)); err != nil {
		log.Printf("ERROR DeleteAllHistory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete history", "code": "DB_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"deleted": "all"}})
}

// RegenerateQuestion handles POST /api/v1/quiz/:session_id/regenerate/:question_index
func (h *QuizHandler) RegenerateQuestion(c *gin.Context) {
	sessionID := c.Param("session_id")
	if len(sessionID) != 36 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid session ID format", "code": "BAD_REQUEST"})
		return
	}

	qiStr := c.Param("question_index")
	questionIndex, err := strconv.Atoi(qiStr)
	if err != nil || questionIndex < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question_index", "code": "BAD_REQUEST"})
		return
	}

	question, err := h.quizService.RegenerateQuestion(c.Request.Context(), sessionID, questionIndex)
	if err != nil {
		if errors.Is(err, appQuiz.ErrSessionNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Quiz session not found", "code": "NOT_FOUND"})
			return
		}
		log.Printf("ERROR RegenerateQuestion session=%s q=%d: %v", sessionID, questionIndex, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to regenerate question. Please try again.", "code": "LLM_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{
		"index":    question.Index,
		"question": question.Question,
	}})
}
