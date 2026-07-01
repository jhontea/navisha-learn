package middleware

import (
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

// allowedOrigins returns the set of permitted origins from the CORS_ORIGINS
// environment variable (comma-separated). Falls back to localhost:3000 in dev.
func allowedOrigins() map[string]bool {
	raw := os.Getenv("CORS_ORIGINS")
	origins := map[string]bool{}
	if raw == "" {
		// development default
		origins["http://localhost:3000"] = true
		return origins
	}
	for _, o := range strings.Split(raw, ",") {
		o = strings.TrimSpace(o)
		if o != "" {
			origins[o] = true
		}
	}
	return origins
}

// CORSMiddleware sets CORS headers, restricting allowed origins to an explicit
// allowlist rather than the insecure wildcard "*".
func CORSMiddleware() gin.HandlerFunc {
	origins := allowedOrigins()

	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		if origins[origin] {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Vary", "Origin")
			c.Header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
			c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
			c.Header("Access-Control-Allow-Credentials", "true")
		}

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}

