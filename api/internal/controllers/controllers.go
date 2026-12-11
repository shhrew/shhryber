package controllers

import "github.com/labstack/echo/v5"

// Routes on Router require a session by default; register on Public to opt out.
type Router struct {
	*echo.Group
	Public *echo.Group
}

type Controller interface {
	Register(r Router)
}

func jsonError(c *echo.Context, status int, msg string) error {
	return c.JSON(status, map[string]string{"error": msg})
}
