-- +goose Up
CREATE TABLE llm_providers (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       TEXT NOT NULL UNIQUE,
    -- the request/response format used to call the provider
    kind       TEXT NOT NULL CHECK (kind IN ('openai_chat', 'openai_responses', 'anthropic_messages')),
    base_url   TEXT NOT NULL,
    api_key    BYTEA, -- AES-GCM sealed; NULL = no key
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE llm_models (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    provider_id          BIGINT NOT NULL REFERENCES llm_providers (id) ON DELETE CASCADE,
    model                TEXT NOT NULL,
    display_name         TEXT,
    available            BOOLEAN NOT NULL DEFAULT true, -- false once the provider stops listing it
    is_default           BOOLEAN NOT NULL DEFAULT false,
    -- reported by the provider on refresh; NULL = not reported
    supported_efforts    TEXT[],
    reported_max_context INT,
    reported_max_output  INT,
    -- user settings; NULL = provider default
    effort               TEXT CHECK (effort IN ('none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max')),
    max_context          INT CHECK (max_context > 0),
    max_output_tokens    INT CHECK (max_output_tokens > 0),
    temperature          DOUBLE PRECISION CHECK (temperature BETWEEN 0 AND 2),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider_id, model)
);

CREATE UNIQUE INDEX llm_models_one_default_idx ON llm_models (is_default) WHERE is_default;

-- +goose Down
DROP TABLE llm_models;
DROP TABLE llm_providers;
