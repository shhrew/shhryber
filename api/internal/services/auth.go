package services

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/shhrew/shhryber/api/internal/auth"
	"github.com/shhrew/shhryber/api/internal/database/db"
)

const sessionTTL = 7 * 24 * time.Hour

type User struct {
	ID        int64     `json:"id"`
	Username  string    `json:"username"`
	CreatedAt time.Time `json:"created_at"`
}

type Session struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expires_at"`
}

func toUser(id int64, username string, createdAt pgtype.Timestamptz) User {
	return User{ID: id, Username: username, CreatedAt: createdAt.Time.UTC()}
}

var errSetupDone = errors.New("setup already completed")

type AuthService struct {
	repo  Repository
	setup *auth.SetupToken
}

func NewAuthService(repo Repository) *AuthService {
	return &AuthService{repo: repo, setup: &auth.SetupToken{}}
}

func (s *AuthService) InitSetup(ctx context.Context) error {
	required, err := s.SetupRequired(ctx)
	if err != nil || !required {
		return err
	}
	return s.setup.Ensure()
}

func (s *AuthService) SetupRequired(ctx context.Context) (bool, error) {
	count, err := s.repo.CountActiveUsers(ctx)
	return count == 0, err
}

func (s *AuthService) Setup(ctx context.Context, token, username, password string) (User, error) {
	var created db.CreateUserRow
	ok, err := s.setup.Use(token, func() error {
		count, err := s.repo.CountActiveUsers(ctx)
		if err != nil {
			return err
		}
		if count > 0 {
			return errSetupDone
		}
		hash, err := auth.HashPassword(password)
		if err != nil {
			return err
		}
		created, err = s.repo.CreateUser(ctx, db.CreateUserParams{Username: username, Password: hash})
		return err
	})
	switch {
	case !ok || errors.Is(err, errSetupDone):
		return User{}, newPublicError(ErrorTypeForbidden, "invalid or expired setup token")
	case err != nil:
		return User{}, err
	}
	slog.Info("first user created via setup token", "username", created.Username)
	return toUser(created.ID, created.Username, created.CreatedAt), nil
}

func (s *AuthService) Login(ctx context.Context, username, password string) (Session, error) {
	u, err := s.repo.GetActiveUserByUsername(ctx, username)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return Session{}, err
	}
	// Runs even for an unknown user, so the response time does not reveal which usernames exist.
	if !auth.CheckPassword(u.Password, password) {
		return Session{}, newPublicError(ErrorTypeUnauthorized, "invalid username or password")
	}

	token, err := auth.NewToken()
	if err != nil {
		return Session{}, err
	}
	expires := time.Now().Add(sessionTTL)
	if err := s.repo.CreateSession(ctx, db.CreateSessionParams{
		TokenHash: auth.HashToken(token),
		UserID:    u.ID,
		ExpiresAt: pgtype.Timestamptz{Time: expires, Valid: true},
	}); err != nil {
		return Session{}, err
	}
	if err := s.repo.DeleteExpiredSessions(ctx); err != nil {
		slog.Warn("delete expired sessions", "err", err)
	}
	return Session{Token: token, ExpiresAt: expires.UTC()}, nil
}

func (s *AuthService) Logout(ctx context.Context, token string) error {
	return s.repo.DeleteSession(ctx, auth.HashToken(token))
}

func (s *AuthService) Authenticate(ctx context.Context, token string) (User, error) {
	u, err := s.repo.GetSessionUser(ctx, auth.HashToken(token))
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, newPublicError(ErrorTypeUnauthorized, "invalid or expired session")
	}
	if err != nil {
		return User{}, err
	}
	return toUser(u.ID, u.Username, u.CreatedAt), nil
}
