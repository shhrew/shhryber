package llm

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func serve(t *testing.T, check func(*http.Request), body string) string {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		check(r)
		if strings.Contains(body, `"error"`) {
			w.WriteHeader(http.StatusUnauthorized)
		}
		w.Write([]byte(body))
	}))
	t.Cleanup(srv.Close)
	return srv.URL + "/v1"
}

func TestListOpenAI(t *testing.T) {
	url := serve(t, func(r *http.Request) {
		if r.URL.Path != "/v1/models" || r.Header.Get("Authorization") != "Bearer sk-test" {
			t.Errorf("unexpected request %s auth=%q", r.URL.Path, r.Header.Get("Authorization"))
		}
	}, `{"data":[
		{"id":"gpt-5","object":"model"},
		{"id":"or/model","name":"OR Model","context_length":200000,"top_provider":{"max_completion_tokens":8192}},
		{"id":"local","max_model_len":32768},
		{"id":""}
	]}`)

	got, err := NewClient().ListModels(context.Background(), Provider{Kind: KindOpenAIResponses, BaseURL: url, APIKey: "sk-test"})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 {
		t.Fatalf("got %d models", len(got))
	}
	if got[0].ID != "gpt-5" || got[0].Efforts != nil || got[0].MaxContext != nil {
		t.Errorf("gpt-5: %+v", got[0])
	}
	if *got[1].DisplayName != "OR Model" || *got[1].MaxContext != 200000 || *got[1].MaxOutput != 8192 {
		t.Errorf("openrouter: %+v", got[1])
	}
	if *got[2].MaxContext != 32768 {
		t.Errorf("vllm: %+v", got[2])
	}
}

func TestListAnthropic(t *testing.T) {
	url := serve(t, func(r *http.Request) {
		if r.Header.Get("x-api-key") != "sk-ant" || r.Header.Get("anthropic-version") == "" {
			t.Errorf("missing anthropic headers")
		}
	}, `{"data":[
		{"id":"claude-a","display_name":"Claude A","max_input_tokens":1000000,"max_tokens":128000,
		 "capabilities":{"effort":{"supported":true,"low":{"supported":true},"medium":{"supported":true},
		 "high":{"supported":true},"max":{"supported":true},"xhigh":null}}},
		{"id":"claude-b","capabilities":{"effort":{"supported":false}}},
		{"id":"claude-c"}
	],"has_more":false}`)

	got, err := NewClient().ListModels(context.Background(), Provider{Kind: KindAnthropicMessages, BaseURL: url, APIKey: "sk-ant"})
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"low", "medium", "high", "max"}; !reflect.DeepEqual(got[0].Efforts, want) {
		t.Errorf("efforts = %v, want %v", got[0].Efforts, want)
	}
	if *got[0].MaxContext != 1000000 || *got[0].MaxOutput != 128000 {
		t.Errorf("limits: %+v", got[0])
	}
	if got[1].Efforts == nil || len(got[1].Efforts) != 0 {
		t.Errorf("unsupported effort should be empty, got %#v", got[1].Efforts)
	}
	if got[2].Efforts != nil {
		t.Errorf("unreported effort should be nil, got %#v", got[2].Efforts)
	}
}

func TestProviderError(t *testing.T) {
	url := serve(t, func(*http.Request) {}, `{"error":{"message":"invalid x-api-key"}}`)
	_, err := NewClient().ListModels(context.Background(), Provider{Kind: KindAnthropicMessages, BaseURL: url})
	if err == nil || !strings.Contains(err.Error(), "401") || !strings.Contains(err.Error(), "invalid x-api-key") {
		t.Fatalf("err = %v", err)
	}
}

func TestNormalizeBaseURL(t *testing.T) {
	if got, err := NormalizeBaseURL(" https://api.openai.com/v1/ "); err != nil || got != "https://api.openai.com/v1" {
		t.Errorf("got %q, %v", got, err)
	}
	for _, bad := range []string{"", "api.openai.com", "ftp://x", "https://", "https://x/v1?a=b"} {
		if _, err := NormalizeBaseURL(bad); err == nil {
			t.Errorf("%q accepted", bad)
		}
	}
}

func TestEffortAllowed(t *testing.T) {
	cases := []struct {
		effort    string
		supported []string
		want      bool
	}{
		{"high", nil, true},
		{"bogus", nil, false},
		{"xhigh", []string{"low", "high"}, false},
		{"low", []string{"low", "high"}, true},
		{"low", []string{}, false},
	}
	for _, c := range cases {
		if got := EffortAllowed(c.effort, c.supported); got != c.want {
			t.Errorf("EffortAllowed(%q, %v) = %v", c.effort, c.supported, got)
		}
	}
}
