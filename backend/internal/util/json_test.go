package util

import (
	"testing"
)

func TestCleanJSON_NoFences(t *testing.T) {
	input := `{"key": "value"}`
	got := CleanJSON(input)
	expected := `{"key": "value"}`
	if got != expected {
		t.Errorf("expected '%s', got '%s'", expected, got)
	}
}

func TestCleanJSON_WithJsonFence(t *testing.T) {
	input := "```json\n{\"key\": \"value\"}\n```"
	got := CleanJSON(input)
	expected := `{"key": "value"}`
	if got != expected {
		t.Errorf("expected '%s', got '%s'", expected, got)
	}
}

func TestCleanJSON_WithPlainFence(t *testing.T) {
	input := "```\n{\"key\": \"value\"}\n```"
	got := CleanJSON(input)
	expected := `{"key": "value"}`
	if got != expected {
		t.Errorf("expected '%s', got '%s'", expected, got)
	}
}

func TestCleanJSON_WithWhitespace(t *testing.T) {
	input := "  \n  {\"key\": \"value\"}  \n  "
	got := CleanJSON(input)
	expected := `{"key": "value"}`
	if got != expected {
		t.Errorf("expected '%s', got '%s'", expected, got)
	}
}

func TestCleanJSON_Empty(t *testing.T) {
	input := ""
	got := CleanJSON(input)
	if got != "" {
		t.Errorf("expected empty string, got '%s'", got)
	}
}

func TestCleanJSON_OnlyFence(t *testing.T) {
	input := "```json```"
	got := CleanJSON(input)
	if got != "" {
		t.Errorf("expected empty string, got '%s'", got)
	}
}

func TestCleanJSON_NestedFence(t *testing.T) {
	input := "```json\n[{\"question\": \"```code```\"}]\n```"
	got := CleanJSON(input)
	// Should strip outer fences only
	if got[0] != '[' {
		t.Errorf("expected array to start with '[', got '%s'", got[:1])
	}
}
