package content

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/google/uuid"
)

// BookOrder defines the canonical order books are emitted in.
// Chapters are grouped by book and emitted in this order so the
// reading sequence remains stable across runs.
var BookOrder = []string{"alex-xu", "ddia", "vitillo"}

// DefaultBookSlug is used for chapters discovered in the legacy
// flat layout (chapters directly under the notes root).
const DefaultBookSlug = "default"

// ParsedChapter holds data extracted from a folder before DB insertion.
type ParsedChapter struct {
	ID         string
	Title      string
	Slug       string
	FolderName string
	OrderNum   int
	BookSlug   string
	Content    string
}

var (
	folderPattern  = regexp.MustCompile(`^(\d+)\.\s+(.+)$`)
	slugCleanRegex = regexp.MustCompile(`[^a-z0-9]+`)
)

// ParseAll walks the content directory and parses all chapter folders.
// Supports two layouts:
//
//  1. Book layout (current): <root>/<book>/<NN>. <Title>/Readme.md
//     where <book> is a directory whose name does NOT match the chapter
//     folder pattern but which contains at least one immediate subdirectory
//     that DOES match the pattern.
//
//  2. Legacy flat layout: <root>/<NN>. <Title>/Readme.md — chapters found
//     here are tagged with a synthetic book slug of "default".
//
// The returned slice is sorted first by book (in BookOrder, then unknown
// slugs alphabetically) and within each book by OrderNum.
func ParseAll(contentDir string) ([]ParsedChapter, error) {
	entries, err := os.ReadDir(contentDir)
	if err != nil {
		return nil, fmt.Errorf("failed to read content directory %s: %w", contentDir, err)
	}

	var chapters []ParsedChapter

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		// A directory whose name matches the chapter pattern is treated
		// as a chapter itself in the legacy flat layout.
		if folderPattern.MatchString(entry.Name()) {
			parsed, err := parseChapterFolder(contentDir, entry.Name(), DefaultBookSlug)
			if err != nil {
				return nil, err
			}
			chapters = append(chapters, parsed)
			continue
		}

		// Otherwise treat as a book directory and recurse one level.
		bookSlug := entry.Name()
		subEntries, err := os.ReadDir(filepath.Join(contentDir, entry.Name()))
		if err != nil {
			return nil, fmt.Errorf("failed to read book directory %s: %w", entry.Name(), err)
		}

		for _, sub := range subEntries {
			if !sub.IsDir() {
				continue
			}
			if !folderPattern.MatchString(sub.Name()) {
				continue
			}
			parsed, err := parseChapterFolder(filepath.Join(contentDir, entry.Name()), sub.Name(), bookSlug)
			if err != nil {
				return nil, err
			}
			chapters = append(chapters, parsed)
		}
	}

	sortChapters(chapters)

	return chapters, nil
}

func parseChapterFolder(parentDir, folderName, bookSlug string) (ParsedChapter, error) {
	matches := folderPattern.FindStringSubmatch(folderName)
	if matches == nil {
		return ParsedChapter{}, fmt.Errorf("folder %q does not match chapter pattern", folderName)
	}

	orderNum, _ := strconv.Atoi(matches[1])
	title := strings.TrimSpace(matches[2])
	slug := makeSlug(title, orderNum)

	chapterFolder := filepath.Join(parentDir, folderName)
	// Stored folder name includes the book subdirectory so it remains
	// unique across books (e.g. "alex-xu/01. Scaling").
	storedFolder := folderName
	if bookSlug != DefaultBookSlug {
		storedFolder = filepath.ToSlash(filepath.Join(bookSlug, folderName))
	}

	content, err := readMarkdownFiles(chapterFolder)
	if err != nil {
		return ParsedChapter{}, fmt.Errorf("failed to read markdown files in %s: %w", chapterFolder, err)
	}

	return ParsedChapter{
		ID:         uuid.New().String(),
		Title:      title,
		Slug:       slug,
		FolderName: storedFolder,
		OrderNum:   orderNum,
		BookSlug:   bookSlug,
		Content:    content,
	}, nil
}

func sortChapters(chapters []ParsedChapter) {
	sort.Slice(chapters, func(i, j int) bool {
		oi, oj := bookOrderIndex(chapters[i].BookSlug), bookOrderIndex(chapters[j].BookSlug)
		if oi != oj {
			return oi < oj
		}
		if chapters[i].BookSlug != chapters[j].BookSlug {
			return chapters[i].BookSlug < chapters[j].BookSlug
		}
		return chapters[i].OrderNum < chapters[j].OrderNum
	})
}

func bookOrderIndex(slug string) int {
	for i, s := range BookOrder {
		if s == slug {
			return i
		}
	}
	// Unknown books come after all known ones; ties broken alphabetically.
	return len(BookOrder)
}

func readMarkdownFiles(folderPath string) (string, error) {
	entries, err := os.ReadDir(folderPath)
	if err != nil {
		return "", err
	}

	var mdFiles []string
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		if strings.HasSuffix(strings.ToLower(entry.Name()), ".md") {
			mdFiles = append(mdFiles, entry.Name())
		}
	}

	sort.Strings(mdFiles)

	var contents []string
	for _, f := range mdFiles {
		data, err := os.ReadFile(filepath.Join(folderPath, f))
		if err != nil {
			return "", fmt.Errorf("failed to read %s: %w", f, err)
		}
		contents = append(contents, string(data))
	}

	return strings.Join(contents, "\n\n"), nil
}

func makeSlug(title string, orderNum int) string {
	s := strings.ToLower(title)
	s = slugCleanRegex.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	return fmt.Sprintf("%02d-%s", orderNum, s)
}
