package controllers

import (
	"context"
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

	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/llm"
	"github.com/shhrew/shhryber/api/internal/secretbox"
)

type LLMController struct {
	pool    *pgxpool.Pool
	queries *db.Queries
	box     *secretbox.Box
	client  *llm.Client
}

func NewLLMController(pool *pgxpool.Pool, queries *db.Queries, box *secretbox.Box) *LLMController {
	return &LLMController{pool: pool, queries: queries, box: box, client: llm.NewClient()}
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

type llmProvider struct {
	ID        int64      `json:"id"`
	Name      string     `json:"name"`
	Kind      string     `json:"kind"`
	BaseURL   string     `json:"base_url"`
	HasAPIKey bool       `json:"has_api_key"`
	LastError *string    `json:"last_error"` // nil = online
	CreatedAt time.Time  `json:"created_at"`
	Models    []llmModel `json:"models"`
}

type llmModel struct {
	ID                 int64    `json:"id"`
	ProviderID         int64    `json:"provider_id"`
	Model              string   `json:"model"`
	DisplayName        *string  `json:"display_name"`
	Available          bool     `json:"available"`
	IsDefault          bool     `json:"is_default"`
	SupportedEfforts   []string `json:"supported_efforts"`
	ReportedMaxContext *int32   `json:"reported_max_context"`
	ReportedMaxOutput  *int32   `json:"reported_max_output"`
	modelSettings
}

// A nil setting means "use the provider's default".
type modelSettings struct {
	Effort          *string  `json:"effort"`
	MaxContext      *int32   `json:"max_context"`
	MaxOutputTokens *int32   `json:"max_output_tokens"`
	Temperature     *float64 `json:"temperature"`
}

type providerRequest struct {
	Name    string `json:"name"`
	Kind    string `json:"kind"`
	BaseURL string `json:"base_url"`
	APIKey  string `json:"api_key"` // on update, empty keeps the stored key
}

func toLLMProvider(p db.LlmProvider, models []db.LlmModel) llmProvider {
	out := llmProvider{
		ID:        p.ID,
		Name:      p.Name,
		Kind:      p.Kind,
		BaseURL:   p.BaseUrl,
		HasAPIKey: p.ApiKey != nil,
		LastError: ptr(p.LastError.String, p.LastError.Valid),
		CreatedAt: p.CreatedAt.Time.UTC(),
		Models:    []llmModel{},
	}
	for _, m := range models {
		if m.ProviderID == p.ID {
			out.Models = append(out.Models, toLLMModel(m))
		}
	}
	return out
}

func toLLMModel(m db.LlmModel) llmModel {
	return llmModel{
		ID:                 m.ID,
		ProviderID:         m.ProviderID,
		Model:              m.Model,
		DisplayName:        ptr(m.DisplayName.String, m.DisplayName.Valid),
		Available:          m.Available,
		IsDefault:          m.IsDefault,
		SupportedEfforts:   m.SupportedEfforts,
		ReportedMaxContext: ptr(m.ReportedMaxContext.Int32, m.ReportedMaxContext.Valid),
		ReportedMaxOutput:  ptr(m.ReportedMaxOutput.Int32, m.ReportedMaxOutput.Valid),
		modelSettings: modelSettings{
			Effort:          ptr(m.Effort.String, m.Effort.Valid),
			MaxContext:      ptr(m.MaxContext.Int32, m.MaxContext.Valid),
			MaxOutputTokens: ptr(m.MaxOutputTokens.Int32, m.MaxOutputTokens.Valid),
			Temperature:     ptr(m.Temperature.Float64, m.Temperature.Valid),
		},
	}
}

func (l *LLMController) handleListProviders(c *echo.Context) error {
	ctx := c.Request().Context()
	providers, err := l.queries.ListLLMProviders(ctx)
	if err != nil {
		slog.Error("list llm providers", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list providers")
	}
	models, err := l.queries.ListLLMModels(ctx)
	if err != nil {
		slog.Error("list llm models", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list providers")
	}
	out := make([]llmProvider, len(providers))
	for i, p := range providers {
		out[i] = toLLMProvider(p, models)
	}
	return c.JSON(http.StatusOK, out)
}

func (l *LLMController) handleCreateProvider(c *echo.Context) error {
	req, err := bindProvider(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}
	ctx := c.Request().Context()
	models, err := l.client.ListModels(ctx, llm.Provider{Kind: req.Kind, BaseURL: req.BaseURL, APIKey: req.APIKey})
	if err != nil {
		return jsonError(c, http.StatusBadGateway, "could not fetch models: "+err.Error())
	}

	var key []byte
	if req.APIKey != "" {
		key = l.box.Seal(req.APIKey)
	}
	var created db.LlmProvider
	err = pgx.BeginFunc(ctx, l.pool, func(tx pgx.Tx) error {
		q := l.queries.WithTx(tx)
		created, err = q.CreateLLMProvider(ctx, db.CreateLLMProviderParams{
			Name: req.Name, Kind: req.Kind, BaseUrl: req.BaseURL, ApiKey: key,
		})
		if err != nil {
			return err
		}
		return syncModels(ctx, q, created.ID, models)
	})
	if err != nil {
		return providerWriteError(c, "create", err)
	}
	return l.respondProvider(c, http.StatusCreated, created)
}

func (l *LLMController) handleUpdateProvider(c *echo.Context) error {
	existing, ok := l.loadProvider(c)
	if !ok {
		return nil
	}
	req, err := bindProvider(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}

	key := existing.ApiKey
	apiKey := req.APIKey
	if apiKey != "" {
		key = l.box.Seal(apiKey)
	} else if apiKey, err = l.openKey(existing); err != nil {
		return jsonError(c, http.StatusInternalServerError, "could not decrypt the stored API key")
	}

	ctx := c.Request().Context()
	models, err := l.client.ListModels(ctx, llm.Provider{Kind: req.Kind, BaseURL: req.BaseURL, APIKey: apiKey})
	if err != nil {
		return jsonError(c, http.StatusBadGateway, "could not fetch models: "+err.Error())
	}

	var updated db.LlmProvider
	err = pgx.BeginFunc(ctx, l.pool, func(tx pgx.Tx) error {
		q := l.queries.WithTx(tx)
		updated, err = q.UpdateLLMProvider(ctx, db.UpdateLLMProviderParams{
			ID: existing.ID, Name: req.Name, Kind: req.Kind, BaseUrl: req.BaseURL, ApiKey: key,
		})
		if err != nil {
			return err
		}
		return syncModels(ctx, q, updated.ID, models)
	})
	if err != nil {
		return providerWriteError(c, "update", err)
	}
	return l.respondProvider(c, http.StatusOK, updated)
}

func (l *LLMController) handleDeleteProvider(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid provider id")
	}
	n, err := l.queries.DeleteLLMProvider(c.Request().Context(), id)
	if err != nil {
		slog.Error("delete llm provider", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not delete provider")
	}
	if n == 0 {
		return jsonError(c, http.StatusNotFound, "provider not found")
	}
	return c.NoContent(http.StatusNoContent)
}

func (l *LLMController) handleRefreshProvider(c *echo.Context) error {
	p, ok := l.loadProvider(c)
	if !ok {
		return nil
	}
	apiKey, err := l.openKey(p)
	if err != nil {
		return jsonError(c, http.StatusInternalServerError, "could not decrypt the stored API key")
	}
	ctx := c.Request().Context()
	models, err := l.client.ListModels(ctx, llm.Provider{Kind: p.Kind, BaseURL: p.BaseUrl, APIKey: apiKey})
	if err != nil {
		l.setProviderError(ctx, p.ID, err.Error())
		return jsonError(c, http.StatusBadGateway, "could not fetch models: "+err.Error())
	}
	err = pgx.BeginFunc(ctx, l.pool, func(tx pgx.Tx) error {
		q := l.queries.WithTx(tx)
		if p, err = q.SetLLMProviderError(ctx, db.SetLLMProviderErrorParams{ID: p.ID}); err != nil {
			return err
		}
		return syncModels(ctx, q, p.ID, models)
	})
	if err != nil {
		slog.Error("refresh llm models", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not save models")
	}
	return l.respondProvider(c, http.StatusOK, p)
}

func (l *LLMController) handleUpdateModel(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid model id")
	}
	var req modelSettings
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}

	ctx := c.Request().Context()
	row, err := l.queries.GetLLMModel(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return jsonError(c, http.StatusNotFound, "model not found")
	}
	if err != nil {
		slog.Error("get llm model", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not update model")
	}
	if err := validateSettings(req, row.LlmModel, row.ProviderKind); err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}

	updated, err := l.queries.UpdateLLMModelSettings(ctx, db.UpdateLLMModelSettingsParams{
		ID:              id,
		Effort:          pgtype.Text{String: deref(req.Effort), Valid: req.Effort != nil},
		MaxContext:      pgtype.Int4{Int32: deref(req.MaxContext), Valid: req.MaxContext != nil},
		MaxOutputTokens: pgtype.Int4{Int32: deref(req.MaxOutputTokens), Valid: req.MaxOutputTokens != nil},
		Temperature:     pgtype.Float8{Float64: deref(req.Temperature), Valid: req.Temperature != nil},
	})
	if err != nil {
		slog.Error("update llm model", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not update model")
	}
	return c.JSON(http.StatusOK, toLLMModel(updated))
}

func (l *LLMController) handleSetDefaultModel(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid model id")
	}
	ctx := c.Request().Context()
	err = pgx.BeginFunc(ctx, l.pool, func(tx pgx.Tx) error {
		q := l.queries.WithTx(tx)
		if err := q.ClearDefaultLLMModel(ctx); err != nil {
			return err
		}
		n, err := q.SetDefaultLLMModel(ctx, id)
		if err == nil && n == 0 {
			err = errModelUnavailable // rolls back, keeping the old default
		}
		return err
	})
	if errors.Is(err, errModelUnavailable) {
		return jsonError(c, http.StatusNotFound, err.Error())
	}
	if err != nil {
		slog.Error("set default llm model", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not set default model")
	}
	return c.NoContent(http.StatusNoContent)
}

var errModelUnavailable = errors.New("model not found or no longer available")

func (l *LLMController) loadProvider(c *echo.Context) (p db.LlmProvider, ok bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		_ = jsonError(c, http.StatusBadRequest, "invalid provider id")
		return p, false
	}
	p, err = l.queries.GetLLMProvider(c.Request().Context(), id)
	if errors.Is(err, pgx.ErrNoRows) {
		_ = jsonError(c, http.StatusNotFound, "provider not found")
		return p, false
	}
	if err != nil {
		slog.Error("get llm provider", "err", err)
		_ = jsonError(c, http.StatusInternalServerError, "could not load provider")
		return p, false
	}
	return p, true
}

func (l *LLMController) respondProvider(c *echo.Context, status int, p db.LlmProvider) error {
	models, err := l.queries.ListLLMModelsByProvider(c.Request().Context(), p.ID)
	if err != nil {
		slog.Error("list llm models", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not list models")
	}
	return c.JSON(status, toLLMProvider(p, models))
}

func (l *LLMController) setProviderError(ctx context.Context, id int64, msg string) {
	if _, err := l.queries.SetLLMProviderError(ctx, db.SetLLMProviderErrorParams{
		ID: id, LastError: pgtype.Text{String: msg, Valid: true},
	}); err != nil {
		slog.Error("mark llm provider offline", "provider", id, "err", err)
	}
}

func (l *LLMController) openKey(p db.LlmProvider) (string, error) {
	if p.ApiKey == nil {
		return "", nil
	}
	key, err := l.box.Open(p.ApiKey)
	if err != nil {
		slog.Error("decrypt llm api key: was ENCRYPTION_KEY changed?", "provider", p.ID, "err", err)
	}
	return key, err
}

func syncModels(ctx context.Context, q *db.Queries, providerID int64, models []llm.Model) error {
	ids := make([]string, len(models))
	for i, m := range models {
		ids[i] = m.ID
		if err := q.UpsertLLMModel(ctx, db.UpsertLLMModelParams{
			ProviderID:         providerID,
			Model:              m.ID,
			DisplayName:        pgtype.Text{String: deref(m.DisplayName), Valid: m.DisplayName != nil},
			SupportedEfforts:   m.Efforts,
			ReportedMaxContext: pgtype.Int4{Int32: deref(m.MaxContext), Valid: m.MaxContext != nil},
			ReportedMaxOutput:  pgtype.Int4{Int32: deref(m.MaxOutput), Valid: m.MaxOutput != nil},
		}); err != nil {
			return err
		}
	}
	return q.MarkMissingLLMModelsUnavailable(ctx, db.MarkMissingLLMModelsUnavailableParams{
		ProviderID: providerID, Models: ids,
	})
}

func bindProvider(c *echo.Context) (providerRequest, error) {
	var req providerRequest
	if err := c.Bind(&req); err != nil {
		return req, errors.New("invalid request body")
	}
	name, err := cleanName(req.Name)
	if err != nil {
		return req, err
	}
	req.Name = name
	if !llm.ValidKind(req.Kind) {
		return req, errors.New("kind must be one of: " + strings.Join(llm.Kinds, ", "))
	}
	if req.BaseURL, err = llm.NormalizeBaseURL(req.BaseURL); err != nil {
		return req, err
	}
	req.APIKey = strings.TrimSpace(req.APIKey)
	if len(req.APIKey) > 4096 {
		return req, errors.New("API key is too long")
	}
	return req, nil
}

func validateSettings(s modelSettings, m db.LlmModel, kind string) error {
	if s.Effort != nil && !llm.EffortAllowed(*s.Effort, m.SupportedEfforts) {
		return errors.New("this model does not support that effort level")
	}
	if err := validateLimit("max context", s.MaxContext, m.ReportedMaxContext); err != nil {
		return err
	}
	if err := validateLimit("max output tokens", s.MaxOutputTokens, m.ReportedMaxOutput); err != nil {
		return err
	}
	if t := s.Temperature; t != nil {
		maxTemp := 2.0
		if kind == llm.KindAnthropicMessages {
			maxTemp = 1
		}
		if *t < 0 || *t > maxTemp {
			return errors.New("temperature must be between 0 and " + strconv.FormatFloat(maxTemp, 'f', -1, 64))
		}
	}
	return nil
}

func validateLimit(label string, v *int32, reported pgtype.Int4) error {
	if v == nil {
		return nil
	}
	if *v <= 0 {
		return errors.New(label + " must be positive")
	}
	if reported.Valid && *v > reported.Int32 {
		return errors.New(label + " cannot exceed the model's limit of " + strconv.Itoa(int(reported.Int32)))
	}
	return nil
}

func providerWriteError(c *echo.Context, action string, err error) error {
	if isUniqueViolation(err) {
		return jsonError(c, http.StatusConflict, "a provider with that name already exists")
	}
	slog.Error(action+" llm provider", "err", err)
	return jsonError(c, http.StatusInternalServerError, "could not "+action+" provider")
}

func ptr[T any](v T, ok bool) *T {
	if !ok {
		return nil
	}
	return &v
}

func deref[T any](p *T) T {
	var zero T
	if p == nil {
		return zero
	}
	return *p
}
