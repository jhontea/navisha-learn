package repository

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"navisha-learn/internal/database"
	"navisha-learn/internal/models"
)

// CorrectionRepo handles database operations for correction history.
type CorrectionRepo struct {
	db *sql.DB
}

func NewCorrectionRepo() *CorrectionRepo {
	return &CorrectionRepo{db: database.DB}
}

func userIDClause(userID string) (string, interface{}) {
	if userID == "" {
		return "user_id IS NULL", nil
	}
	return "user_id = $1", userID
}

// Save stores a correction result in the history table.
func (r *CorrectionRepo) Save(item *models.CorrectionHistoryItem, userID string) error {
	var detailsJSON []byte
	if item.Details != nil {
		var err error
		detailsJSON, err = json.Marshal(item.Details)
		if err != nil {
			return fmt.Errorf("failed to marshal correction details: %w", err)
		}
	}
	var userIDArg interface{}
	if userID == "" {
		userIDArg = nil
	} else {
		userIDArg = userID
	}
	_, err := r.db.Exec(
		"INSERT INTO correction_history (original, corrected, overall_score, difficulty, language, details, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7)",
		item.Original, item.Corrected, item.OverallScore, item.Difficulty, item.Language, detailsJSON, userIDArg,
	)
	if err != nil {
		return fmt.Errorf("failed to save correction history: %w", err)
	}
	return nil
}

// GetAll returns all correction history items for a specific user ordered by most recent.
func (r *CorrectionRepo) GetAll(userID string) ([]models.CorrectionHistoryItem, error) {
	clause, arg := userIDClause(userID)
	var rows *sql.Rows
	var err error
	if arg == nil {
		rows, err = r.db.Query(
			"SELECT id, original, corrected, overall_score, difficulty, language, created_at FROM correction_history WHERE "+clause+" ORDER BY created_at DESC",
		)
	} else {
		rows, err = r.db.Query(
			"SELECT id, original, corrected, overall_score, difficulty, language, created_at FROM correction_history WHERE "+clause+" ORDER BY created_at DESC",
			arg,
		)
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get correction history: %w", err)
	}
	defer rows.Close()

	items := make([]models.CorrectionHistoryItem, 0)
	for rows.Next() {
		var item models.CorrectionHistoryItem
		if err := rows.Scan(&item.ID, &item.Original, &item.Corrected, &item.OverallScore, &item.Difficulty, &item.Language, &item.CreatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan correction history row: %w", err)
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

// GetByID returns a single correction history item with full details.
func (r *CorrectionRepo) GetByID(id int64) (*models.CorrectionHistoryItem, error) {
	var item models.CorrectionHistoryItem
	var detailsJSON []byte
	err := r.db.QueryRow(
		"SELECT id, original, corrected, overall_score, difficulty, language, created_at, details FROM correction_history WHERE id = $1",
		id,
	).Scan(&item.ID, &item.Original, &item.Corrected, &item.OverallScore, &item.Difficulty, &item.Language, &item.CreatedAt, &detailsJSON)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get correction history item: %w", err)
	}
	if detailsJSON != nil {
		item.Details = &models.CorrectionResult{}
		if err := json.Unmarshal(detailsJSON, item.Details); err != nil {
			return nil, fmt.Errorf("failed to unmarshal correction details: %w", err)
		}
	}
	return &item, nil
}

// DeleteOne deletes a single correction history entry.
func (r *CorrectionRepo) DeleteOne(id int64, userID string) error {
	clause, arg := userIDClause(userID)
	var res sql.Result
	var err error
	if arg == nil {
		res, err = r.db.Exec("DELETE FROM correction_history WHERE id = $1 AND "+clause, id)
	} else {
		res, err = r.db.Exec("DELETE FROM correction_history WHERE id = $1 AND "+clause, id, arg)
	}
	if err != nil {
		return fmt.Errorf("failed to delete correction history: %w", err)
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("correction history not found or not owned by user")
	}
	return nil
}

// DeleteAll deletes all correction history for a specific user.
func (r *CorrectionRepo) DeleteAll(userID string) error {
	clause, arg := userIDClause(userID)
	var err error
	if arg == nil {
		_, err = r.db.Exec("DELETE FROM correction_history WHERE " + clause)
	} else {
		_, err = r.db.Exec("DELETE FROM correction_history WHERE "+clause, arg)
	}
	if err != nil {
		return fmt.Errorf("failed to delete all correction history: %w", err)
	}
	return nil
}
