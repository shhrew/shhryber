package services

import (
	"context"
	"time"

	"github.com/shhrew/shhryber/api/internal/database/db"
)

type Platform struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

type Program struct {
	ID         int64     `json:"id"`
	PlatformID int64     `json:"platform_id"`
	Name       string    `json:"name"`
	CreatedAt  time.Time `json:"created_at"`
}

func toPlatform(p db.Platform) Platform {
	return Platform{ID: p.ID, Name: p.Name, CreatedAt: p.CreatedAt.Time.UTC()}
}

func toProgram(p db.Program) Program {
	return Program{ID: p.ID, PlatformID: p.PlatformID, Name: p.Name, CreatedAt: p.CreatedAt.Time.UTC()}
}

type PlatformService struct {
	repo Repository
}

func NewPlatformService(repo Repository) *PlatformService {
	return &PlatformService{repo: repo}
}

func (s *PlatformService) ListPlatforms(ctx context.Context) ([]Platform, error) {
	rows, err := s.repo.ListPlatforms(ctx)
	if err != nil {
		return nil, err
	}
	return mapSlice(rows, toPlatform), nil
}

func (s *PlatformService) CreatePlatform(ctx context.Context, name string) (Platform, error) {
	row, err := s.repo.CreatePlatform(ctx, name)
	if err != nil {
		return Platform{}, pgError(err, "a platform with that name already exists", "")
	}
	return toPlatform(row), nil
}

func (s *PlatformService) ListPrograms(ctx context.Context, platformID int64) ([]Program, error) {
	rows, err := s.repo.ListProgramsByPlatform(ctx, platformID)
	if err != nil {
		return nil, err
	}
	return mapSlice(rows, toProgram), nil
}

func (s *PlatformService) CreateProgram(ctx context.Context, platformID int64, name string) (Program, error) {
	row, err := s.repo.CreateProgram(ctx, db.CreateProgramParams{PlatformID: platformID, Name: name})
	if err != nil {
		return Program{}, pgError(err, "a program with that name already exists", "platform not found")
	}
	return toProgram(row), nil
}
