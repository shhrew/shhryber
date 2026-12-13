package controllers

import (
	"errors"
	"net/http"
	"slices"
	"strings"

	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/llm"
	"github.com/shhrew/shhryber/api/internal/services"
)

type LLMController struct {
	svc *services.LLMService
}

func NewLLMController(svc *services.LLMService) *LLMController {
	return &LLMController{svc: svc}
}

func (l *LLMController) Register(r Router) {
	r.GET("/llm/providers", l.handleListProviders)
	r.POST("/llm/providers", l.handleCreateProvider)
	r.PATCH("/llm/providers/:id", l.handleUpdateProvider)
	r.DELETE("/llm/providers/:id", l.handleDeleteProvider)
	r.POST("/llm/providers/:id/refresh", l.handleRefreshProvider)
	r.PATCH("/llm/models/:id", l.handleUpdateModel)
	r.PUT("/llm/models/:id/default", l.handleSetDefaultModel)
}

type providerRequest struct {
	Name    string `json:"name"`
	Kind    string `json:"kind"`
	BaseURL string `json:"base_url"`
	APIKey  string `json:"api_key"` // on update, empty keeps the stored key
}

func (l *LLMController) handleListProviders(c *echo.Context) error {
	out, err := l.svc.ListProviders(c.Request().Context())
	if err != nil {
		return writeError(c, err, "list providers")
	}
	return c.JSON(http.StatusOK, out)
}

func (l *LLMController) handleCreateProvider(c *echo.Context) error {
	in, err := bindProvider(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := l.svc.CreateProvider(c.Request().Context(), in)
	if err != nil {
		return writeError(c, err, "create provider")
	}
	return c.JSON(http.StatusCreated, out)
}

func (l *LLMController) handleUpdateProvider(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid provider id")
	}
	in, err := bindProvider(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := l.svc.UpdateProvider(c.Request().Context(), id, in)
	if err != nil {
		return writeError(c, err, "update provider")
	}
	return c.JSON(http.StatusOK, out)
}

func (l *LLMController) handleDeleteProvider(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid provider id")
	}
	if err := l.svc.DeleteProvider(c.Request().Context(), id); err != nil {
		return writeError(c, err, "delete provider")
	}
	return c.NoContent(http.StatusNoContent)
}

func (l *LLMController) handleRefreshProvider(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid provider id")
	}
	out, err := l.svc.RefreshProvider(c.Request().Context(), id)
	if err != nil {
		return writeError(c, err, "refresh provider")
	}
	return c.JSON(http.StatusOK, out)
}

func (l *LLMController) handleUpdateModel(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid model id")
	}
	var req services.ModelSettings
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	if err := validateSettings(req); err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	out, err := l.svc.UpdateModel(c.Request().Context(), id, req)
	if err != nil {
		return writeError(c, err, "update model")
	}
	return c.JSON(http.StatusOK, out)
}

func (l *LLMController) handleSetDefaultModel(c *echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid model id")
	}
	if err := l.svc.SetDefaultModel(c.Request().Context(), id); err != nil {
		return writeError(c, err, "set default model")
	}
	return c.NoContent(http.StatusNoContent)
}

func bindProvider(c *echo.Context) (services.ProviderInput, error) {
	var req providerRequest
	if err := c.Bind(&req); err != nil {
		return services.ProviderInput{}, errors.New("invalid request body")
	}
	name, err := cleanName(req.Name)
	if err != nil {
		return services.ProviderInput{}, err
	}
	if !llm.ValidKind(req.Kind) {
		return services.ProviderInput{}, errors.New("kind must be one of: " + strings.Join(llm.Kinds, ", "))
	}
	baseURL, err := llm.NormalizeBaseURL(req.BaseURL)
	if err != nil {
		return services.ProviderInput{}, err
	}
	apiKey := strings.TrimSpace(req.APIKey)
	if len(apiKey) > 4096 {
		return services.ProviderInput{}, errors.New("API key is too long")
	}
	return services.ProviderInput{Name: name, Kind: req.Kind, BaseURL: baseURL, APIKey: apiKey}, nil
}

func validateSettings(s services.ModelSettings) error {
	if s.Effort != nil && !slices.Contains(llm.Efforts, *s.Effort) {
		return errors.New("effort must be one of: " + strings.Join(llm.Efforts, ", "))
	}
	if s.MaxContext != nil && *s.MaxContext <= 0 {
		return errors.New("max context must be positive")
	}
	if s.MaxOutputTokens != nil && *s.MaxOutputTokens <= 0 {
		return errors.New("max output tokens must be positive")
	}
	if s.Temperature != nil && *s.Temperature < 0 {
		return errors.New("temperature must not be negative")
	}
	return nil
}
