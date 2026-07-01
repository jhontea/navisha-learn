package correction

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"navisha-learn/pkg/openrouter"
)

// buildMockLLMResponse wraps content in an OpenRouter-compatible chat response.
func buildMockLLMResponse(content string) string {
	b, _ := json.Marshal(content)
	return `{"choices":[{"message":{"content":` + string(b) + `}}]}`
}

func TestBuildSystemPrompt_Indonesian(t *testing.T) {
	prompt := buildSystemPrompt("id")
	if !strings.Contains(prompt, "Bahasa Indonesia") {
		t.Error("expected Indonesian language instruction in prompt")
	}
	if !strings.Contains(prompt, "---USER_CONTENT_START---") {
		t.Error("expected prompt injection defense markers")
	}
}

func TestBuildSystemPrompt_English(t *testing.T) {
	prompt := buildSystemPrompt("en")
	if !strings.Contains(prompt, "English") {
		t.Error("expected English language instruction in prompt")
	}
}

func TestParseCorrectionResponse_Success(t *testing.T) {
	raw := `{
		"original": "He go to school.",
		"corrected": "He goes to school.",
		"grammar_analysis": [
			{
				"issue": "Subject-verb agreement",
				"original": "go",
				"corrected": "goes",
				"rule": "Third person singular subjects require -s/-es verb ending",
				"position": 3
			}
		],
		"vocabulary_tips": [
			{
				"original": "go to school",
				"suggestion": "attend school",
				"reason": "More formal and precise",
				"example": "She attends school every day."
			}
		],
		"overall_score": 65,
		"summary": "Good basic sentence with one grammar error.",
		"detailed_explanation": "The main issue is subject-verb agreement...",
		"difficulty_level": "beginner",
		"estimated_cefr": "A2"
	}`

	result, err := parseCorrectionResponse(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.Original != "He go to school." {
		t.Errorf("expected original 'He go to school.', got '%s'", result.Original)
	}
	if result.Corrected != "He goes to school." {
		t.Errorf("expected corrected 'He goes to school.', got '%s'", result.Corrected)
	}
	if result.OverallScore != 65 {
		t.Errorf("expected score 65, got %d", result.OverallScore)
	}
	if len(result.GrammarAnalysis) != 1 {
		t.Errorf("expected 1 grammar item, got %d", len(result.GrammarAnalysis))
	}
	if len(result.VocabularyTips) != 1 {
		t.Errorf("expected 1 vocab tip, got %d", len(result.VocabularyTips))
	}
	if result.DifficultyLevel != "beginner" {
		t.Errorf("expected difficulty 'beginner', got '%s'", result.DifficultyLevel)
	}
	if result.EstimatedCEFR != "A2" {
		t.Errorf("expected CEFR 'A2', got '%s'", result.EstimatedCEFR)
	}
}

func TestParseCorrectionResponse_MarkdownWrapped(t *testing.T) {
	raw := "```json\n" + `{
		"original": "She don't like it.",
		"corrected": "She doesn't like it.",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 80,
		"summary": "One grammar error.",
		"detailed_explanation": "Explanation here.",
		"difficulty_level": "intermediate",
		"estimated_cefr": "B1"
	}` + "\n```"

	result, err := parseCorrectionResponse(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.Original != "She don't like it." {
		t.Errorf("expected original 'She don't like it.', got '%s'", result.Original)
	}
}

func TestParseCorrectionResponse_EmptyResponse(t *testing.T) {
	_, err := parseCorrectionResponse("")
	if err == nil {
		t.Error("expected error for empty response, got nil")
	}
}

func TestParseCorrectionResponse_InvalidJSON(t *testing.T) {
	_, err := parseCorrectionResponse("not valid json at all")
	if err == nil {
		t.Error("expected error for invalid JSON, got nil")
	}
}

func TestParseCorrectionResponse_ScoreClamping(t *testing.T) {
	raw := `{
		"original": "test",
		"corrected": "test",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 150,
		"summary": "test",
		"detailed_explanation": "test",
		"difficulty_level": "advanced",
		"estimated_cefr": "C2"
	}`

	result, err := parseCorrectionResponse(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.OverallScore != 100 {
		t.Errorf("expected clamped score 100, got %d", result.OverallScore)
	}
}

func TestParseCorrectionResponse_NegativeScore(t *testing.T) {
	raw := `{
		"original": "test",
		"corrected": "test",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": -10,
		"summary": "test",
		"detailed_explanation": "test",
		"difficulty_level": "beginner",
		"estimated_cefr": "A1"
	}`

	result, err := parseCorrectionResponse(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.OverallScore != 0 {
		t.Errorf("expected clamped score 0, got %d", result.OverallScore)
	}
}

func TestParseCorrectionResponse_InvalidDifficulty(t *testing.T) {
	raw := `{
		"original": "test",
		"corrected": "test",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 50,
		"summary": "test",
		"detailed_explanation": "test",
		"difficulty_level": "expert",
		"estimated_cefr": "X1"
	}`

	result, err := parseCorrectionResponse(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.DifficultyLevel != "intermediate" {
		t.Errorf("expected default difficulty 'intermediate', got '%s'", result.DifficultyLevel)
	}
	if result.EstimatedCEFR != "B1" {
		t.Errorf("expected default CEFR 'B1', got '%s'", result.EstimatedCEFR)
	}
}

func TestParseCorrectionResponse_MissingOriginal(t *testing.T) {
	raw := `{
		"original": "",
		"corrected": "test",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 50,
		"summary": "test",
		"detailed_explanation": "test",
		"difficulty_level": "beginner",
		"estimated_cefr": "A1"
	}`

	_, err := parseCorrectionResponse(raw)
	if err == nil {
		t.Error("expected error for missing original, got nil")
	}
}

func TestParseCorrectionResponse_MissingCorrected(t *testing.T) {
	raw := `{
		"original": "test",
		"corrected": "",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 50,
		"summary": "test",
		"detailed_explanation": "test",
		"difficulty_level": "beginner",
		"estimated_cefr": "A1"
	}`

	_, err := parseCorrectionResponse(raw)
	if err == nil {
		t.Error("expected error for missing corrected, got nil")
	}
}

func TestService_Correct_Success(t *testing.T) {
	correctionJSON := `{
		"original": "I is happy.",
		"corrected": "I am happy.",
		"grammar_analysis": [
			{
				"issue": "Subject-verb agreement",
				"original": "is",
				"corrected": "am",
				"rule": "First person singular uses 'am' not 'is'",
				"position": 2
			}
		],
		"vocabulary_tips": [
			{
				"original": "happy",
				"suggestion": "pleased",
				"reason": "More varied vocabulary",
				"example": "I am pleased with the result."
			}
		],
		"overall_score": 70,
		"summary": "One grammar error found.",
		"detailed_explanation": "The main issue is using 'is' instead of 'am' for first person.",
		"difficulty_level": "beginner",
		"estimated_cefr": "A2"
	}`

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(buildMockLLMResponse(correctionJSON)))
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	svc := NewService(client)

	result, err := svc.Correct(context.Background(), "I is happy.", "en")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if result.Original != "I is happy." {
		t.Errorf("expected original 'I is happy.', got '%s'", result.Original)
	}
	if result.Corrected != "I am happy." {
		t.Errorf("expected corrected 'I am happy.', got '%s'", result.Corrected)
	}
}

func TestService_Correct_Retry(t *testing.T) {
	validJSON := `{
		"original": "test",
		"corrected": "test",
		"grammar_analysis": [],
		"vocabulary_tips": [],
		"overall_score": 100,
		"summary": "Perfect",
		"detailed_explanation": "No issues",
		"difficulty_level": "beginner",
		"estimated_cefr": "A1"
	}`

	callCount := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		callCount++
		if callCount == 1 {
			w.Write([]byte(buildMockLLMResponse("not valid json")))
		} else {
			w.Write([]byte(buildMockLLMResponse(validJSON)))
		}
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	svc := NewService(client)

	result, err := svc.Correct(context.Background(), "test", "en")
	if err != nil {
		t.Fatalf("expected retry to succeed, got error: %v", err)
	}
	if result == nil {
		t.Fatal("expected non-nil result")
	}
	if callCount != 2 {
		t.Errorf("expected 2 LLM calls, got %d", callCount)
	}
}

func TestService_Correct_PersistentInvalidJSON(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(buildMockLLMResponse("always invalid")))
	}))
	defer server.Close()

	client := openrouter.NewClientWithBaseURL("test-key", "test-model", server.URL)
	svc := NewService(client)

	_, err := svc.Correct(context.Background(), "test text here", "en")
	if err == nil {
		t.Error("expected error for persistently invalid JSON, got nil")
	}
}
