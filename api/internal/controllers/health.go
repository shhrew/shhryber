package controllers

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
)

type HealthController struct {
	db *pgxpool.Pool
}

func NewHealthController(db *pgxpool.Pool) *HealthController {
	return &HealthController{db: db}
}

func (h *HealthController) Register(r Router) {
	r.Public.GET("/health", h.handleHealth)
	r.GET("/hello", h.handleHello)
}

func (h *HealthController) handleHealth(c *echo.Context) error {
	ctx, cancel := context.WithTimeout(c.Request().Context(), 2*time.Second)
	defer cancel()

	dbStatus := "ok"
	status := http.StatusOK
	if err := h.db.Ping(ctx); err != nil {
		dbStatus = "unreachable"
		status = http.StatusServiceUnavailable
	}

	return c.JSON(status, map[string]string{
		"status":   http.StatusText(status),
		"database": dbStatus,
	})
}

func (h *HealthController) handleHello(c *echo.Context) error {
	var version string
	if err := h.db.QueryRow(c.Request().Context(), "select version()").Scan(&version); err != nil {
		slog.Error("query version", "err", err)
		return jsonError(c, http.StatusInternalServerError, "database error")
	}

	return c.JSON(http.StatusOK, map[string]string{
		"message":  "Hello from the Go API",
		"postgres": version,
	})
}
