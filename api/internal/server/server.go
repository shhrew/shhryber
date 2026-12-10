package server

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"
)

type Server struct {
	db *pgxpool.Pool
}

func New(db *pgxpool.Pool) *Server {
	return &Server{db: db}
}

func (s *Server) Routes() *echo.Echo {
	e := echo.New()
	e.Logger = slog.Default()

	corsOrigin := os.Getenv("CORS_ORIGIN")
	if corsOrigin == "" {
		corsOrigin = "http://localhost:1337"
	}

	e.Use(middleware.RequestLogger())
	e.Use(middleware.Recover())
	e.Use(middleware.CORS(corsOrigin))

	api := e.Group("/api")
	api.GET("/health", s.handleHealth)
	api.GET("/hello", s.handleHello)
	return e
}

func (s *Server) handleHealth(c *echo.Context) error {
	ctx, cancel := context.WithTimeout(c.Request().Context(), 2*time.Second)
	defer cancel()

	dbStatus := "ok"
	status := http.StatusOK
	if err := s.db.Ping(ctx); err != nil {
		dbStatus = "unreachable"
		status = http.StatusServiceUnavailable
	}

	return c.JSON(status, map[string]string{
		"status":   http.StatusText(status),
		"database": dbStatus,
	})
}

func (s *Server) handleHello(c *echo.Context) error {
	var version string
	if err := s.db.QueryRow(c.Request().Context(), "select version()").Scan(&version); err != nil {
		slog.Error("query version", "err", err)
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "database error"})
	}

	return c.JSON(http.StatusOK, map[string]string{
		"message":  "Hello from the Go API",
		"postgres": version,
	})
}
