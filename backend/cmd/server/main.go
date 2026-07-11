package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"navisha-learn/internal/config"
	"navisha-learn/internal/content"
	"navisha-learn/internal/correction"
	"navisha-learn/internal/database"
	appQuiz "navisha-learn/internal/quiz"
	"navisha-learn/internal/repository"
	"navisha-learn/internal/tgbot"
	"navisha-learn/internal/router"
	openrouter "navisha-learn/pkg/openrouter"
)

func main() {
	// 1. Load config
	cfg := config.Load()
	log.Printf("Config loaded. Port=%s DB=%s Provider=%s", cfg.Port, cfg.DatabaseURL, cfg.LLMProvider)

	// 2. Open database
	if err := database.Open(cfg.DatabaseURL); err != nil {
		log.Fatalf("FATAL: Failed to open database: %v", err)
	}
	// Safety net: close DB if a fatal error below calls os.Exit before explicit Close.
	// The explicit Close() at the end ensures proper shutdown ordering (after LLM wait).
	defer database.Close()

	// 3. Migrate
	if err := database.Migrate(); err != nil {
		log.Fatalf("FATAL: Migration failed: %v", err)
	}
	log.Println("Database migrated successfully")

	// 4. Parse content
	log.Printf("Parsing content from: %s", cfg.ContentDir)
	chapters, err := content.ParseAll(cfg.ContentDir)
	if err != nil {
		log.Fatalf("FATAL: Content parsing failed: %v", err)
	}
	log.Printf("Parsed %d chapters", len(chapters))

	// 5. Upsert chapters to DB (prepared statements initialized here)
	chRepo, err := repository.NewChapterRepo()
	if err != nil {
		log.Fatalf("FATAL: Failed to initialize chapter repo: %v", err)
	}
	defer chRepo.Close()
	for _, ch := range chapters {
		if err := chRepo.Upsert(ch); err != nil {
			log.Fatalf("FATAL: Failed to upsert chapter %s: %v", ch.Slug, err)
		}
	}
	log.Println("Chapters loaded into database")

	// 6. Initialize LLM client (with circuit breaker + semaphore)
	var orClient *openrouter.Client
	switch cfg.LLMProvider {
	case "deepseek":
		log.Printf("Using DeepSeek provider. Model=%s", cfg.DeepSeekModel)
		orClient = openrouter.NewClientWithBaseURL(cfg.DeepSeekAPIKey, cfg.DeepSeekModel, openrouter.DeepSeekBaseURL)
	default:
		log.Printf("Using OpenRouter provider. Model=%s", cfg.OpenRouterModel)
		orClient = openrouter.NewClient(cfg.OpenRouterAPIKey, cfg.OpenRouterModel)
	}

	// 7. Initialize repositories
	pRepo, err := repository.NewProgressRepo()
	if err != nil {
		log.Fatalf("FATAL: Failed to initialize progress repo: %v", err)
	}
	defer pRepo.Close()

	qRepo, err := repository.NewQuizRepo()
	if err != nil {
		log.Fatalf("FATAL: Failed to initialize quiz repo: %v", err)
	}
	defer qRepo.Close()

	// 8. Initialize quiz service
	quizSvc := appQuiz.NewService(orClient, chRepo, qRepo)

	// 9. Initialize correction service
	correctionSvc := correction.NewService(orClient)
	correctionRepo := repository.NewCorrectionRepo()

	// 10. Start Telegram bot (if token configured)
	if cfg.TelegramBotToken != "" {
		bot, err := tgbot.New(cfg.TelegramBotToken, cfg.TelegramAllowedUsers, correctionSvc)
		if err != nil {
			log.Printf("WARN: Failed to start Telegram bot: %v", err)
		} else {
			log.Println("Starting Telegram bot...")
			go bot.Start()
			defer bot.Stop()
		}
	}

	// 11. Setup router
	r := router.Setup(chRepo, pRepo, qRepo, quizSvc, correctionSvc, correctionRepo)

	// 12. Start server with graceful shutdown
	addr := fmt.Sprintf(":%s", cfg.Port)
	srv := &http.Server{
		Addr:         addr,
		Handler:      r,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 310 * time.Second, // slightly longer than request timeout (300s)
		IdleTimeout:  120 * time.Second,
	}

	// Run server in goroutine
	go func() {
		log.Printf("Navisha Learn server starting on %s", addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			// Do NOT use log.Fatalf — it calls os.Exit(1) which skips deferred cleanup.
			log.Printf("ERROR: Server failed: %v", err)
		}
	}()

	// 13. Wait for shutdown signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	sig := <-quit
	log.Printf("Received signal %v — shutting down gracefully...", sig)

	// Shutdown HTTP server first — stop accepting new requests.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("HTTP server shutdown error: %v", err)
	}

	// Wait for any in-flight LLM calls to complete before closing the DB.
	log.Println("Waiting for pending LLM calls to complete...")
	orClient.Wait()
	quizSvc.Shutdown() // stop background eviction goroutine

	// Close database last — all writes from LLM calls are now done.
	if err := database.Close(); err != nil {
		log.Printf("Database close error: %v", err)
	}

	log.Println("Navisha Learn stopped gracefully")
}
