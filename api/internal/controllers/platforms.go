package controllers

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/database/db"
)

type PlatformsController struct {
	queries *db.Queries
}

func NewPlatformsController(queries *db.Queries) *PlatformsController {
	return &PlatformsController{queries: queries}
}

func (p *PlatformsController) Register(r Router) {
	r.GET("/platforms", p.handleListPlatforms)
	r.POST("/platforms", p.handleCreatePlatform)
	r.GET("/platforms/:id/programs", p.handleListPrograms)
	r.POST("/platforms/:id/programs", p.handleCreateProgram)
}

type platform struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

type program struct {
	ID         int64     `json:"id"`
	PlatformID int64     `json:"platform_id"`
	Name       string    `json:"name"`
	CreatedAt  time.Time `json:"created_at"`
}

func toPlatform(p db.Platform) platform {
	return platform{ID: p.ID, Name: p.Name, CreatedAt: p.CreatedAt.Time.UTC()}
}

func toProgram(p db.Program) program {
	return program{ID: p.ID, PlatformID: p.PlatformID, Name: p.Name, CreatedAt: p.CreatedAt.Time.UTC()}
}

func (p *PlatformsController) handleListPlatforms(c *echo.Context) error {
	rows, err := p.queries.ListPlatforms(c.Request().Context())
	if err != nil {
		slog.Error("list platforms", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list platforms")
	}
	out := make([]platform, len(rows))
	for i, row := range rows {
		out[i] = toPlatform(row)
	}
	return c.JSON(http.StatusOK, out)
}

func (p *PlatformsController) handleCreatePlatform(c *echo.Context) error {
	name, err := bindName(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	row, err := p.queries.CreatePlatform(c.Request().Context(), name)
	if err != nil {
		return createError(c, "platform", err)
	}
	return c.JSON(http.StatusCreated, toPlatform(row))
}

func (p *PlatformsController) handleListPrograms(c *echo.Context) error {
	platformID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid platform id")
	}
	rows, err := p.queries.ListProgramsByPlatform(c.Request().Context(), platformID)
	if err != nil {
		slog.Error("list programs", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list programs")
	}
	out := make([]program, len(rows))
	for i, row := range rows {
		out[i] = toProgram(row)
	}
	return c.JSON(http.StatusOK, out)
}

func (p *PlatformsController) handleCreateProgram(c *echo.Context) error {
	platformID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid platform id")
	}
	name, err := bindName(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	row, err := p.queries.CreateProgram(c.Request().Context(), db.CreateProgramParams{PlatformID: platformID, Name: name})
	if err != nil {
		return createError(c, "program", err)
	}
	return c.JSON(http.StatusCreated, toProgram(row))
}

var errInvalidName = errors.New("name must be between 1 and 100 characters")

func bindName(c *echo.Context) (string, error) {
	var req struct {
		Name string `json:"name"`
	}
	if err := c.Bind(&req); err != nil {
		return "", errors.New("invalid request body")
	}
	return cleanName(req.Name)
}

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if n := utf8.RuneCountInString(name); n < 1 || n > 100 {
		return "", errInvalidName
	}
	return name, nil
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func createError(c *echo.Context, entity string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			return jsonError(c, http.StatusConflict, "a "+entity+" with that name already exists")
		case "23503":
			return jsonError(c, http.StatusNotFound, "platform not found")
		}
	}
	slog.Error("create "+entity, "err", err)
	return jsonError(c, http.StatusInternalServerError, "could not create "+entity)
}
