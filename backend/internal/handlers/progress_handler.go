package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"navisha-learn/internal/auth"
	"navisha-learn/internal/models"
	"navisha-learn/internal/repository"
)

// ProgressHandler handles progress-related endpoints.
type ProgressHandler struct {
	chapterRepo *repository.ChapterRepo
	progressRepo *repository.ProgressRepo
}

// NewProgressHandler creates a new handler.
func NewProgressHandler(chRepo *repository.ChapterRepo, pRepo *repository.ProgressRepo) *ProgressHandler {
	return &ProgressHandler{
		chapterRepo:  chRepo,
		progressRepo: pRepo,
	}
}

// GetProgress handles GET /api/v1/progress
func (h *ProgressHandler) GetProgress(c *gin.Context) {
	userID := auth.GetUserID(c)

	entries, err := h.progressRepo.GetAll(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch progress", "code": "DB_ERROR"})
		return
	}

	total, err := h.chapterRepo.Count()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch chapter count", "code": "DB_ERROR"})
		return
	}

	completed, err := h.progressRepo.CompletedCount(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch completed count", "code": "DB_ERROR"})
		return
	}

	percentage := 0.0
	if total > 0 {
		percentage = float64(completed) / float64(total) * 100
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"entries": entries,
			"summary": models.ProgressSummary{
				TotalChapters: total,
				Completed:     completed,
				Percentage:    percentage,
			},
		},
	})
}
