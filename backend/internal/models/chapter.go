package models

// Chapter represents a learning chapter parsed from the notes/ directory.
type Chapter struct {
	ID         string `json:"id" db:"id"`
	Title      string `json:"title" db:"title"`
	Slug       string `json:"slug" db:"slug"`
	FolderName string `json:"folder_name" db:"folder_name"`
	OrderNum   int    `json:"order_num" db:"order_num"`
	Content    string `json:"content,omitempty" db:"content"`
	Book       string `json:"book" db:"book"`
}

// ChapterListItem is a chapter without the content field (for list endpoints).
type ChapterListItem struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Slug       string `json:"slug"`
	OrderNum   int    `json:"order_num"`
	FolderName string `json:"folder_name"`
	Book       string `json:"book"`
}
