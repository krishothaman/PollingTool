package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/realtime"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/service"
	"github.com/krishothaman/PollingTool/backend/internal/testutil"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

const testOrigin = "http://localhost:5173"

func TestWSSnapshotAndLiveVote(t *testing.T) {
	db, rdb := testutil.Mongo(t), testutil.Redis(t)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)

	polls, votes, live := repository.NewPollRepository(db), repository.NewVoteRepository(db), livestore.New(rdb)
	pollSvc := service.NewPollService(polls, votes, live)
	voteSvc := service.NewVoteService(polls, votes, live, pollSvc)
	hub := realtime.NewHub()
	go hub.Run(ctx)
	go func() { _ = realtime.RunSubscriber(ctx, rdb, hub) }()

	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/ws/polls/:id", NewWSHandler(hub, pollSvc, live, testOrigin).Serve)
	srv := httptest.NewServer(r)
	t.Cleanup(srv.Close)

	p, err := pollSvc.Create(ctx, bson.NewObjectID(), validation.CreatePollRequest{Question: "Best language?", Options: []string{"Go", "Rust"}, Mode: "live"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = live.DeleteAll(context.Background(), p.ID.Hex()) })
	url := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws/polls/" + p.ID.Hex()

	if _, resp, err := websocket.DefaultDialer.Dial(url, http.Header{"Origin": {"https://evil.example"}}); err == nil || resp.StatusCode != http.StatusForbidden {
		t.Fatalf("foreign origin must be refused, got err=%v", err)
	}
	if _, resp, err := websocket.DefaultDialer.Dial(strings.Replace(url, p.ID.Hex(), bson.NewObjectID().Hex(), 1), http.Header{"Origin": {testOrigin}}); err == nil || resp.StatusCode != http.StatusNotFound {
		t.Fatalf("unknown poll must 404, got err=%v", err)
	}

	conn, _, err := websocket.DefaultDialer.Dial(url, http.Header{"Origin": {testOrigin}})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })

	snap := readJSON(t, conn)
	if snap["type"] != "snapshot" || snap["viewers"] != float64(1) || snap["poll"] == nil {
		t.Fatalf("bad snapshot %v", snap)
	}
	if _, ok := snap["myVote"]; ok {
		t.Fatal("snapshot must not carry myVote")
	}

	time.Sleep(200 * time.Millisecond)
	if _, err := voteSvc.Cast(ctx, p.ID, "voter-1", validation.VoteRequest{OptionID: "a"}); err != nil {
		t.Fatal(err)
	}
	for {
		msg := readJSON(t, conn)
		if msg["type"] == "presence" {
			continue
		}
		if msg["type"] != "votes" || msg["total"] != float64(1) {
			t.Fatalf("expected votes message, got %v", msg)
		}
		break
	}
}

func readJSON(t *testing.T, conn *websocket.Conn) map[string]any {
	t.Helper()
	_ = conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	_, raw, err := conn.ReadMessage()
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	return m
}
