-- +goose Up
CREATE TABLE tasks (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    program_id      BIGINT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    objective       TEXT NOT NULL,
    initial_assets  TEXT[] NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (program_id, name)
);

-- +goose Down
DROP TABLE tasks;
