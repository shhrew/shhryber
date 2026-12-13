-- name: ListScopeItems :many
SELECT * FROM scope_items WHERE program_id = $1 ORDER BY in_scope DESC, asset;

-- name: CreateScopeItem :one
INSERT INTO scope_items (program_id, asset, asset_type, in_scope, notes)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

-- name: UpdateScopeItem :one
UPDATE scope_items SET asset = $2, asset_type = $3, in_scope = $4, notes = $5
WHERE id = $1
RETURNING *;

-- name: DeleteScopeItem :execrows
DELETE FROM scope_items WHERE id = $1;

-- Imports replace what the platform says about an asset but keep assets it no longer lists.
-- name: UpsertScopeItem :one
INSERT INTO scope_items (program_id, asset, asset_type, in_scope, notes)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (program_id, asset) DO UPDATE SET
    asset_type = excluded.asset_type,
    in_scope   = excluded.in_scope,
    notes      = excluded.notes
RETURNING (xmax = 0)::boolean AS inserted;

-- name: DeleteScopeItems :execrows
DELETE FROM scope_items WHERE program_id = @program_id AND id = ANY (@ids::bigint[]);
