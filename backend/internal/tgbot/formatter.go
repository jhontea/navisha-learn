package tgbot

import (
	"fmt"
	"html"
	"math"
	"strings"

	"navisha-learn/internal/models"
)

func FormatCorrectionResult(r *models.CorrectionResult) []string {
	var b strings.Builder

	writeln := func(s string) { b.WriteString(s); b.WriteByte('\n') }

	writeln("<b>✏️English Correction</b>")
	writeln("")

	writeln(fmt.Sprintf("<b>Score:</b> %d/100 (%s — %s)", r.OverallScore, r.EstimatedCEFR, r.DifficultyLevel))
	writeln("")

	writeln("<b>Before:</b>")
	writeln(html.EscapeString(r.Original))
	writeln("")

	writeln("<b>After:</b>")
	writeln(html.EscapeString(r.Corrected))
	writeln("")

	writeln(fmt.Sprintf("<b>Summary:</b> %s", html.EscapeString(r.Summary)))
	writeln("")

	if len(r.GrammarAnalysis) > 0 {
		writeln("<b>Grammar Analysis:</b>")
		for i, g := range r.GrammarAnalysis {
			writeln(fmt.Sprintf("%d. <b>%s</b>", i+1, html.EscapeString(g.Issue)))
			writeln(fmt.Sprintf("   Before: %s", html.EscapeString(g.Original)))
			writeln(fmt.Sprintf("   After: %s", html.EscapeString(g.Corrected)))
			writeln(fmt.Sprintf("   Rule: %s", html.EscapeString(g.Rule)))
		}
		writeln("")
	}

	if len(r.VocabularyTips) > 0 {
		writeln("<b>Vocabulary Tips:</b>")
		for i, v := range r.VocabularyTips {
			writeln(fmt.Sprintf("%d. <b>%s</b> → <b>%s</b>", i+1, html.EscapeString(v.Original), html.EscapeString(v.Suggestion)))
			writeln(fmt.Sprintf("   %s", html.EscapeString(v.Reason)))
			writeln(fmt.Sprintf("   Example: %s", html.EscapeString(v.Example)))
		}
		writeln("")
	}

	// Split into chunks of max 4000 chars (leaving room for Telegram overhead)
	full := b.String()
	if len(full) <= 4000 {
		return []string{full}
	}

	var parts []string
	for len(full) > 0 {
		cut := int(math.Min(float64(len(full)), 4000))
		parts = append(parts, full[:cut])
		full = full[cut:]
	}
	return parts
}
