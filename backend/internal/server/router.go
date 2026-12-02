package server

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/auth"
	"github.com/krishothaman/PollingTool/backend/internal/config"
	"github.com/krishothaman/PollingTool/backend/internal/database"
	"github.com/krishothaman/PollingTool/backend/internal/handlers"
	"github.com/krishothaman/PollingTool/backend/internal/middleware"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/service"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

const (
	sessionTTL   = 7 * 24 * time.Hour
	maxBodyBytes = 1 << 20
)

type Deps struct {
	Config config.Config
	Mongo  *database.Mongo
	Redis  *redis.Client
}

func New(ctx context.Context, d Deps) (*gin.Engine, error) {
	if d.Config.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}
	validation.Setup()

	users := repository.NewUserRepository(d.Mongo.DB)
	if err := users.EnsureIndexes(ctx); err != nil {
		return nil, err
	}

	tokens := auth.NewTokenManager(d.Config.JWTSecret, sessionTTL)
	authService, err := service.NewAuthService(users, tokens)
	if err != nil {
		return nil, err
	}

	health := &handlers.HealthHandler{Mongo: d.Mongo, Redis: d.Redis}
	authHandler := &handlers.AuthHandler{
		Service:      authService,
		Users:        users,
		Tokens:       tokens,
		SecureCookie: d.Config.IsProduction(),
	}
	requireAuth := middleware.RequireAuth(tokens)

	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery(), middleware.BodyLimit(maxBodyBytes))

	api := r.Group("/api")
	api.GET("/health", health.Check)

	authRoutes := api.Group("/auth")
	authRoutes.POST("/signup", middleware.RateLimit(d.Redis, "signup", 5, time.Minute), authHandler.Signup)
	authRoutes.POST("/login", middleware.RateLimit(d.Redis, "login", 10, time.Minute), authHandler.Login)
	authRoutes.POST("/logout", authHandler.Logout)
	authRoutes.GET("/me", requireAuth, authHandler.Me)

	return r, nil
}
