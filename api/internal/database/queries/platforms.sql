-- name: ListPlatforms :many
SELECT * FROM platforms ORDER BY name;

-- name: CreatePlatform :one
INSERT INTO platforms (name) VALUES ($1) RETURNING *;

-- name: ListProgramsByPlatform :many
SELECT * FROM programs WHERE platform_id = $1 ORDER BY name;

-- name: CreateProgram :one
INSERT INTO programs (platform_id, name) VALUES ($1, $2) RETURNING *;
