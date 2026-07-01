// Package openrouter provides a circuit breaker for the OpenRouter API client.
package openrouter

import (
	"errors"
	"sync"
	"time"
)

// Circuit states
const (
	StateClosed   = "state_closed"
	StateOpen     = "state_open"
	StateHalfOpen = "state_half_open"
)

var (
	// ErrServiceOpen is returned when the circuit breaker is open.
	ErrServiceOpen = errors.New("circuit breaker is open: service unavailable")
)

// CircuitBreaker protects the OpenRouter API from cascading failures.
type CircuitBreaker struct {
	mu              sync.Mutex
	state           string
	failureCount    int
	lastFailureTime time.Time
	threshold       int           // failures before opening
	resetTimeout    time.Duration // time in open state before half-open
}

// NewCircuitBreaker creates a new circuit breaker.
func NewCircuitBreaker(threshold int, resetTimeout time.Duration) *CircuitBreaker {
	return &CircuitBreaker{
		state:        StateClosed,
		threshold:    threshold,
		resetTimeout: resetTimeout,
	}
}

// CanExecute checks if a request can proceed. Returns an error if circuit is open.
func (cb *CircuitBreaker) CanExecute() error {
	cb.mu.Lock()
	defer cb.mu.Unlock()

	switch cb.state {
	case StateClosed:
		return nil
	case StateOpen:
		if time.Since(cb.lastFailureTime) >= cb.resetTimeout {
			cb.state = StateHalfOpen
			return nil
		}
		return ErrServiceOpen
	case StateHalfOpen:
		return nil
	}
	return nil
}

// RecordSuccess records a successful request.
// Resets failure count regardless of state so transient failures
// don't accumulate toward the threshold after the service recovers.
func (cb *CircuitBreaker) RecordSuccess() {
	cb.mu.Lock()
	defer cb.mu.Unlock()

	cb.failureCount = 0
	if cb.state == StateHalfOpen {
		cb.state = StateClosed
	}
}

// RecordFailure records a failed request.
func (cb *CircuitBreaker) RecordFailure() {
	cb.mu.Lock()
	defer cb.mu.Unlock()

	cb.failureCount++
	cb.lastFailureTime = time.Now()

	if cb.state == StateHalfOpen || cb.failureCount >= cb.threshold {
		cb.state = StateOpen
	}
}

// State returns the current state string.
func (cb *CircuitBreaker) State() string {
	cb.mu.Lock()
	defer cb.mu.Unlock()
	return cb.state
}
