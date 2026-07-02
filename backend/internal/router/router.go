package router

import (
	"github.com/gin-gonic/gin"

	"navisha-learn/internal/auth"
	"navisha-learn/internal/correction"
	"navisha-learn/internal/database"
	"navisha-learn/internal/handlers"
	"navisha-learn/internal/middleware"
	appQuiz "navisha-learn/internal/quiz"
	"navisha-learn/internal/repository"
)

// Setup creates the Gin engine and registers all routes.
func Setup(chRepo *repository.ChapterRepo, pRepo *repository.ProgressRepo, qRepo *repository.QuizRepo, quizSvc *appQuiz.Service, correctionSvc *correction.Service, correctionRepo *repository.CorrectionRepo) *gin.Engine {
	// gin.Default() already registers Logger and Recovery middleware.
	// Using gin.New() + explicit middleware gives full control without duplication.
	r := gin.New()
	r.Use(gin.Logger())
	r.Use(gin.Recovery())
	r.Use(middleware.CORSMiddleware())
	r.Use(middleware.SecurityHeadersMiddleware())
	r.Use(middleware.RequestIDMiddleware())
	r.Use(middleware.LoggingMiddleware())
	r.Use(middleware.BodyLimitMiddleware())
	r.Use(middleware.TimeoutMiddleware())
	r.Use(middleware.RateLimitMiddleware())
	r.Use(auth.AuthMiddleware())

	// Initialize handlers
	chHandler := handlers.NewChapterHandler(chRepo, pRepo)
	pHandler := handlers.NewProgressHandler(chRepo, pRepo)
	qHandler := handlers.NewQuizHandler(quizSvc)
	crHandler := handlers.NewCorrectionHandler(correctionSvc, correctionRepo)

	// API v1 group
	v1 := r.Group("/api/v1")

	// Readiness check — verifies DB connectivity
	v1.GET("/health", func(c *gin.Context) {
		if err := database.DB.Ping(); err != nil {
			c.JSON(503, gin.H{"status": "unhealthy", "error": "database unreachable"})
			return
		}
		c.JSON(200, gin.H{"status": "healthy"})
	})

	// Auth routes
	auth.RegisterRoutes(v1)

	// API v1 group (read access allowed without auth; mutation endpoints also block guests)
	v1.GET("/chapters", chHandler.ListChapters)
	v1.GET("/chapters/:slug", chHandler.GetChapter)
	v1.GET("/chapters/:slug/images/:file", chHandler.GetImage)
	v1.POST("/chapters/:slug/complete", auth.RequireAuth, chHandler.MarkComplete)

	// Progress routes — scoped to authenticated user
	v1.GET("/progress", auth.RequireAuth, pHandler.GetProgress)

	// Quiz routes
	v1.POST("/quiz/start", qHandler.StartQuiz)
	v1.GET("/quiz/history", qHandler.GetHistory)
	v1.DELETE("/quiz/history", qHandler.DeleteAllHistory)
	v1.POST("/quiz/:session_id/answer", qHandler.AnswerQuestion)
	v1.POST("/quiz/:session_id/regenerate/:question_index", qHandler.RegenerateQuestion)
	v1.GET("/quiz/:session_id/result", qHandler.GetResult)
	v1.DELETE("/quiz/:session_id", qHandler.DeleteSession)

	// Correction routes
	v1.POST("/correction/correct", crHandler.Correct)
	v1.GET("/correction/history", crHandler.GetHistory)
	v1.GET("/correction/history/:id", crHandler.GetHistoryByID)
	v1.DELETE("/correction/history", crHandler.DeleteAllHistory)
	v1.DELETE("/correction/history/:id", crHandler.DeleteSession)

	return r
}
