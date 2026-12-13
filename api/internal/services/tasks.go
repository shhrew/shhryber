package services

import (
	"context"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/shhrew/shhryber/api/internal/database/db"
	"github.com/shhrew/shhryber/api/internal/scope"
)

const (
	maxTaskNameLen  = 100
	maxObjectiveLen = 10_000
	maxAssets       = 50
)

type Task struct {
	ID            int64     `json:"id"`
	ProgramID     int64     `json:"program_id"`
	Name          string    `json:"name"`
	Objective     string    `json:"objective"`
	InitialAssets []string  `json:"initial_assets"`
	CreatedAt     time.Time `json:"created_at"`
}

type TaskInput struct {
	Name          string
	Objective     string
	InitialAssets []string
}

func toTask(t db.Task) Task {
	return Task{
		ID:            t.ID,
		ProgramID:     t.ProgramID,
		Name:          t.Name,
		Objective:     t.Objective,
		InitialAssets: t.InitialAssets,
		CreatedAt:     t.CreatedAt.Time.UTC(),
	}
}

type TaskService struct {
	repo  Repository
	scope *ScopeService
}

func NewTaskService(repo Repository, scope *ScopeService) *TaskService {
	return &TaskService{repo: repo, scope: scope}
}

func (s *TaskService) List(ctx context.Context, programID int64) ([]Task, error) {
	rows, err := s.repo.ListTasks(ctx, programID)
	if err != nil {
		return nil, err
	}
	return mapSlice(rows, toTask), nil
}

func (s *TaskService) Create(ctx context.Context, programID int64, in TaskInput) (Task, error) {
	in, err := cleanTask(in)
	if err != nil {
		return Task{}, err
	}
	checks, err := s.scope.Check(ctx, programID, in.InitialAssets)
	if err != nil {
		return Task{}, err
	}
	assets := make([]string, len(checks))
	for i, c := range checks {
		switch c.Status {
		case scope.StatusOutOfScope:
			return Task{}, newPublicError(ErrorTypeInvalid, fmt.Sprintf("%s is out of scope", c.Asset))
		case scope.StatusUnlisted:
			return Task{}, newPublicError(ErrorTypeInvalid, fmt.Sprintf("%s is not in scope, approve it into the scope first", c.Asset))
		}
		assets[i] = c.Asset
	}
	row, err := s.repo.CreateTask(ctx, db.CreateTaskParams{
		ProgramID: programID, Name: in.Name, Objective: in.Objective, InitialAssets: assets,
	})
	if err != nil {
		return Task{}, pgError(err, "a task with that name already exists", "program not found")
	}
	return toTask(row), nil
}

func cleanTask(in TaskInput) (TaskInput, error) {
	invalid := func(msg string) (TaskInput, error) { return TaskInput{}, newPublicError(ErrorTypeInvalid, msg) }
	in.Name = strings.TrimSpace(in.Name)
	in.Objective = strings.TrimSpace(in.Objective)
	if n := utf8.RuneCountInString(in.Name); n < 1 || n > maxTaskNameLen {
		return invalid(fmt.Sprintf("name must be between 1 and %d characters", maxTaskNameLen))
	}
	if n := utf8.RuneCountInString(in.Objective); n < 1 || n > maxObjectiveLen {
		return invalid(fmt.Sprintf("objective must be between 1 and %d characters", maxObjectiveLen))
	}
	seen := map[string]bool{}
	var assets []string
	for _, t := range in.InitialAssets {
		t = strings.TrimSpace(t)
		if key := strings.ToLower(t); t != "" && !seen[key] {
			seen[key] = true
			assets = append(assets, t)
		}
	}
	if len(assets) < 1 || len(assets) > maxAssets {
		return invalid(fmt.Sprintf("choose between 1 and %d initial assets", maxAssets))
	}
	in.InitialAssets = assets
	return in, nil
}
