package server

import (
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/config"
	"github.com/krishothaman/PollingTool/backend/internal/database"
	"github.com/krishothaman/PollingTool/backend/internal/handlers"
)

type Deps struct {
	Config config.Config
	Mongo  *database.Mongo
	Redis  *redis.Client
}

func NewRouter(d Deps) *gin.Engine {
	if d.Config.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(gin.Logger())
	r.Use(gin.Recovery())

	health := &handlers.HealthHandler{Mongo: d.Mongo, Redis: d.Redis}

	api := r.Group("/api")
	api.GET("/health", health.Check)

	return r
}
