-- name: ListLLMProviders :many
SELECT * FROM llm_providers ORDER BY name;

-- name: GetLLMProvider :one
SELECT * FROM llm_providers WHERE id = $1;

-- name: CreateLLMProvider :one
INSERT INTO llm_providers (name, kind, base_url, api_key)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: UpdateLLMProvider :one
UPDATE llm_providers SET name = $2, kind = $3, base_url = $4, api_key = $5, last_error = NULL
WHERE id = $1
RETURNING *;

-- name: SetLLMProviderError :one
UPDATE llm_providers SET last_error = $2 WHERE id = $1
RETURNING *;

-- name: DeleteLLMProvider :execrows
DELETE FROM llm_providers WHERE id = $1;

-- name: ListLLMModels :many
SELECT * FROM llm_models ORDER BY provider_id, model;

-- name: ListLLMModelsByProvider :many
SELECT * FROM llm_models WHERE provider_id = $1 ORDER BY model;

-- name: GetLLMModel :one
SELECT sqlc.embed(m), p.kind AS provider_kind
FROM llm_models m
JOIN llm_providers p ON p.id = m.provider_id
WHERE m.id = $1;

-- Settings the provider no longer allows are dropped or clamped.
-- name: UpsertLLMModel :exec
INSERT INTO llm_models (provider_id, model, display_name, supported_efforts, reported_max_context, reported_max_output)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (provider_id, model) DO UPDATE SET
    display_name         = excluded.display_name,
    supported_efforts    = excluded.supported_efforts,
    reported_max_context = excluded.reported_max_context,
    reported_max_output  = excluded.reported_max_output,
    available            = true,
    effort = CASE
        WHEN excluded.supported_efforts IS NULL OR llm_models.effort = ANY (excluded.supported_efforts)
        THEN llm_models.effort
    END,
    max_context = CASE
        WHEN llm_models.max_context > excluded.reported_max_context THEN excluded.reported_max_context
        ELSE llm_models.max_context
    END,
    max_output_tokens = CASE
        WHEN llm_models.max_output_tokens > excluded.reported_max_output THEN excluded.reported_max_output
        ELSE llm_models.max_output_tokens
    END;

-- name: MarkMissingLLMModelsUnavailable :exec
UPDATE llm_models SET available = false
WHERE provider_id = @provider_id AND model <> ALL (@models::text[]);

-- name: UpdateLLMModelSettings :one
UPDATE llm_models
SET effort = $2, max_context = $3, max_output_tokens = $4, temperature = $5
WHERE id = $1
RETURNING *;

-- name: ClearDefaultLLMModel :exec
UPDATE llm_models SET is_default = false WHERE is_default;

-- name: SetDefaultLLMModel :execrows
UPDATE llm_models SET is_default = true WHERE id = $1 AND available;
