-- name: ListTasks :many
SELECT * FROM tasks WHERE program_id = $1 ORDER BY created_at DESC;

-- name: CreateTask :one
INSERT INTO tasks (program_id, name, objective, initial_assets)
VALUES ($1, $2, $3, $4)
RETURNING *;
