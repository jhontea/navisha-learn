package middleware

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

const requestTimeout = 300 * time.Second

// TimeoutMiddleware cancels the request context after 300 seconds (5 min).
// This accommodates LLM-backed endpoints that may take minutes to respond.
func TimeoutMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), requestTimeout)
		defer cancel()

		c.Request = c.Request.WithContext(ctx)
		c.Next()

		// If the context expired and no response was written yet, return 504.
		if ctx.Err() == context.DeadlineExceeded && !c.Writer.Written() {
			c.AbortWithStatusJSON(http.StatusGatewayTimeout, gin.H{
				"error": "Request timeout. Please try again.",
				"code":  "TIMEOUT",
			})
		}
	}
}
