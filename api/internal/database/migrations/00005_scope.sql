-- +goose Up
CREATE TABLE scope_items (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    program_id BIGINT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
    asset      TEXT NOT NULL,
    -- derived from the asset; 'other' = not something we can test directly (apps, notes, ...)
    asset_type TEXT NOT NULL CHECK (asset_type IN ('url', 'wildcard', 'ip', 'cidr', 'other')),
    -- out of scope items carve exclusions out of in scope wildcards/ranges
    in_scope   BOOLEAN NOT NULL,
    notes      TEXT, -- e.g. the platform's instructions for the asset
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (program_id, asset)
);

-- +goose Down
DROP TABLE scope_items;
