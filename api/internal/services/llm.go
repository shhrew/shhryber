package services

import (
	"context"
	"errors"
	"log/slog"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/llm"
	"github.com/shhrew/shhryber/api/internal/secretbox"
)

const errProviderExists = "a provider with that name already exists"

type Provider struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Kind      string    `json:"kind"`
	BaseURL   string    `json:"base_url"`
	HasAPIKey bool      `json:"has_api_key"`
	LastError *string   `json:"last_error"` // nil = online
	CreatedAt time.Time `json:"created_at"`
	Models    []Model   `json:"models"`
}

type Model struct {
	ID                 int64    `json:"id"`
	ProviderID         int64    `json:"provider_id"`
	Model              string   `json:"model"`
	DisplayName        *string  `json:"display_name"`
	Available          bool     `json:"available"`
	IsDefault          bool     `json:"is_default"`
	SupportedEfforts   []string `json:"supported_efforts"`
	ReportedMaxContext *int32   `json:"reported_max_context"`
	ReportedMaxOutput  *int32   `json:"reported_max_output"`
	ModelSettings
}

// A nil setting means "use the provider's default".
type ModelSettings struct {
	Effort          *string  `json:"effort"`
	MaxContext      *int32   `json:"max_context"`
	MaxOutputTokens *int32   `json:"max_output_tokens"`
	Temperature     *float64 `json:"temperature"`
}

type ProviderInput struct {
	Name    string
	Kind    string
	BaseURL string
	APIKey  string // on update, empty keeps the stored key
}

type ModelLister interface {
	ListModels(ctx context.Context, p llm.Provider) ([]llm.Model, error)
}

func toProvider(p db.LlmProvider, models []db.LlmModel) Provider {
	out := Provider{
		ID:        p.ID,
		Name:      p.Name,
		Kind:      p.Kind,
		BaseURL:   p.BaseUrl,
		HasAPIKey: p.ApiKey != nil,
		LastError: ptr(p.LastError.String, p.LastError.Valid),
		CreatedAt: p.CreatedAt.Time.UTC(),
		Models:    []Model{},
	}
	for _, m := range models {
		if m.ProviderID == p.ID {
			out.Models = append(out.Models, toModel(m))
		}
	}
	return out
}

func toModel(m db.LlmModel) Model {
	return Model{
		ID:                 m.ID,
		ProviderID:         m.ProviderID,
		Model:              m.Model,
		DisplayName:        ptr(m.DisplayName.String, m.DisplayName.Valid),
		Available:          m.Available,
		IsDefault:          m.IsDefault,
		SupportedEfforts:   m.SupportedEfforts,
		ReportedMaxContext: ptr(m.ReportedMaxContext.Int32, m.ReportedMaxContext.Valid),
		ReportedMaxOutput:  ptr(m.ReportedMaxOutput.Int32, m.ReportedMaxOutput.Valid),
		ModelSettings: ModelSettings{
			Effort:          ptr(m.Effort.String, m.Effort.Valid),
			MaxContext:      ptr(m.MaxContext.Int32, m.MaxContext.Valid),
			MaxOutputTokens: ptr(m.MaxOutputTokens.Int32, m.MaxOutputTokens.Valid),
			Temperature:     ptr(m.Temperature.Float64, m.Temperature.Valid),
		},
	}
}

type LLMService struct {
	repo   Repository
	box    *secretbox.Box
	client ModelLister
}

func NewLLMService(repo Repository, box *secretbox.Box, client ModelLister) *LLMService {
	return &LLMService{repo: repo, box: box, client: client}
}

func (s *LLMService) ListProviders(ctx context.Context) ([]Provider, error) {
	providers, err := s.repo.ListLLMProviders(ctx)
	if err != nil {
		return nil, err
	}
	models, err := s.repo.ListLLMModels(ctx)
	if err != nil {
		return nil, err
	}
	return mapSlice(providers, func(p db.LlmProvider) Provider { return toProvider(p, models) }), nil
}

func (s *LLMService) CreateProvider(ctx context.Context, in ProviderInput) (Provider, error) {
	models, err := s.fetchModels(ctx, llm.Provider{Kind: in.Kind, BaseURL: in.BaseURL, APIKey: in.APIKey})
	if err != nil {
		return Provider{}, err
	}
	var key []byte
	if in.APIKey != "" {
		key = s.box.Seal(in.APIKey)
	}
	var out Provider
	err = s.repo.InTx(ctx, func(q db.Querier) error {
		created, err := q.CreateLLMProvider(ctx, db.CreateLLMProviderParams{
			Name: in.Name, Kind: in.Kind, BaseUrl: in.BaseURL, ApiKey: key,
		})
		if err != nil {
			return err
		}
		out, err = syncModels(ctx, q, created, models)
		return err
	})
	if err != nil {
		return Provider{}, pgError(err, errProviderExists, "")
	}
	return out, nil
}

func (s *LLMService) UpdateProvider(ctx context.Context, id int64, in ProviderInput) (Provider, error) {
	existing, err := s.getProvider(ctx, id)
	if err != nil {
		return Provider{}, err
	}
	key := existing.ApiKey
	apiKey := in.APIKey
	if apiKey != "" {
		key = s.box.Seal(apiKey)
	} else if apiKey, err = s.openKey(existing); err != nil {
		return Provider{}, err
	}

	models, err := s.fetchModels(ctx, llm.Provider{Kind: in.Kind, BaseURL: in.BaseURL, APIKey: apiKey})
	if err != nil {
		return Provider{}, err
	}
	var out Provider
	err = s.repo.InTx(ctx, func(q db.Querier) error {
		updated, err := q.UpdateLLMProvider(ctx, db.UpdateLLMProviderParams{
			ID: existing.ID, Name: in.Name, Kind: in.Kind, BaseUrl: in.BaseURL, ApiKey: key,
		})
		if err != nil {
			return err
		}
		out, err = syncModels(ctx, q, updated, models)
		return err
	})
	if err != nil {
		return Provider{}, pgError(err, errProviderExists, "")
	}
	return out, nil
}

func (s *LLMService) DeleteProvider(ctx context.Context, id int64) error {
	n, err := s.repo.DeleteLLMProvider(ctx, id)
	if err != nil {
		return err
	}
	if n == 0 {
		return newPublicError(ErrorTypeNotFound, "provider not found")
	}
	return nil
}

func (s *LLMService) RefreshProvider(ctx context.Context, id int64) (Provider, error) {
	p, err := s.getProvider(ctx, id)
	if err != nil {
		return Provider{}, err
	}
	apiKey, err := s.openKey(p)
	if err != nil {
		return Provider{}, err
	}
	models, err := s.client.ListModels(ctx, llm.Provider{Kind: p.Kind, BaseURL: p.BaseUrl, APIKey: apiKey})
	if err != nil {
		s.setProviderError(ctx, p.ID, err.Error())
		return Provider{}, upstreamError(err)
	}
	var out Provider
	err = s.repo.InTx(ctx, func(q db.Querier) error {
		online, err := q.SetLLMProviderError(ctx, db.SetLLMProviderErrorParams{ID: p.ID})
		if err != nil {
			return err
		}
		out, err = syncModels(ctx, q, online, models)
		return err
	})
	return out, err
}

func (s *LLMService) UpdateModel(ctx context.Context, id int64, settings ModelSettings) (Model, error) {
	row, err := s.repo.GetLLMModel(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Model{}, newPublicError(ErrorTypeNotFound, "model not found")
	}
	if err != nil {
		return Model{}, err
	}
	if err := checkSettings(settings, row.LlmModel, row.ProviderKind); err != nil {
		return Model{}, err
	}
	updated, err := s.repo.UpdateLLMModelSettings(ctx, db.UpdateLLMModelSettingsParams{
		ID:              id,
		Effort:          pgtype.Text{String: deref(settings.Effort), Valid: settings.Effort != nil},
		MaxContext:      pgtype.Int4{Int32: deref(settings.MaxContext), Valid: settings.MaxContext != nil},
		MaxOutputTokens: pgtype.Int4{Int32: deref(settings.MaxOutputTokens), Valid: settings.MaxOutputTokens != nil},
		Temperature:     pgtype.Float8{Float64: deref(settings.Temperature), Valid: settings.Temperature != nil},
	})
	if err != nil {
		return Model{}, err
	}
	return toModel(updated), nil
}

var errModelUnavailable = newPublicError(ErrorTypeNotFound, "model not found or no longer available")

func (s *LLMService) SetDefaultModel(ctx context.Context, id int64) error {
	return s.repo.InTx(ctx, func(q db.Querier) error {
		if err := q.ClearDefaultLLMModel(ctx); err != nil {
			return err
		}
		n, err := q.SetDefaultLLMModel(ctx, id)
		if err == nil && n == 0 {
			err = errModelUnavailable // rolls back, keeping the old default
		}
		return err
	})
}

func (s *LLMService) getProvider(ctx context.Context, id int64) (db.LlmProvider, error) {
	p, err := s.repo.GetLLMProvider(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return p, newPublicError(ErrorTypeNotFound, "provider not found")
	}
	return p, err
}

func (s *LLMService) fetchModels(ctx context.Context, p llm.Provider) ([]llm.Model, error) {
	models, err := s.client.ListModels(ctx, p)
	if err != nil {
		return nil, upstreamError(err)
	}
	return models, nil
}

func upstreamError(err error) error {
	return newPublicError(ErrorTypeUpstream, "could not fetch models: "+err.Error())
}

func (s *LLMService) setProviderError(ctx context.Context, id int64, msg string) {
	if _, err := s.repo.SetLLMProviderError(ctx, db.SetLLMProviderErrorParams{
		ID: id, LastError: pgtype.Text{String: msg, Valid: true},
	}); err != nil {
		slog.Error("mark llm provider offline", "provider", id, "err", err)
	}
}

func (s *LLMService) openKey(p db.LlmProvider) (string, error) {
	if p.ApiKey == nil {
		return "", nil
	}
	key, err := s.box.Open(p.ApiKey)
	if err != nil {
		slog.Error("decrypt llm api key: was ENCRYPTION_KEY changed?", "provider", p.ID, "err", err)
		return "", newPublicError(ErrorTypeInternal, "could not decrypt the stored API key")
	}
	return key, nil
}

func syncModels(ctx context.Context, q db.Querier, p db.LlmProvider, models []llm.Model) (Provider, error) {
	ids := make([]string, len(models))
	for i, m := range models {
		ids[i] = m.ID
		if err := q.UpsertLLMModel(ctx, db.UpsertLLMModelParams{
			ProviderID:         p.ID,
			Model:              m.ID,
			DisplayName:        pgtype.Text{String: deref(m.DisplayName), Valid: m.DisplayName != nil},
			SupportedEfforts:   m.Efforts,
			ReportedMaxContext: pgtype.Int4{Int32: deref(m.MaxContext), Valid: m.MaxContext != nil},
			ReportedMaxOutput:  pgtype.Int4{Int32: deref(m.MaxOutput), Valid: m.MaxOutput != nil},
		}); err != nil {
			return Provider{}, err
		}
	}
	if err := q.MarkMissingLLMModelsUnavailable(ctx, db.MarkMissingLLMModelsUnavailableParams{
		ProviderID: p.ID, Models: ids,
	}); err != nil {
		return Provider{}, err
	}
	rows, err := q.ListLLMModelsByProvider(ctx, p.ID)
	if err != nil {
		return Provider{}, err
	}
	return toProvider(p, rows), nil
}

func checkSettings(s ModelSettings, m db.LlmModel, kind string) error {
	if s.Effort != nil && !llm.EffortAllowed(*s.Effort, m.SupportedEfforts) {
		return newPublicError(ErrorTypeInvalid, "this model does not support that effort level")
	}
	if err := checkLimit("max context", s.MaxContext, m.ReportedMaxContext); err != nil {
		return err
	}
	if err := checkLimit("max output tokens", s.MaxOutputTokens, m.ReportedMaxOutput); err != nil {
		return err
	}
	if t := s.Temperature; t != nil {
		maxTemp := 2.0
		if kind == llm.KindAnthropicMessages {
			maxTemp = 1
		}
		if *t > maxTemp {
			return newPublicError(ErrorTypeInvalid, "temperature must be between 0 and "+strconv.FormatFloat(maxTemp, 'f', -1, 64))
		}
	}
	return nil
}

func checkLimit(label string, v *int32, reported pgtype.Int4) error {
	if v != nil && reported.Valid && *v > reported.Int32 {
		return newPublicError(ErrorTypeInvalid, label+" cannot exceed the model's limit of "+strconv.Itoa(int(reported.Int32)))
	}
	return nil
}
