package scheduler

import (
	"context"
	"log/slog"
	"sync"
	"time"
)

const closeTimeout = 10 * time.Second

type Closer struct {
	mu      sync.Mutex
	timers  map[string]*time.Timer
	closeFn func(ctx context.Context, pollID string) error
}

func NewCloser(closeFn func(ctx context.Context, pollID string) error) *Closer {
	return &Closer{timers: map[string]*time.Timer{}, closeFn: closeFn}
}

func (c *Closer) Schedule(pollID string, at time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if old, ok := c.timers[pollID]; ok {
		old.Stop()
	}
	var t *time.Timer
	t = time.AfterFunc(time.Until(at), func() { c.fire(pollID, t) })
	c.timers[pollID] = t
}

func (c *Closer) fire(pollID string, t *time.Timer) {
	c.mu.Lock()
	if c.timers[pollID] != t {
		c.mu.Unlock()
		return
	}
	delete(c.timers, pollID)
	c.mu.Unlock()

	ctx, cancel := context.WithTimeout(context.Background(), closeTimeout)
	defer cancel()
	if err := c.closeFn(ctx, pollID); err != nil {
		slog.Error("auto-close failed", "poll", pollID, "err", err)
	}
}

func (c *Closer) Cancel(pollID string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if t, ok := c.timers[pollID]; ok {
		t.Stop()
		delete(c.timers, pollID)
	}
}

func (c *Closer) Pending() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.timers)
}
