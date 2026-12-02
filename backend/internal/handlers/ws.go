package handlers

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/realtime"
	"github.com/krishothaman/PollingTool/backend/internal/service"
)

const redisTimeout = 3 * time.Second

type WSHandler struct {
	hub      *realtime.Hub
	polls    *service.PollService
	live     *livestore.Store
	upgrader websocket.Upgrader

	mu           sync.Mutex
	lastPresence map[string]int64
}

type snapshotMessage struct {
	Type string `json:"type"`
	*service.PollView
	Viewers int64 `json:"viewers"`
}

type presenceMessage struct {
	Type    string `json:"type"`
	Viewers int64  `json:"viewers"`
}

func NewWSHandler(hub *realtime.Hub, polls *service.PollService, live *livestore.Store, allowedOrigin string) *WSHandler {
	return &WSHandler{
		hub:   hub,
		polls: polls,
		live:  live,
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool { return r.Header.Get("Origin") == allowedOrigin },
		},
		lastPresence: map[string]int64{},
	}
}

func (h *WSHandler) Serve(c *gin.Context) {
	id, ok := pollID(c)
	if !ok {
		return
	}
	view, err := h.polls.View(c.Request.Context(), id, "")
	if err != nil {
		respondPollError(c, err)
		return
	}
	conn, err := h.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	pid := id.Hex()
	client := realtime.NewClient(h.hub, conn, pid, h.onMessage, h.onClose)
	viewers := h.heartbeat(pid, client.ConnID)
	snapshot, err := json.Marshal(snapshotMessage{Type: "snapshot", PollView: view, Viewers: viewers})
	if err != nil {
		_ = conn.Close()
		return
	}
	h.hub.Join(client)
	client.Send(snapshot)
	client.Start()
	h.publishPresence(pid, viewers)
}

func (h *WSHandler) onMessage(c *realtime.Client, raw []byte) {
	var msg struct {
		Type string `json:"type"`
	}
	if json.Unmarshal(raw, &msg) != nil || msg.Type != "ping" {
		return
	}
	h.publishPresence(c.PollID, h.heartbeat(c.PollID, c.ConnID))
}

func (h *WSHandler) onClose(c *realtime.Client) {
	ctx, cancel := context.WithTimeout(context.Background(), redisTimeout)
	defer cancel()
	n, err := h.live.Leave(ctx, c.PollID, c.ConnID)
	if err != nil {
		slog.Warn("presence leave failed", "poll", c.PollID, "err", err)
		return
	}
	h.publishPresence(c.PollID, n)
}

func (h *WSHandler) heartbeat(pollID, connID string) int64 {
	ctx, cancel := context.WithTimeout(context.Background(), redisTimeout)
	defer cancel()
	n, err := h.live.Heartbeat(ctx, pollID, connID)
	if err != nil {
		slog.Warn("presence heartbeat failed", "poll", pollID, "err", err)
		return -1
	}
	return n
}

func (h *WSHandler) publishPresence(pollID string, viewers int64) {
	if viewers < 0 {
		return
	}
	h.mu.Lock()
	changed := h.lastPresence[pollID] != viewers
	if viewers == 0 {
		delete(h.lastPresence, pollID)
	} else {
		h.lastPresence[pollID] = viewers
	}
	h.mu.Unlock()
	if !changed {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), redisTimeout)
	defer cancel()
	if err := h.live.Publish(ctx, pollID, presenceMessage{Type: "presence", Viewers: viewers}); err != nil {
		slog.Warn("presence publish failed", "poll", pollID, "err", err)
	}
}
