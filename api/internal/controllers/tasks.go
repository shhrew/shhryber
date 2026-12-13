package controllers

import (
	"net/http"

	"github.com/labstack/echo/v5"

	"github.com/shhrew/shhryber/api/internal/services"
)

type TasksController struct {
	svc *services.TaskService
}

func NewTasksController(svc *services.TaskService) *TasksController {
	return &TasksController{svc: svc}
}

func (t *TasksController) Register(r Router) {
	r.GET("/programs/:id/tasks", t.handleList)
	r.POST("/programs/:id/tasks", t.handleCreate)
}

func (t *TasksController) handleList(c *echo.Context) error {
	programID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	out, err := t.svc.List(c.Request().Context(), programID)
	if err != nil {
		return writeError(c, err, "list tasks")
	}
	return c.JSON(http.StatusOK, out)
}

func (t *TasksController) handleCreate(c *echo.Context) error {
	programID, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid program id")
	}
	var req struct {
		Name          string   `json:"name"`
		Objective     string   `json:"objective"`
		InitialAssets []string `json:"initial_assets"`
	}
	if err := c.Bind(&req); err != nil {
		return jsonError(c, http.StatusBadRequest, "invalid request body")
	}
	out, err := t.svc.Create(c.Request().Context(), programID, services.TaskInput{
		Name: req.Name, Objective: req.Objective, InitialAssets: req.InitialAssets,
	})
	if err != nil {
		return writeError(c, err, "create task")
	}
	return c.JSON(http.StatusCreated, out)
}
