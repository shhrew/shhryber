package controllers

import (
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/services"
)

type PlatformsController struct {
	svc *services.PlatformService
}

func NewPlatformsController(svc *services.PlatformService) *PlatformsController {
	return &PlatformsController{svc: svc}
}

func (p *PlatformsController) Register(r Router) {
	r.GET("/platforms", p.handleListPlatforms)
	r.POST("/platforms", p.handleCreatePlatform)
	r.GET("/platforms/:id/programs", p.handleListPrograms)
	r.POST("/platforms/:id/programs", p.handleCreateProgram)
}

func (p *PlatformsController) handleListPlatforms(c *echo.Context) error {
	out, err := p.svc.ListPlatforms(c.Request().Context())
	if err != nil {
		return writeError(c, err, "list platforms")
	}
	return c.JSON(http.StatusOK, out)
}

func (p *PlatformsController) handleCreatePlatform(c *echo.Context) error {
	name, err := bindName(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := p.svc.CreatePlatform(c.Request().Context(), name)
	if err != nil {
		return writeError(c, err, "create platform")
	}
	return c.JSON(http.StatusCreated, out)
}

func (p *PlatformsController) handleListPrograms(c *echo.Context) error {
	platformID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid platform id")
	}
	out, err := p.svc.ListPrograms(c.Request().Context(), platformID)
	if err != nil {
		return writeError(c, err, "list programs")
	}
	return c.JSON(http.StatusOK, out)
}

func (p *PlatformsController) handleCreateProgram(c *echo.Context) error {
	platformID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid platform id")
	}
	name, err := bindName(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := p.svc.CreateProgram(c.Request().Context(), platformID, name)
	if err != nil {
		return writeError(c, err, "create program")
	}
	return c.JSON(http.StatusCreated, out)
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
