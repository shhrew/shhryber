package llm

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"
)

const (
	KindOpenAIChat        = "openai_chat"        // POST /chat/completions
	KindOpenAIResponses   = "openai_responses"   // POST /responses
	KindAnthropicMessages = "anthropic_messages" // POST /messages

	anthropicVersion = "2023-06-01"
	maxBody          = 16 << 20
)

// Efforts must match the CHECK constraint on llm_models.effort.
var Efforts = []string{"none", "minimal", "low", "medium", "high", "xhigh", "max"}

// Kinds must match the CHECK constraint on llm_providers.kind.
var Kinds = []string{KindOpenAIChat, KindOpenAIResponses, KindAnthropicMessages}

func ValidKind(kind string) bool { return slices.Contains(Kinds, kind) }

type Provider struct {
	Kind    string
	BaseURL string
	APIKey  string
}

type Model struct {
	ID          string
	DisplayName *string
	Efforts     []string // nil when unknown and empty when the model has no effort control.
	MaxContext  *int32
	MaxOutput   *int32
}

type Client struct {
	HTTP *http.Client
}

func NewClient() *Client {
	return &Client{HTTP: &http.Client{Timeout: 15 * time.Second}}
}

func (c *Client) ListModels(ctx context.Context, p Provider) ([]Model, error) {
	switch p.Kind {
	case KindOpenAIChat, KindOpenAIResponses:
		return c.listOpenAI(ctx, p)
	case KindAnthropicMessages:
		return c.listAnthropic(ctx, p)
	}
	return nil, fmt.Errorf("unknown provider kind %q", p.Kind)
}

type openAIModel struct {
	ID            string  `json:"id"`
	Name          *string `json:"name"`           // OpenRouter
	ContextLength *int32  `json:"context_length"` // OpenRouter
	MaxModelLen   *int32  `json:"max_model_len"`  // vLLM
	TopProvider   *struct {
		MaxCompletionTokens *int32 `json:"max_completion_tokens"`
	} `json:"top_provider"` // OpenRouter
}

func (c *Client) listOpenAI(ctx context.Context, p Provider) ([]Model, error) {
	var body struct {
		Data []openAIModel `json:"data"`
	}
	header := http.Header{}
	if p.APIKey != "" {
		header.Set("Authorization", "Bearer "+p.APIKey)
	}
	if err := c.get(ctx, p.BaseURL+"/models", header, &body); err != nil {
		return nil, err
	}
	out := make([]Model, 0, len(body.Data))
	for _, m := range body.Data {
		if m.ID == "" {
			continue
		}
		model := Model{ID: m.ID, DisplayName: m.Name, MaxContext: m.ContextLength}
		if model.MaxContext == nil {
			model.MaxContext = m.MaxModelLen
		}
		if m.TopProvider != nil {
			model.MaxOutput = m.TopProvider.MaxCompletionTokens
		}
		out = append(out, model)
	}
	return out, nil
}

type anthropicModel struct {
	ID             string  `json:"id"`
	DisplayName    *string `json:"display_name"`
	MaxInputTokens *int32  `json:"max_input_tokens"`
	MaxTokens      *int32  `json:"max_tokens"`
	Capabilities   *struct {
		Effort map[string]json.RawMessage `json:"effort"`
	} `json:"capabilities"`
}

func (c *Client) listAnthropic(ctx context.Context, p Provider) ([]Model, error) {
	header := http.Header{}
	header.Set("anthropic-version", anthropicVersion)
	if p.APIKey != "" {
		header.Set("x-api-key", p.APIKey)
	}
	var out []Model
	afterID := ""
	for {
		q := url.Values{"limit": {"1000"}}
		if afterID != "" {
			q.Set("after_id", afterID)
		}
		var page struct {
			Data    []anthropicModel `json:"data"`
			HasMore bool             `json:"has_more"`
			LastID  string           `json:"last_id"`
		}
		if err := c.get(ctx, p.BaseURL+"/models?"+q.Encode(), header, &page); err != nil {
			return nil, err
		}
		for _, m := range page.Data {
			if m.ID == "" {
				continue
			}
			model := Model{ID: m.ID, DisplayName: m.DisplayName, MaxContext: m.MaxInputTokens, MaxOutput: m.MaxTokens}
			if m.Capabilities != nil {
				model.Efforts = anthropicEfforts(m.Capabilities.Effort)
			}
			out = append(out, model)
		}
		if !page.HasMore || page.LastID == "" || page.LastID == afterID {
			return out, nil
		}
		afterID = page.LastID
	}
}

func anthropicEfforts(effort map[string]json.RawMessage) []string {
	if effort == nil {
		return nil
	}
	if !supported(effort["supported"]) {
		return []string{}
	}
	levels := []string{}
	for _, level := range Efforts {
		var l struct {
			Supported bool `json:"supported"`
		}
		if raw, ok := effort[level]; ok && json.Unmarshal(raw, &l) == nil && l.Supported {
			levels = append(levels, level)
		}
	}
	return levels
}

func supported(raw json.RawMessage) bool {
	var b bool
	return json.Unmarshal(raw, &b) == nil && b
}

func (c *Client) get(ctx context.Context, url string, header http.Header, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header = header
	req.Header.Set("Accept", "application/json")
	res, err := c.HTTP.Do(req)
	if err != nil {
		return errors.New("could not reach provider")
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, maxBody))
	if err != nil {
		return errors.New("could not read provider response")
	}
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("provider responded with %s%s", res.Status, providerMessage(body))
	}
	if err := json.Unmarshal(body, out); err != nil {
		return errors.New("provider returned an unexpected response")
	}
	return nil
}

func providerMessage(body []byte) string {
	var e struct {
		Error struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	if json.Unmarshal(body, &e) != nil || e.Error.Message == "" {
		return ""
	}
	msg := e.Error.Message
	if len(msg) > 200 {
		msg = msg[:200] + "…"
	}
	return ": " + msg
}

func NormalizeBaseURL(raw string) (string, error) {
	raw = strings.TrimRight(strings.TrimSpace(raw), "/")
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || len(raw) > 2048 {
		return "", errors.New("base URL must be an http(s) URL")
	}
	if u.RawQuery != "" || u.Fragment != "" {
		return "", errors.New("base URL must not contain a query or fragment")
	}
	return raw, nil
}

func EffortAllowed(effort string, supported []string) bool {
	if !slices.Contains(Efforts, effort) {
		return false
	}
	return supported == nil || slices.Contains(supported, effort)
}
