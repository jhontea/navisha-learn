package middleware

import (
	"fmt"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// LoggingMiddleware logs every request with method, path, status code, and latency.
func LoggingMiddleware() gin.HandlerFunc {
	return gin.LoggerWithFormatter(func(param gin.LogFormatterParams) string {
		// Sanitize path to prevent log injection via newline/carriage return characters.
		safePath := sanitizeLog(param.Path)
		return fmt.Sprintf("%s - [%s] \"%s %s %s %d %s\"\n",
			param.ClientIP,
			param.TimeStamp.Format(time.RFC1123),
			param.Method,
			safePath,
			param.Request.Proto,
			param.StatusCode,
			param.Latency,
		)
	})
}

// sanitizeLog escapes control characters to prevent log injection attacks.
func sanitizeLog(s string) string {
	s = strings.ReplaceAll(s, "\n", "\\n")
	s = strings.ReplaceAll(s, "\r", "\\r")
	s = strings.ReplaceAll(s, "\t", "\\t")
	return s
}
