package handlers

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/database"
)

type HealthHandler struct {
	Mongo *database.Mongo
	Redis *redis.Client
}

func (h *HealthHandler) Check(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
	defer cancel()

	status := gin.H{"status": "ok", "mongo": "ok", "redis": "ok"}
	code := http.StatusOK

	if err := h.Mongo.Ping(ctx); err != nil {
		_ = c.Error(err)
		status["mongo"], status["status"], code = "down", "degraded", http.StatusServiceUnavailable
	}
	if err := h.Redis.Ping(ctx).Err(); err != nil {
		_ = c.Error(err)
		status["redis"], status["status"], code = "down", "degraded", http.StatusServiceUnavailable
	}

	c.JSON(code, status)
}
