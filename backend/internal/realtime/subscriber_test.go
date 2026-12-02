package realtime

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/testutil"
)

func TestSubscriberFanOut(t *testing.T) {
	rdb := testutil.Redis(t)
	hub, srv := startHub(t)
	room := "test" + testutil.RandomHex(6)
	conn := dial(t, srv, room)
	waitRoom(t, hub, room, 1)

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- RunSubscriber(ctx, rdb, hub) }()
	time.Sleep(300 * time.Millisecond)

	if err := livestore.New(rdb).Publish(ctx, room, map[string]any{"type": "votes", "total": 1}); err != nil {
		t.Fatal(err)
	}
	msg, err := read(conn, 2*time.Second)
	if err != nil || !strings.Contains(msg, `"total":1`) {
		t.Fatalf("got %q %v", msg, err)
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("want nil on cancel, got %v", err)
		}
	case <-time.After(time.Second):
		t.Fatal("RunSubscriber did not return after cancel")
	}
}
