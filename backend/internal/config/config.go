package config

import (
	"log"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

// Config holds application configuration from environment variables.
type Config struct {
	Port             string
	DatabaseURL      string
	ContentDir       string
	// LLM provider selection: "openrouter" (default) or "deepseek"
	LLMProvider      string
	OpenRouterAPIKey string
	OpenRouterModel  string
	DeepSeekAPIKey   string
	DeepSeekModel    string
	// Google OAuth
	GoogleClientID     string
	GoogleClientSecret string
	GoogleRedirectURL  string
	FrontendURL        string
	// Telegram bot
	TelegramBotToken      string
	TelegramAllowedUsers string
}

// Load reads environment variables and returns a Config.
func Load() *Config {
	// Load .env file if it exists (silently ignore if not found)
	_ = godotenv.Load()

	cfg := &Config{
		Port:             getEnv("PORT", "9200"),
		DatabaseURL:      getEnv("DATABASE_URL", "postgres://localhost:5432/navisha"),
		ContentDir:       getEnv("CONTENT_DIR", "../notes"),
		LLMProvider:      getEnv("LLM_PROVIDER", "openrouter"),
		OpenRouterAPIKey: os.Getenv("OPENROUTER_API_KEY"),
		OpenRouterModel:  getEnv("OPENROUTER_MODEL", "openrouter/owl-alpha"),
		DeepSeekAPIKey:   os.Getenv("DEEPSEEK_API_KEY"),
		DeepSeekModel:    getEnv("DEEPSEEK_MODEL", "deepseek-chat"),
	}

	cfg.TelegramBotToken = os.Getenv("TELEGRAM_BOT_TOKEN")
	cfg.TelegramAllowedUsers = getEnv("TELEGRAM_ALLOWED_USERS", "")

	switch cfg.LLMProvider {
	case "deepseek":
		if cfg.DeepSeekAPIKey == "" {
			log.Fatal("FATAL: DEEPSEEK_API_KEY environment variable is required when LLM_PROVIDER=deepseek")
		}
	case "openrouter":
		if cfg.OpenRouterAPIKey == "" {
			log.Fatal("FATAL: OPENROUTER_API_KEY environment variable is required when LLM_PROVIDER=openrouter")
		}
	default:
		log.Fatalf("FATAL: Unknown LLM_PROVIDER=%q. Valid values: openrouter, deepseek", cfg.LLMProvider)
	}

	// Apply GIN_MODE from environment if set
	if mode := os.Getenv("GIN_MODE"); mode != "" {
		gin.SetMode(mode)
	}

	current = cfg

	return cfg
}

// current is the most recently loaded config. Stored so non-cmd packages
// (handlers, etc.) can read config without threading the value everywhere.
var current *Config

// Get returns the most recently loaded Config, or a freshly built default
// if Load hasn't run yet (useful for tests).
func Get() *Config {
	if current != nil {
		return current
	}
	return &Config{ContentDir: "../notes"}
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok {
		return val
	}
	return fallback
}
