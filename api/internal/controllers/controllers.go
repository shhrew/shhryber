package controllers

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/services"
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

var statusByType = map[services.ErrorType]int{
	services.ErrorTypeInvalid:      http.StatusBadRequest,
	services.ErrorTypeNotFound:     http.StatusNotFound,
	services.ErrorTypeConflict:     http.StatusConflict,
	services.ErrorTypeUnauthorized: http.StatusUnauthorized,
	services.ErrorTypeForbidden:    http.StatusForbidden,
	services.ErrorTypeUpstream:     http.StatusBadGateway,
	services.ErrorTypeInternal:     http.StatusInternalServerError,
}

func writeError(c *echo.Context, err error, op string) error {
	var pe *services.PublicError
	if errors.As(err, &pe) {
		if status, ok := statusByType[pe.Type]; ok {
			return jsonError(c, status, pe.Msg)
		}
	}
	slog.Error(op, "err", err)
	return jsonError(c, http.StatusInternalServerError, "could not "+op)
}

func pathID(c *echo.Context) (int64, error) {
	return strconv.ParseInt(c.Param("id"), 10, 64)
}
