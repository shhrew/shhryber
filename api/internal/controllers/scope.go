package controllers

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"

	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/scope"
)

const (
	maxImportBytes = 8 << 20
	errAssetExists = "that asset is already in this program's scope"
)

type ScopeController struct {
	pool    *pgxpool.Pool
	queries *db.Queries
}

func NewScopeController(pool *pgxpool.Pool, queries *db.Queries) *ScopeController {
	return &ScopeController{pool: pool, queries: queries}
}

func (s *ScopeController) Register(r Router) {
	r.GET("/programs/:id/scope", s.handleList)
	r.POST("/programs/:id/scope", s.handleCreate)
	r.POST("/programs/:id/scope/import", s.handleImport, middleware.BodyLimit(maxImportBytes))
	r.POST("/programs/:id/scope/delete", s.handleBulkDelete)
	r.PATCH("/scope/:id", s.handleUpdate)
	r.DELETE("/scope/:id", s.handleDelete)
}

type scopeItem struct {
	ID        int64     `json:"id"`
	ProgramID int64     `json:"program_id"`
	Asset     string    `json:"asset"`
	AssetType string    `json:"asset_type"`
	InScope   bool      `json:"in_scope"`
	Notes     *string   `json:"notes"`
	CreatedAt time.Time `json:"created_at"`
}

func toScopeItem(s db.ScopeItem) scopeItem {
	return scopeItem{
		ID:        s.ID,
		ProgramID: s.ProgramID,
		Asset:     s.Asset,
		AssetType: s.AssetType,
		InScope:   s.InScope,
		Notes:     ptr(s.Notes.String, s.Notes.Valid),
		CreatedAt: s.CreatedAt.Time.UTC(),
	}
}

func (s *ScopeController) handleList(c *echo.Context) error {
	programID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	rows, err := s.queries.ListScopeItems(c.Request().Context(), programID)
	if err != nil {
		slog.Error("list scope", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list scope")
	}
	out := make([]scopeItem, len(rows))
	for i, row := range rows {
		out[i] = toScopeItem(row)
	}
	return c.JSON(http.StatusOK, out)
}

func (s *ScopeController) handleCreate(c *echo.Context) error {
	programID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	item, err := bindScopeItem(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	row, err := s.queries.CreateScopeItem(c.Request().Context(), db.CreateScopeItemParams{
		ProgramID: programID, Asset: item.Asset, AssetType: item.Type, InScope: item.InScope, Notes: notes(item),
	})
	if err != nil {
		return writeError(c, err, "create scope item", errAssetExists, "program not found")
	}
	return c.JSON(http.StatusCreated, toScopeItem(row))
}

func (s *ScopeController) handleUpdate(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid scope item id")
	}
	item, err := bindScopeItem(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	row, err := s.queries.UpdateScopeItem(c.Request().Context(), db.UpdateScopeItemParams{
		ID: id, Asset: item.Asset, AssetType: item.Type, InScope: item.InScope, Notes: notes(item),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return jsonError(c, http.StatusNotFound, "scope item not found")
	}
	if err != nil {
		return writeError(c, err, "update scope item", errAssetExists, "")
	}
	return c.JSON(http.StatusOK, toScopeItem(row))
}

func (s *ScopeController) handleDelete(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid scope item id")
	}
	n, err := s.queries.DeleteScopeItem(c.Request().Context(), id)
	if err != nil {
		slog.Error("delete scope item", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not delete scope item")
	}
	if n == 0 {
		return jsonError(c, http.StatusNotFound, "scope item not found")
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *ScopeController) handleBulkDelete(c *echo.Context) error {
	programID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	var req struct {
		IDs []int64 `json:"ids"`
	}
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	if len(req.IDs) == 0 {
		return jsonError(c, http.StatusBadRequest, "no scope items selected")
	}
	n, err := s.queries.DeleteScopeItems(c.Request().Context(), db.DeleteScopeItemsParams{ProgramID: programID, Ids: req.IDs})
	if err != nil {
		slog.Error("delete scope items", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not delete scope items")
	}
	return c.JSON(http.StatusOK, map[string]int64{"deleted": n})
}

type importResult struct {
	Created int `json:"created"`
	Updated int `json:"updated"`
}

func (s *ScopeController) handleImport(c *echo.Context) error {
	programID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	var req struct {
		Format  string `json:"format"`
		Content string `json:"content"`
	}
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	parse, ok := scope.Formats[req.Format]
	if !ok {
		return jsonError(c, http.StatusBadRequest, "unsupported import format")
	}
	items, err := parse(strings.NewReader(req.Content))
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	if len(items) == 0 {
		return jsonError(c, http.StatusBadRequest, "the file has no scope items")
	}

	ctx := c.Request().Context()
	var res importResult
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.queries.WithTx(tx)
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
		return writeError(c, err, "import scope", errAssetExists, "program not found")
	}
	return c.JSON(http.StatusOK, res)
}

func bindScopeItem(c *echo.Context) (scope.Item, error) {
	var req struct {
		Asset   string `json:"asset"`
		InScope bool   `json:"in_scope"`
		Notes   string `json:"notes"`
	}
	if err := c.Bind(&req); err != nil {
		return scope.Item{}, errors.New("invalid request body")
	}
	return scope.NewItem(req.Asset, req.InScope, req.Notes)
}

func notes(item scope.Item) pgtype.Text {
	return pgtype.Text{String: item.Notes, Valid: item.Notes != ""}
}
