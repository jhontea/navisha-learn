package models

import "time"

// CorrectionRequest represents the user's request to correct English text.
type CorrectionRequest struct {
	Text     string `json:"text" binding:"required"`
	Language string `json:"language"` // "id" or "en" for explanation language
}

// CorrectionResult is the full correction output from the LLM.
type CorrectionResult struct {
	Original            string        `json:"original"`
	Corrected           string        `json:"corrected"`
	GrammarAnalysis     []GrammarItem `json:"grammar_analysis"`
	VocabularyTips      []VocabTip    `json:"vocabulary_tips"`
	OverallScore        int           `json:"overall_score"`         // 0-100
	Summary             string        `json:"summary"`
	DetailedExplanation string        `json:"detailed_explanation"`
	DifficultyLevel     string        `json:"difficulty_level"`      // beginner/intermediate/advanced
	EstimatedCEFR       string        `json:"estimated_cefr"`        // A1-C2
}

// GrammarItem describes a single grammar issue found in the text.
type GrammarItem struct {
	Issue     string `json:"issue"`     // e.g. "Subject-verb agreement"
	Original  string `json:"original"`  // the wrong part
	Corrected string `json:"corrected"` // the fix
	Rule      string `json:"rule"`      // grammar rule explanation
	Position  int    `json:"position"`  // character position in original text
}

// VocabTip suggests a vocabulary improvement.
type VocabTip struct {
	Original   string `json:"original"`   // word used
	Suggestion string `json:"suggestion"` // better alternative
	Reason     string `json:"reason"`     // why it's better
	Example    string `json:"example"`    // example sentence
}

// CorrectionHistoryItem represents a saved correction session.
type CorrectionHistoryItem struct {
	ID           int64            `json:"id"`
	Original     string           `json:"original"`
	Corrected    string           `json:"corrected"`
	OverallScore int              `json:"overall_score"`
	Difficulty   string           `json:"difficulty"`
	Language     string           `json:"language"`
	CreatedAt    time.Time          `json:"created_at"`
	Details      *CorrectionResult `json:"details,omitempty"`
}
