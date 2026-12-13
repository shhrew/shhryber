package services

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/scope"
)

const errAssetExists = "that asset is already in this program's scope"

type ScopeItem struct {
	ID        int64     `json:"id"`
	ProgramID int64     `json:"program_id"`
	Asset     string    `json:"asset"`
	AssetType string    `json:"asset_type"`
	InScope   bool      `json:"in_scope"`
	Notes     *string   `json:"notes"`
	CreatedAt time.Time `json:"created_at"`
}

type ImportResult struct {
	Created int `json:"created"`
	Updated int `json:"updated"`
}

func toScopeItem(s db.ScopeItem) ScopeItem {
	return ScopeItem{
		ID:        s.ID,
		ProgramID: s.ProgramID,
		Asset:     s.Asset,
		AssetType: s.AssetType,
		InScope:   s.InScope,
		Notes:     ptr(s.Notes.String, s.Notes.Valid),
		CreatedAt: s.CreatedAt.Time.UTC(),
	}
}

func notes(item scope.Item) pgtype.Text {
	return pgtype.Text{String: item.Notes, Valid: item.Notes != ""}
}

type ScopeService struct {
	repo Repository
}

func NewScopeService(repo Repository) *ScopeService {
	return &ScopeService{repo: repo}
}

func (s *ScopeService) List(ctx context.Context, programID int64) ([]ScopeItem, error) {
	rows, err := s.repo.ListScopeItems(ctx, programID)
	if err != nil {
		return nil, err
	}
	return mapSlice(rows, toScopeItem), nil
}

func (s *ScopeService) Create(ctx context.Context, programID int64, item scope.Item) (ScopeItem, error) {
	row, err := s.repo.CreateScopeItem(ctx, db.CreateScopeItemParams{
		ProgramID: programID, Asset: item.Asset, AssetType: item.Type, InScope: item.InScope, Notes: notes(item),
	})
	if err != nil {
		return ScopeItem{}, pgError(err, errAssetExists, "program not found")
	}
	return toScopeItem(row), nil
}

func (s *ScopeService) Update(ctx context.Context, id int64, item scope.Item) (ScopeItem, error) {
	row, err := s.repo.UpdateScopeItem(ctx, db.UpdateScopeItemParams{
		ID: id, Asset: item.Asset, AssetType: item.Type, InScope: item.InScope, Notes: notes(item),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return ScopeItem{}, newPublicError(ErrorTypeNotFound, "scope item not found")
	}
	if err != nil {
		return ScopeItem{}, pgError(err, errAssetExists, "")
	}
	return toScopeItem(row), nil
}

func (s *ScopeService) Delete(ctx context.Context, id int64) error {
	n, err := s.repo.DeleteScopeItem(ctx, id)
	if err != nil {
		return err
	}
	if n == 0 {
		return newPublicError(ErrorTypeNotFound, "scope item not found")
	}
	return nil
}

func (s *ScopeService) DeleteMany(ctx context.Context, programID int64, ids []int64) (int64, error) {
	return s.repo.DeleteScopeItems(ctx, db.DeleteScopeItemsParams{ProgramID: programID, Ids: ids})
}

func (s *ScopeService) Import(ctx context.Context, programID int64, items []scope.Item) (ImportResult, error) {
	var res ImportResult
	err := s.repo.InTx(ctx, func(q db.Querier) error {
		for _, item := range items {
			inserted, err := q.UpsertScopeItem(ctx, db.UpsertScopeItemParams{
				ProgramID: programID, Asset: item.Asset, AssetType: item.Type, InScope: item.InScope, Notes: notes(item),
			})
			if err != nil {
				return err
			}
			if inserted {
				res.Created++
			} else {
				res.Updated++
			}
		}
		return nil
	})
	if err != nil {
		return ImportResult{}, pgError(err, errAssetExists, "program not found")
	}
	return res, nil
}
