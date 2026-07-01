// Package openrouter provides retry utilities with exponential backoff.
package openrouter

import (
	"errors"
	"math/rand"
	"net"
	"time"
)

// Default retry configuration.
const (
	BaseDelay  = 1 * time.Second
	Multiplier = 2
	MaxDelay   = 10 * time.Second
	JitterPct  = 0.25 // ±25%
)

// IsRetryable returns true if the error warrants a retry.
// Retries: 5xx server errors, network errors, timeout errors.
// Does NOT retry: 4xx client errors.
func IsRetryable(err error) bool {
	if err == nil {
		return false
	}

	var netErr net.Error
	if errors.As(err, &netErr) {
		// Retry network errors and timeouts
		return true
	}

	// Check for 5xx API errors via string matching on message
	errStr := err.Error()
	if len(errStr) > 14 && errStr[:14] == "openrouter API" {
		// Extract status code from "openrouter API error (status 5xx): ..."
		// Simple heuristic: 5xx errors start with "5"
		start := -1
		for i := 0; i < len(errStr)-4; i++ {
			if errStr[i] == '(' && i+8 <= len(errStr) && errStr[i+1:i+8] == "status " {
				start = i + 8
				break
			}
		}
		if start > 0 && start < len(errStr) && errStr[start] == '5' {
			return true
		}
		return false
	}

	// Default: retry on unknown errors (might be transient)
	return false
}

// BackoffDelay calculates the delay for a given retry attempt.
func BackoffDelay(attempt int) time.Duration {
	delay := BaseDelay
	for i := 0; i < attempt; i++ {
		delay *= Multiplier
	}
	if delay > MaxDelay {
		delay = MaxDelay
	}

	// Add jitter: ±25%
	jitter := time.Duration(rand.Float64()*2*JitterPct*float64(delay) - JitterPct*float64(delay))
	delay += jitter

	if delay < 0 {
		delay = 0
	}
	return delay
}
