package controllers

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/auth"
	"github.com/shhrew/shhryber/api/internal/database/db"
)

const (
	sessionTTL = 7 * 24 * time.Hour
	userKey    = "user"
)

type user struct {
	ID        int64     `json:"id"`
	Username  string    `json:"username"`
	CreatedAt time.Time `json:"created_at"`
}

type credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type setupRequest struct {
	Token string `json:"token"`
	credentials
}

type AuthController struct {
	queries *db.Queries
	setup   *auth.SetupToken
}

func NewAuthController(queries *db.Queries) *AuthController {
	return &AuthController{queries: queries, setup: &auth.SetupToken{}}
}

func (a *AuthController) Register(r Router) {
	r.Public.GET("/auth/setup", a.handleSetupStatus)
	r.Public.POST("/auth/setup", a.handleSetup)
	r.Public.POST("/auth/login", a.handleLogin)
	r.POST("/auth/logout", a.handleLogout)
	r.GET("/auth/me", a.handleMe)
}

func (a *AuthController) InitSetup(ctx context.Context) error {
	required, err := a.setupRequired(ctx)
	if err != nil || !required {
		return err
	}
	return a.setup.Ensure()
}

func (a *AuthController) setupRequired(ctx context.Context) (bool, error) {
	count, err := a.queries.CountActiveUsers(ctx)
	return count == 0, err
}

func (a *AuthController) handleSetupStatus(c *echo.Context) error {
	required, err := a.setupRequired(c.Request().Context())
	if err != nil {
		slog.Error("setup status", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not check setup status")
	}
	return c.JSON(http.StatusOK, map[string]bool{"required": required})
}

func (a *AuthController) handleSetup(c *echo.Context) error {
	var req setupRequest
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	if err := auth.ValidateCredentials(req.Username, req.Password); err != nil {
		return jsonError(c, http.StatusBadRequest, err.Error())
	}

	ctx := c.Request().Context()
	var created db.CreateUserRow
	ok, err := a.setup.Use(req.Token, func() error {
		count, err := a.queries.CountActiveUsers(ctx)
		if err != nil {
			return err
		}
		if count > 0 {
			return errSetupDone
		}
		hash, err := auth.HashPassword(req.Password)
		if err != nil {
			return err
		}
		created, err = a.queries.CreateUser(ctx, db.CreateUserParams{Username: req.Username, Password: hash})
		return err
	})
	switch {
	case !ok || errors.Is(err, errSetupDone):
		return jsonError(c, http.StatusForbidden, "invalid or expired setup token")
	case err != nil:
		slog.Error("setup: create user", "err", err)
		return jsonError(c, http.StatusInternalServerError, "could not create user")
	}

	slog.Info("first user created via setup token", "username", created.Username)
	return c.JSON(http.StatusCreated, toUser(created.ID, created.Username, created.CreatedAt))
}

var errSetupDone = errors.New("setup already completed")

func (a *AuthController) handleLogin(c *echo.Context) error {
	var req credentials
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}

	ctx := c.Request().Context()
	u, err := a.queries.GetActiveUserByUsername(ctx, req.Username)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		slog.Error("login: get user", "err", err)
		return jsonError(c, http.StatusInternalServerError, "login failed")
	}
	if !auth.CheckPassword(u.Password, req.Password) {
		return jsonError(c, http.StatusUnauthorized, "invalid username or password")
	}

	token, err := auth.NewToken()
	if err != nil {
		return err
	}
	expires := time.Now().Add(sessionTTL)
	if err := a.queries.CreateSession(ctx, db.CreateSessionParams{
		TokenHash: auth.HashToken(token),
		UserID:    u.ID,
		ExpiresAt: pgtype.Timestamptz{Time: expires, Valid: true},
	}); err != nil {
		slog.Error("login: create session", "err", err)
		return jsonError(c, http.StatusInternalServerError, "login failed")
	}
	if err := a.queries.DeleteExpiredSessions(ctx); err != nil {
		slog.Warn("delete expired sessions", "err", err)
	}

	return c.JSON(http.StatusOK, map[string]any{
		"token":      token,
		"expires_at": expires.UTC(),
	})
}

func (a *AuthController) handleLogout(c *echo.Context) error {
	token, _ := bearerToken(c)
	if err := a.queries.DeleteSession(c.Request().Context(), auth.HashToken(token)); err != nil {
		slog.Error("logout: delete session", "err", err)
		return jsonError(c, http.StatusInternalServerError, "logout failed")
	}
	return c.NoContent(http.StatusNoContent)
}

func (a *AuthController) handleMe(c *echo.Context) error {
	return c.JSON(http.StatusOK, c.Get(userKey))
}

func (a *AuthController) RequireAuth(next echo.HandlerFunc) echo.HandlerFunc {
	return func(c *echo.Context) error {
		token, ok := bearerToken(c)
		if !ok {
			return jsonError(c, http.StatusUnauthorized, "missing bearer token")
		}
		u, err := a.queries.GetSessionUser(c.Request().Context(), auth.HashToken(token))
		if errors.Is(err, pgx.ErrNoRows) {
			return jsonError(c, http.StatusUnauthorized, "invalid or expired session")
		}
		if err != nil {
			slog.Error("auth: get session", "err", err)
			return jsonError(c, http.StatusInternalServerError, "authentication failed")
		}
		c.Set(userKey, toUser(u.ID, u.Username, u.CreatedAt))
		return next(c)
	}
}

func bearerToken(c *echo.Context) (string, bool) {
	token, ok := strings.CutPrefix(c.Request().Header.Get("Authorization"), "Bearer ")
	return token, ok && token != ""
}

func toUser(id int64, username string, createdAt pgtype.Timestamptz) user {
	return user{ID: id, Username: username, CreatedAt: createdAt.Time.UTC()}
}
