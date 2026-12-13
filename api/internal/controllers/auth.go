package controllers

import (
	"net/http"
	"strings"

	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/auth"
	"github.com/shhrew/shhryber/api/internal/services"
)

const userKey = "user"

type credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type setupRequest struct {
	Token string `json:"token"`
	credentials
}

type AuthController struct {
	svc *services.AuthService
}

func NewAuthController(svc *services.AuthService) *AuthController {
	return &AuthController{svc: svc}
}

func (a *AuthController) Register(r Router) {
	r.Public.GET("/auth/setup", a.handleSetupStatus)
	r.Public.POST("/auth/setup", a.handleSetup)
	r.Public.POST("/auth/login", a.handleLogin)
	r.POST("/auth/logout", a.handleLogout)
	r.GET("/auth/me", a.handleMe)
}

func (a *AuthController) handleSetupStatus(c *echo.Context) error {
	required, err := a.svc.SetupRequired(c.Request().Context())
	if err != nil {
		return writeError(c, err, "check setup status")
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
	u, err := a.svc.Setup(c.Request().Context(), req.Token, req.Username, req.Password)
	if err != nil {
		return writeError(c, err, "create user")
	}
	return c.JSON(http.StatusCreated, u)
}

func (a *AuthController) handleLogin(c *echo.Context) error {
	var req credentials
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	session, err := a.svc.Login(c.Request().Context(), req.Username, req.Password)
	if err != nil {
		return writeError(c, err, "log in")
	}
	return c.JSON(http.StatusOK, session)
}

func (a *AuthController) handleLogout(c *echo.Context) error {
	token, _ := bearerToken(c)
	if err := a.svc.Logout(c.Request().Context(), token); err != nil {
		return writeError(c, err, "log out")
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
		u, err := a.svc.Authenticate(c.Request().Context(), token)
		if err != nil {
			return writeError(c, err, "authenticate")
		}
		c.Set(userKey, u)
		return next(c)
	}
}

func bearerToken(c *echo.Context) (string, bool) {
	token, ok := strings.CutPrefix(c.Request().Header.Get("Authorization"), "Bearer ")
	return token, ok && token != ""
}
