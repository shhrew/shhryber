package controllers

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/labstack/echo/v5"
)

// Routes on Router require a session by default; register on Public to opt out.
type Router struct {
	*echo.Group
	Public *echo.Group
}

type Controller interface {
	Register(r Router)
}

func jsonError(c *echo.Context, status int, msg string) error {
	return c.JSON(status, map[string]string{"error": msg})
}

func writeError(c *echo.Context, err error, op, conflict, notFound string) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == "23505" && conflict != "":
			return jsonError(c, http.StatusConflict, conflict)
		case pgErr.Code == "23503" && notFound != "":
			return jsonError(c, http.StatusNotFound, notFound)
		}
	}
	slog.Error(op, "err", err)
	return jsonError(c, http.StatusInternalServerError, "could not "+op)
}
