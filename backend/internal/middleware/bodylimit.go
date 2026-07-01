package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

const maxBodySize = 64 * 1024 // 64 KB

// BodyLimitMiddleware rejects request bodies larger than maxBodySize.
func BodyLimitMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodySize)
		c.Next()
	}
}
