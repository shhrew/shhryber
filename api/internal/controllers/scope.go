package controllers

import (
	"errors"
	"net/http"
	"strings"

	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"

	"github.com/shhrew/shhryber/api/internal/scope"
	"github.com/shhrew/shhryber/api/internal/services"
)

const maxImportBytes = 8 << 20

type ScopeController struct {
	svc *services.ScopeService
}

func NewScopeController(svc *services.ScopeService) *ScopeController {
	return &ScopeController{svc: svc}
}

func (s *ScopeController) Register(r Router) {
	r.GET("/programs/:id/scope", s.handleList)
	r.POST("/programs/:id/scope", s.handleCreate)
	r.POST("/programs/:id/scope/import", s.handleImport, middleware.BodyLimit(maxImportBytes))
	r.POST("/programs/:id/scope/delete", s.handleBulkDelete)
	r.POST("/programs/:id/scope/check", s.handleCheck)
	r.PATCH("/scope/:id", s.handleUpdate)
	r.DELETE("/scope/:id", s.handleDelete)
}

func (s *ScopeController) handleList(c *echo.Context) error {
	programID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	out, err := s.svc.List(c.Request().Context(), programID)
	if err != nil {
		return writeError(c, err, "list scope")
	}
	return c.JSON(http.StatusOK, out)
}

func (s *ScopeController) handleCreate(c *echo.Context) error {
	programID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	item, err := bindScopeItem(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := s.svc.Create(c.Request().Context(), programID, item)
	if err != nil {
		return writeError(c, err, "create scope item")
	}
	return c.JSON(http.StatusCreated, out)
}

func (s *ScopeController) handleUpdate(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid scope item id")
	}
	item, err := bindScopeItem(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := s.svc.Update(c.Request().Context(), id, item)
	if err != nil {
		return writeError(c, err, "update scope item")
	}
	return c.JSON(http.StatusOK, out)
}

func (s *ScopeController) handleDelete(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid scope item id")
	}
	if err := s.svc.Delete(c.Request().Context(), id); err != nil {
		return writeError(c, err, "delete scope item")
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *ScopeController) handleBulkDelete(c *echo.Context) error {
	programID, err := pathID(c)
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
	n, err := s.svc.DeleteMany(c.Request().Context(), programID, req.IDs)
	if err != nil {
		return writeError(c, err, "delete scope items")
	}
	return c.JSON(http.StatusOK, map[string]int64{"deleted": n})
}

func (s *ScopeController) handleCheck(c *echo.Context) error {
	programID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	var req struct {
		Assets []string `json:"assets"`
	}
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	out, err := s.svc.Check(c.Request().Context(), programID, req.Assets)
	if err != nil {
		return writeError(c, err, "check scope")
	}
	return c.JSON(http.StatusOK, out)
}

func (s *ScopeController) handleImport(c *echo.Context) error {
	programID, err := pathID(c)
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
	res, err := s.svc.Import(c.Request().Context(), programID, items)
	if err != nil {
		return writeError(c, err, "import scope")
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
