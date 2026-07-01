package handlers

import (
	"fmt"
	"log"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"navisha-learn/internal/auth"
	"navisha-learn/internal/correction"
	"navisha-learn/internal/models"
	"navisha-learn/internal/repository"
)

// CorrectionHandler handles English correction endpoints.
type CorrectionHandler struct {
	correctionService *correction.Service
	correctionRepo    *repository.CorrectionRepo
}

// NewCorrectionHandler creates a new handler.
func NewCorrectionHandler(svc *correction.Service, repo *repository.CorrectionRepo) *CorrectionHandler {
	return &CorrectionHandler{correctionService: svc, correctionRepo: repo}
}

// Correct handles POST /api/v1/correction/correct
func (h *CorrectionHandler) Correct(c *gin.Context) {
	var req models.CorrectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request body. Field 'text' is required.",
			"code":  "BAD_REQUEST",
		})
		return
	}

	// Validate text length: 5-2000 characters (rune count for multi-byte safety)
	runeCount := len([]rune(req.Text))
	if runeCount < 5 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Text is too short. Please provide at least 5 characters.",
			"code":  "TEXT_TOO_SHORT",
		})
		return
	}
	if runeCount > 2000 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Text is too long. Please provide at most 2000 characters.",
			"code":  "TEXT_TOO_LONG",
		})
		return
	}

	// Normalize language — default to Indonesian
	if req.Language != "en" {
		req.Language = "id"
	}

	result, err := h.correctionService.Correct(c.Request.Context(), req.Text, req.Language)
	if err != nil {
		log.Printf("ERROR Correct text_len=%d: %v", runeCount, err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to correct text. Please try again.",
			"code":  "LLM_ERROR",
		})
		return
	}

	// Save to history with full details first, then respond.
	historyItem := &models.CorrectionHistoryItem{
		Original:     req.Text,
		Corrected:    result.Corrected,
		OverallScore: result.OverallScore,
		Difficulty:   result.DifficultyLevel,
		Language:     req.Language,
		Details:      result,
	}
	if err := h.correctionRepo.Save(historyItem, auth.GetUserID(c)); err != nil {
		log.Printf("WARN: Failed to save correction history: %v", err)
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

// GetHistoryByID handles GET /api/v1/correction/history/:id
func (h *CorrectionHandler) GetHistoryByID(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid correction ID.",
			"code":  "BAD_REQUEST",
		})
		return
	}
	item, err := h.correctionRepo.GetByID(id)
	if err != nil {
		log.Printf("ERROR GetHistoryByID id=%d: %v", id, err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to load correction details.",
			"code":  "DB_ERROR",
		})
		return
	}
	if item == nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Correction history not found.",
			"code":  "NOT_FOUND",
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": item})
}

// GetHistory handles GET /api/v1/correction/history
func (h *CorrectionHandler) GetHistory(c *gin.Context) {
	items, err := h.correctionRepo.GetAll(auth.GetUserID(c))
	if err != nil {
		log.Printf("ERROR GetHistory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to load correction history.",
			"code":  "DB_ERROR",
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": items})
}

// DeleteSession handles DELETE /api/v1/correction/history/:id
func (h *CorrectionHandler) DeleteSession(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid correction ID.",
			"code":  "BAD_REQUEST",
		})
		return
	}
	if err := h.correctionRepo.DeleteOne(id, auth.GetUserID(c)); err != nil {
		log.Printf("ERROR DeleteSession id=%d: %v", id, err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to delete correction history.",
			"code":  "DB_ERROR",
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"deleted": fmt.Sprintf("%d", id)}})
}

// DeleteAllHistory handles DELETE /api/v1/correction/history
func (h *CorrectionHandler) DeleteAllHistory(c *gin.Context) {
	if err := h.correctionRepo.DeleteAll(auth.GetUserID(c)); err != nil {
		log.Printf("ERROR DeleteAllHistory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to delete all correction history.",
			"code":  "DB_ERROR",
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"deleted": "all"}})
}
