-- name: CountActiveUsers :one
SELECT count(*) FROM users WHERE deleted_at IS NULL;

-- name: CreateUser :one
INSERT INTO users (username, password)
VALUES ($1, $2)
RETURNING id, username, created_at;

-- name: GetActiveUserByUsername :one
SELECT id, username, password FROM users
WHERE username = $1 AND deleted_at IS NULL;
