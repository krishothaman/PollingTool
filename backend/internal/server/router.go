package server

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/auth"
	"github.com/krishothaman/PollingTool/backend/internal/config"
	"github.com/krishothaman/PollingTool/backend/internal/database"
	"github.com/krishothaman/PollingTool/backend/internal/handlers"
	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/middleware"
	"github.com/krishothaman/PollingTool/backend/internal/realtime"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/scheduler"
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

func New(ctx context.Context, d Deps) (*App, error) {
	if d.Config.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}
	validation.Setup()

	users := repository.NewUserRepository(d.Mongo.DB)
	polls := repository.NewPollRepository(d.Mongo.DB)
	votes := repository.NewVoteRepository(d.Mongo.DB)
	for _, ensure := range []func(context.Context) error{users.EnsureIndexes, polls.EnsureIndexes, votes.EnsureIndexes} {
		if err := ensure(ctx); err != nil {
			return nil, err
		}
	}

	tokens := auth.NewTokenManager(d.Config.JWTSecret, sessionTTL)
	authService, err := service.NewAuthService(users, tokens)
	if err != nil {
		return nil, err
	}

	live := livestore.New(d.Redis)
	pollService := service.NewPollService(polls, votes, live)
	voteService := service.NewVoteService(polls, votes, live, pollService)
	closer := scheduler.NewCloser(func(ctx context.Context, id string) error {
		oid, err := bson.ObjectIDFromHex(id)
		if err != nil {
			return err
		}
		return pollService.CloseByDeadline(ctx, oid)
	})
	pollService.SetScheduler(closer)
	pollHandler := &handlers.PollHandler{Polls: pollService, Votes: voteService}
	voter := middleware.Voter(d.Config.IsProduction())
	hub := realtime.NewHub()
	wsHandler := handlers.NewWSHandler(hub, pollService, live, d.Config.FrontendOrigin)

	health := &handlers.HealthHandler{Mongo: d.Mongo, Redis: d.Redis}
	authHandler := &handlers.AuthHandler{
		Service:      authService,
		Users:        users,
		Tokens:       tokens,
		SecureCookie: d.Config.IsProduction(),
	}
	requireAuth := middleware.RequireAuth(tokens)

	r := gin.New()
	middleware.TrustClientIP(r, d.Config.ClientIPHeader, d.Config.OriginSecret)
	r.Use(gin.Logger(), gin.Recovery(), middleware.BodyLimit(maxBodyBytes))

	api := r.Group("/api")
	api.GET("/health", health.Check)

	authRoutes := api.Group("/auth")
	authRoutes.POST("/signup", middleware.RateLimit(d.Redis, "signup", 5, time.Minute), authHandler.Signup)
	authRoutes.POST("/login",
		middleware.RateLimit(d.Redis, "login", 10, time.Minute),
		middleware.RateLimitBy(d.Redis, "login-account", 10, time.Minute, handlers.LoginAccountKey),
		authHandler.Login)
	authRoutes.POST("/logout", authHandler.Logout)
	authRoutes.GET("/me", requireAuth, authHandler.Me)

	pollRoutes := api.Group("/polls")
	pollRoutes.POST("", requireAuth,
		middleware.RateLimit(d.Redis, "create", 20, time.Minute),
		middleware.RateLimitBy(d.Redis, "create-user", 20, time.Minute, middleware.UserKey),
		pollHandler.Create)
	pollRoutes.GET("/mine", requireAuth, pollHandler.Mine)
	pollRoutes.GET("/:id", middleware.RateLimit(d.Redis, "view", 120, time.Minute), voter, pollHandler.Get)
	pollRoutes.POST("/:id/vote", voter,
		middleware.RateLimitBy(d.Redis, "vote-voter", 10, time.Minute, middleware.VoterIDFrom),
		middleware.RateLimit(d.Redis, "vote-ip", 600, time.Minute),
		pollHandler.Vote)
	pollRoutes.POST("/:id/close", requireAuth, pollHandler.Close)
	pollRoutes.DELETE("/:id", requireAuth, pollHandler.Delete)

	r.GET("/ws/polls/:id", middleware.RateLimit(d.Redis, "live", 120, time.Minute), wsHandler.Serve)

	return &App{Router: r, Hub: hub, redis: d.Redis, polls: polls, closer: closer}, nil
}
