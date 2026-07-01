// Package openrouter provides a semaphore for limiting concurrent LLM calls.
package openrouter

import (
	"context"
	"errors"
	"sync"
	"time"
)

var (
	// ErrConcurrencyLimit is returned when the semaphore queue is full.
	ErrConcurrencyLimit = errors.New("concurrency limit reached: too many concurrent LLM calls")
)

// Semaphore limits the number of concurrent LLM API calls.
type Semaphore struct {
	ch chan struct{}
}

// NewSemaphore creates a new semaphore with the given capacity.
func NewSemaphore(maxConcurrent int) *Semaphore {
	return &Semaphore{
		ch: make(chan struct{}, maxConcurrent),
	}
}

// Acquire blocks until a slot is available or the context is cancelled.
// Returns ErrConcurrencyLimit if the context deadline is exceeded.
func (s *Semaphore) Acquire(ctx context.Context) error {
	select {
	case s.ch <- struct{}{}:
		return nil
	case <-ctx.Done():
		return ErrConcurrencyLimit
	}
}

// AcquireWithTimeout tries to acquire a slot within the given timeout.
func (s *Semaphore) AcquireWithTimeout(timeout time.Duration) error {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	return s.Acquire(ctx)
}

// Release frees a slot.
func (s *Semaphore) Release() {
	select {
	case <-s.ch:
	default:
		// Double-release detected — this indicates a bug in the caller.
		// Panic immediately so the issue is caught in development/testing.
		panic("openrouter: Release() called without matching Acquire()")
	}
}

// Available returns the number of available slots.
func (s *Semaphore) Available() int {
	return cap(s.ch) - len(s.ch)
}

// MaxConcurrent returns the maximum capacity.
func (s *Semaphore) MaxConcurrent() int {
	return cap(s.ch)
}

// WaitGroup wraps sync.WaitGroup for tracking pending LLM calls.
type WaitGroup struct {
	wg sync.WaitGroup
}

// NewWaitGroup creates a new WaitGroup.
func NewWaitGroup() *WaitGroup {
	return &WaitGroup{}
}

// Add increments the counter.
func (w *WaitGroup) Add() {
	w.wg.Add(1)
}

// Done decrements the counter.
func (w *WaitGroup) Done() {
	w.wg.Done()
}

// Wait blocks until all pending calls complete.
func (w *WaitGroup) Wait() {
	w.wg.Wait()
}
