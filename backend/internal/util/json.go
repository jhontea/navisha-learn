package util

import "strings"

// CleanJSON removes markdown code fences and trims whitespace from a JSON string.
// Handles ```json ... ```, ``` ... ```, and plain whitespace.
func CleanJSON(s string) string {
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "```") {
		// Strip opening fence (with or without language tag)
		end := strings.Index(s, "\n")
		if end == -1 {
			// Single-line fence — nothing useful inside
			return ""
		}
		s = s[end+1:]
		// Strip closing fence
		if idx := strings.LastIndex(s, "```"); idx != -1 {
			s = s[:idx]
		}
		s = strings.TrimSpace(s)
	}
	return s
}
