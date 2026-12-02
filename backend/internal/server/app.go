package server

import (
	"context"
	"log/slog"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/realtime"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/scheduler"
)

type App struct {
	Router *gin.Engine
	Hub    *realtime.Hub
	redis  *redis.Client
	polls  *repository.PollRepository
	closer *scheduler.Closer
}

func (a *App) RunBackground(ctx context.Context) {
	go a.Hub.Run(ctx)
	go func() {
		if err := realtime.RunSubscriber(ctx, a.redis, a.Hub); err != nil {
			slog.Error("redis subscriber stopped", "err", err)
		}
	}()

	open, err := a.polls.ListOpenWithDeadline(ctx)
	if err != nil {
		slog.Error("loading poll deadlines failed", "err", err)
		return
	}
	for _, p := range open {
		a.closer.Schedule(p.ID.Hex(), *p.ClosesAt)
	}
	slog.Info("armed poll deadlines", "count", len(open))
}
