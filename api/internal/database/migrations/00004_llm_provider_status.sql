-- +goose Up
-- why the last model fetch failed; NULL = the provider answered (online)
ALTER TABLE llm_providers ADD COLUMN last_error TEXT;

-- +goose Down
ALTER TABLE llm_providers DROP COLUMN last_error;
