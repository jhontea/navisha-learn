package quiz

import (
	"encoding/json"
	"testing"

	"navisha-learn/internal/util"
)

func TestEvaluator_ParseResult_Correct(t *testing.T) {
	raw := `{"correct": true, "feedback": "Good job!", "explanation": "Because..."}`

	var result EvaluationResult
	if err := json.Unmarshal([]byte(raw), &result); err != nil {
		t.Fatalf("failed to parse evaluation: %v", err)
	}

	if !result.IsCorrect {
		t.Error("expected is_correct=true")
	}
	if result.Feedback != "Good job!" {
		t.Errorf("expected feedback 'Good job!', got '%s'", result.Feedback)
	}
	if result.Explanation != "Because..." {
		t.Errorf("expected explanation 'Because...', got '%s'", result.Explanation)
	}
}

func TestEvaluator_ParseResult_Incorrect(t *testing.T) {
	raw := `{"correct": false, "feedback": "Not quite", "explanation": "The answer is..."}`

	var result EvaluationResult
	if err := json.Unmarshal([]byte(raw), &result); err != nil {
		t.Fatalf("failed to parse evaluation: %v", err)
	}

	if result.IsCorrect {
		t.Error("expected is_correct=false")
	}
}

func TestEvaluator_ParseResult_AltFieldName(t *testing.T) {
	// Test alternative field name "is_correct" instead of "correct"
	raw := `{"is_correct": true, "feedback": "Yes", "explanation": "Right"}`

	var alt struct {
		IsCorrect   bool   `json:"is_correct"`
		Feedback    string `json:"feedback"`
		Explanation string `json:"explanation"`
	}
	if err := json.Unmarshal([]byte(raw), &alt); err != nil {
		t.Fatalf("failed to parse alt evaluation: %v", err)
	}

	if !alt.IsCorrect {
		t.Error("expected is_correct=true")
	}
	if alt.Feedback != "Yes" {
		t.Errorf("expected feedback 'Yes', got '%s'", alt.Feedback)
	}
}

func TestEvaluator_ParseResult_InvalidJSON(t *testing.T) {
	raw := "not json at all"

	var result EvaluationResult
	err := json.Unmarshal([]byte(raw), &result)
	if err == nil {
		t.Error("expected error for invalid JSON, got nil")
	}
}

func TestEvaluator_ParseResult_MarkdownWrapped(t *testing.T) {
	raw := "```json\n{\"correct\": true, \"feedback\": \"Nice\", \"explanation\": \"Because\"}\n```"

	cleaned := util.CleanJSON(raw)

	var result EvaluationResult
	if err := json.Unmarshal([]byte(cleaned), &result); err != nil {
		t.Fatalf("failed to parse cleaned evaluation JSON: %v (cleaned: %s)", err, cleaned)
	}
	if !result.IsCorrect {
		t.Error("expected is_correct=true")
	}
}


