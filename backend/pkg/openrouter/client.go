// Package openrouter provides a client for the OpenRouter API.
package openrouter

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

const (
	// OpenRouterBaseURL is the OpenRouter API base URL.
	OpenRouterBaseURL = "https://openrouter.ai/api/v1"
	// DeepSeekBaseURL is the DeepSeek API base URL (OpenAI-compatible).
	DeepSeekBaseURL = "https://api.deepseek.com/v1"
	// ChatCompletionsEndpoint is the chat completions endpoint.
	ChatCompletionsEndpoint = "/chat/completions"
	// DefaultModel is the default LLM model.
	DefaultModel = "openrouter/owl-alpha"
	// DefaultTimeout is the HTTP request timeout.
	DefaultTimeout = 310 * time.Second // slightly above middleware 300s
	// SemaphoreCapacity is the max concurrent LLM calls.
	SemaphoreCapacity = 3
)

// ChatMessage represents a single chat message.
type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// ChatRequest represents a chat completions request body.
type ChatRequest struct {
	Model    string        `json:"model"`
	Messages []ChatMessage `json:"messages"`
	MaxTokens int          `json:"max_tokens,omitempty"`
}

// ChatResponse represents a chat completions response body.
type ChatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

// Client communicates with the OpenRouter API.
type Client struct {
	BaseURL        string
	APIKey         string
	Model          string
	HTTPClient     *http.Client
	circuitBreaker *CircuitBreaker
	semaphore      *Semaphore
	wg             *WaitGroup
}

// NewClient constructs a new OpenRouter client with circuit breaker + semaphore.
func NewClient(apiKey, model string) *Client {
	return NewClientWithBaseURL(apiKey, model, OpenRouterBaseURL)
}

// NewClientWithBaseURL constructs a client targeting a custom base URL.
// Use this to point at any OpenAI-compatible API (e.g. DeepSeek).
func NewClientWithBaseURL(apiKey, model, baseURL string) *Client {
	if model == "" {
		model = DefaultModel
	}
	if baseURL == "" {
		baseURL = OpenRouterBaseURL
	}
	return &Client{
		BaseURL:        baseURL,
		APIKey:         apiKey,
		Model:          model,
		HTTPClient:     &http.Client{Timeout: DefaultTimeout},
		circuitBreaker: NewCircuitBreaker(5, 30*time.Second),
		semaphore:      NewSemaphore(SemaphoreCapacity),
		wg:             NewWaitGroup(),
	}
}

// Chat sends a chat completion request with circuit breaker, retry with backoff,
// and concurrency limiting. Uses a default max_tokens of 2048.
func (c *Client) Chat(ctx context.Context, messages []ChatMessage) (string, error) {
	return c.ChatWithMaxTokens(ctx, messages, 0) // 0 = no explicit limit
}

// ChatWithMaxTokens sends a chat completion request with an explicit max_tokens limit.
// Use this to cap LLM output and prevent DoS via extremely long responses.
// Set maxTokens to 0 to use the provider default.
func (c *Client) ChatWithMaxTokens(ctx context.Context, messages []ChatMessage, maxTokens int) (string, error) {
	// Check circuit breaker
	if err := c.circuitBreaker.CanExecute(); err != nil {
		return "", err
	}

	// Acquire semaphore (with timeout)
	if err := c.semaphore.AcquireWithTimeout(5 * time.Second); err != nil {
		// Do NOT record failure — semaphore timeout is client-side throttling,
		// not an LLM server failure. Recording it would trip the circuit breaker
		// under burst traffic even when the LLM is healthy.
		return "", fmt.Errorf("llm concurrency limit: %w", err)
	}
	defer c.semaphore.Release()

	// Track pending call for graceful shutdown
	c.wg.Add()
	defer c.wg.Done()

	// Retry with exponential backoff (max 3 attempts)
	var lastErr error
	for attempt := 0; attempt < 3; attempt++ {
		if attempt > 0 {
			delay := BackoffDelay(attempt)
			select {
			case <-time.After(delay):
			case <-ctx.Done():
				return "", ctx.Err()
			}
		}

		content, err := c.doChat(ctx, messages, maxTokens)
		if err == nil {
			c.circuitBreaker.RecordSuccess()
			return content, nil
		}
		lastErr = err

		// Only retry on retryable errors
		if !IsRetryable(err) {
			break
		}
	}

	c.circuitBreaker.RecordFailure()
	return "", fmt.Errorf("openrouter request failed after retry: %w", lastErr)
}

// Wait blocks until all pending LLM calls complete (for graceful shutdown).
func (c *Client) Wait() {
	c.wg.Wait()
}

// CircuitState returns the current circuit breaker state (for health checks).
func (c *Client) CircuitState() string {
	return c.circuitBreaker.State()
}

// AvailableSlots returns available concurrent LLM call slots.
func (c *Client) AvailableSlots() int {
	return c.semaphore.Available()
}

// truncateBytes returns the first n bytes of data as a string, for logging.
func truncateBytes(data []byte, n int) string {
	if len(data) <= n {
		return string(data)
	}
	return string(data[:n]) + "... (truncated)"
}

func (c *Client) doChat(ctx context.Context, messages []ChatMessage, maxTokens int) (string, error) {
	reqBody := ChatRequest{
		Model:      c.Model,
		Messages:   messages,
		MaxTokens:  maxTokens,
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("failed to marshal request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.BaseURL+ChatCompletionsEndpoint, bytes.NewBuffer(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20)) // 1 MB max
	if err != nil {
		return "", fmt.Errorf("failed to read response body: %w", err)
	}

	if resp.StatusCode >= 400 {
		// Log the full error body server-side only — never propagate to caller
		// to avoid leaking sensitive data (API keys, internal details) to clients.
		log.Printf("OpenRouter API error (status %d): %s", resp.StatusCode, truncateBytes(respBody, 512))
		return "", fmt.Errorf("openrouter API error (status %d)", resp.StatusCode)
	}

	var chatResp ChatResponse
	if err := json.Unmarshal(respBody, &chatResp); err != nil {
		return "", fmt.Errorf("failed to unmarshal response: %w", err)
	}

	if len(chatResp.Choices) == 0 {
		return "", fmt.Errorf("no choices in response")
	}

	content := chatResp.Choices[0].Message.Content
	if strings.TrimSpace(content) == "" {
		log.Printf("WARN: LLM returned empty content. Model=%s Response=%s", c.Model, truncateBytes(respBody, 1024))
		return "", fmt.Errorf("empty response from LLM")
	}

	return content, nil
}
