package handlers

import (
	"net/http"
	"regexp"

	"github.com/gin-gonic/gin"

	"navisha-learn/internal/auth"
	"navisha-learn/internal/repository"
)

// slugPattern matches valid chapter slugs: lowercase letters, digits, and hyphens only.
var slugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9\-]{0,99}$`)

// ChapterHandler handles chapter-related endpoints.
type ChapterHandler struct {
	repo         *repository.ChapterRepo
	progressRepo *repository.ProgressRepo
}

// NewChapterHandler creates a new handler.
func NewChapterHandler(repo *repository.ChapterRepo, pRepo *repository.ProgressRepo) *ChapterHandler {
	return &ChapterHandler{repo: repo, progressRepo: pRepo}
}

// ListChapters handles GET /api/v1/chapters
func (h *ChapterHandler) ListChapters(c *gin.Context) {
	chapters, err := h.repo.ListAll()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch chapters", "code": "DB_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": chapters})
}

// GetChapter handles GET /api/v1/chapters/{slug}
func (h *ChapterHandler) GetChapter(c *gin.Context) {
	slug := c.Param("slug")
	if !slugPattern.MatchString(slug) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid chapter slug", "code": "BAD_REQUEST"})
		return
	}
	chapter, err := h.repo.GetBySlug(slug)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch chapter", "code": "DB_ERROR"})
		return
	}
	if chapter == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chapter not found", "code": "NOT_FOUND"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": chapter})
}

// MarkComplete handles POST /api/v1/chapters/{slug}/complete
func (h *ChapterHandler) MarkComplete(c *gin.Context) {
	slug := c.Param("slug")
	if !slugPattern.MatchString(slug) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid chapter slug", "code": "BAD_REQUEST"})
		return
	}
	chapter, err := h.repo.GetBySlug(slug)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch chapter", "code": "DB_ERROR"})
		return
	}
	if chapter == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chapter not found", "code": "NOT_FOUND"})
		return
	}

	progress, err := h.progressRepo.MarkCompleted(chapter.ID, auth.GetUserID(c))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update progress", "code": "DB_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": progress})
}
