package server

import (
	"context"
	"log/slog"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"

	"github.com/shhrew/shhryber/api/internal/controllers"
	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/secretbox"
)

type Server struct {
	auth        *controllers.AuthController
	controllers []controllers.Controller
}

func New(pool *pgxpool.Pool, box *secretbox.Box) *Server {
	queries := db.New(pool)
	auth := controllers.NewAuthController(queries)
	return &Server{
		auth: auth,
		controllers: []controllers.Controller{
			controllers.NewHealthController(pool),
			auth,
			controllers.NewPlatformsController(queries),
			controllers.NewScopeController(pool, queries),
			controllers.NewLLMController(pool, queries, box),
		},
	}
}

func (s *Server) InitSetup(ctx context.Context) error {
	return s.auth.InitSetup(ctx)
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

	r := controllers.Router{
		Group:  e.Group("/api", s.auth.RequireAuth),
		Public: e.Group("/api"),
	}
	for _, c := range s.controllers {
		c.Register(r)
	}
	return e
}
