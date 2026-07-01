package middleware

import (
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// visitor tracks request count and window start for a single IP.
type visitor struct {
	count       int
	windowStart time.Time
}

var (
	visitors    = make(map[string]*visitor)
	mu          sync.Mutex // single mutex — eliminates RLock→Lock TOCTOU race
	cleanupOnce sync.Once  // ensures the cleanup goroutine starts exactly once
)

const (
	rateLimitRequests     = 100
	rateLimitWindow       = time.Minute
	cleanupInterval       = 5 * time.Minute
	cleanupEvictionFactor = 2 // evict entries older than window * this factor
	maxVisitorEntries     = 10000 // cap map size to prevent memory exhaustion DoS
)

// RateLimitMiddleware limits requests to 100 per minute per IP.
// Returns HTTP 429 with Retry-After header when limit is exceeded.
func RateLimitMiddleware() gin.HandlerFunc {
	// Start cleanup goroutine exactly once, regardless of how many times
	// RateLimitMiddleware() is called (e.g. in tests or multiple registrations).
	cleanupOnce.Do(func() {
		go func() {
			ticker := time.NewTicker(cleanupInterval)
			defer ticker.Stop()
			for range ticker.C {
				cleanupVisitors()
			}
		}()
	})

	return func(c *gin.Context) {
		// Skip rate limiting for CORS preflight requests so OPTIONS never counts
		// against a client's quota.
		if c.Request.Method == http.MethodOptions {
			c.Next()
			return
		}

		ip := c.ClientIP()
		now := time.Now()

		mu.Lock()
		v, exists := visitors[ip]
		if !exists || now.Sub(v.windowStart) >= rateLimitWindow {
			// Evict stale entries if the map is getting too large
			if !exists && len(visitors) >= maxVisitorEntries {
				cleanupVisitorsLocked(now)
			}
			// If still over capacity after cleanup, reject unknown IPs
			if !exists && len(visitors) >= maxVisitorEntries {
				mu.Unlock()
				c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
					"error": "Rate limit exceeded. Try again later.",
					"code":  "RATE_LIMITED",
				})
				return
			}
			v = &visitor{count: 1, windowStart: now}
			visitors[ip] = v
			mu.Unlock()
			setRateLimitHeaders(c, rateLimitRequests-1, v.windowStart)
			c.Next()
			return
		}
		v.count++
		count := v.count
		windowStart := v.windowStart
		mu.Unlock()

		if count > rateLimitRequests {
			retryAfter := rateLimitWindow - now.Sub(windowStart)
			c.Header("Retry-After", fmt.Sprintf("%d", int(retryAfter.Seconds())))
			c.Header("X-RateLimit-Limit", "100")
			c.Header("X-RateLimit-Remaining", "0")
			c.Header("X-RateLimit-Reset", windowStart.Add(rateLimitWindow).Format(http.TimeFormat))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error":               "Rate limit exceeded. Try again later.",
				"code":                "RATE_LIMITED",
				"retry_after_seconds": int(retryAfter.Seconds()),
			})
			return
		}

		setRateLimitHeaders(c, rateLimitRequests-count, windowStart)
		c.Next()
	}
}

func setRateLimitHeaders(c *gin.Context, remaining int, windowStart time.Time) {
	c.Header("X-RateLimit-Limit", "100")
	c.Header("X-RateLimit-Remaining", fmt.Sprintf("%d", remaining))
	if !windowStart.IsZero() {
		c.Header("X-RateLimit-Reset", windowStart.Add(rateLimitWindow).Format(http.TimeFormat))
	}
}

func cleanupVisitors() {
	mu.Lock()
	defer mu.Unlock()
	cleanupVisitorsLocked(time.Now())
}

// cleanupVisitorsLocked evicts stale entries. Caller must hold mu.
func cleanupVisitorsLocked(now time.Time) {
	for ip, v := range visitors {
		if now.Sub(v.windowStart) >= rateLimitWindow*cleanupEvictionFactor {
			delete(visitors, ip)
		}
	}
}
