package quiz

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"navisha-learn/internal/models"
	"navisha-learn/pkg/openrouter"
)

// buildMockLLMResponse wraps content in an OpenRouter-compatible chat response.
func buildMockLLMResponse(content string) string {
	b, _ := json.Marshal(content)
	return `{"choices":[{"message":{"content":` + string(b) + `}}]}`
}

func TestGenerator_GenerateQuestions_Success(t *testing.T) {
	questions := []map[string]string{
		{"question": "What is Go?"},
		{"question": "What is a goroutine?"},
	}
	questionsJSON, _ := json.Marshal(questions)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(buildMockLLMResponse(string(questionsJSON))))
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	gen := NewGenerator(client)

	chapter := &models.Chapter{
		ID:      "ch-1",
		Title:   "Introduction",
		Slug:    "01-introduction",
		Content: "Go is a programming language. Goroutines are lightweight threads.",
	}

	got, err := gen.GenerateQuestions(context.Background(), chapter, "basic", 2, "en")
	if err != nil {
		t.Fatalf("GenerateQuestions returned error: %v", err)
	}
	if len(got) != 2 {
		t.Errorf("expected 2 questions, got %d", len(got))
	}
	if got[0].Question != "What is Go?" {
		t.Errorf("expected 'What is Go?', got '%s'", got[0].Question)
	}
	if got[0].Index != 0 || got[1].Index != 1 {
		t.Errorf("expected indices 0 and 1, got %d and %d", got[0].Index, got[1].Index)
	}
}

func TestGenerator_GenerateQuestions_RetryOnInvalidJSON(t *testing.T) {
	// First response is invalid JSON; second (retry) is valid.
	callCount := 0
	validQuestions := `[{"question":"Retry question?"}]`

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		callCount++
		if callCount == 1 {
			w.Write([]byte(buildMockLLMResponse("not valid json")))
		} else {
			w.Write([]byte(buildMockLLMResponse(validQuestions)))
		}
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	gen := NewGenerator(client)

	chapter := &models.Chapter{
		ID:      "ch-2",
		Title:   "Retry Test",
		Slug:    "02-retry",
		Content: "Some content.",
	}

	got, err := gen.GenerateQuestions(context.Background(), chapter, "basic", 1, "id")
	if err != nil {
		t.Fatalf("expected retry to succeed, got error: %v", err)
	}
	if len(got) != 1 {
		t.Errorf("expected 1 question, got %d", len(got))
	}
	if callCount != 2 {
		t.Errorf("expected 2 LLM calls (initial + retry), got %d", callCount)
	}
}

func TestGenerator_GenerateQuestions_InvalidJSON(t *testing.T) {
	// Both initial and retry return invalid JSON — should return error.
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(buildMockLLMResponse("not valid json at all")))
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	gen := NewGenerator(client)

	chapter := &models.Chapter{
		ID:      "ch-3",
		Title:   "Error Test",
		Slug:    "03-error",
		Content: "Some content.",
	}

	_, err := gen.GenerateQuestions(context.Background(), chapter, "basic", 1, "id")
	if err == nil {
		t.Error("expected error for persistently invalid JSON, got nil")
	}
}

func TestGenerator_GenerateQuestions_MarkdownWrapped(t *testing.T) {
	// LLM wraps JSON in markdown code fences — util.CleanJSON should strip them.
	wrapped := "```json\n[{\"question\": \"Test question?\"}]\n```"

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(buildMockLLMResponse(wrapped)))
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	gen := NewGenerator(client)

	chapter := &models.Chapter{
		ID:      "ch-4",
		Title:   "Markdown Test",
		Slug:    "04-markdown",
		Content: "Some content.",
	}

	got, err := gen.GenerateQuestions(context.Background(), chapter, "basic", 1, "id")
	if err != nil {
		t.Fatalf("GenerateQuestions returned error: %v", err)
	}
	if len(got) != 1 {
		t.Errorf("expected 1 question, got %d", len(got))
	}
	if got[0].Question != "Test question?" {
		t.Errorf("expected 'Test question?', got '%s'", got[0].Question)
	}
}
