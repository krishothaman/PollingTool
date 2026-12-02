package realtime

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func startHub(t *testing.T) (*Hub, *httptest.Server) {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	hub := NewHub()
	go hub.Run(ctx)
	up := websocket.Upgrader{CheckOrigin: func(*http.Request) bool { return true }}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := up.Upgrade(w, r, nil)
		if err != nil {
			return
		}
		c := NewClient(hub, conn, r.URL.Query().Get("room"), func(*Client, []byte) {}, func(*Client) {})
		hub.Join(c)
		c.Start()
	}))
	t.Cleanup(func() { srv.Close(); cancel() })
	return hub, srv
}

func dial(t *testing.T, srv *httptest.Server, room string) *websocket.Conn {
	t.Helper()
	url := "ws" + strings.TrimPrefix(srv.URL, "http") + "/?room=" + room
	conn, _, err := websocket.DefaultDialer.Dial(url, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	return conn
}

func waitRoom(t *testing.T, hub *Hub, room string, n int) {
	t.Helper()
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.RoomSize(room) == n {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("room %s never reached %d clients", room, n)
}

func read(conn *websocket.Conn, within time.Duration) (string, error) {
	_ = conn.SetReadDeadline(time.Now().Add(within))
	_, msg, err := conn.ReadMessage()
	return string(msg), err
}

func TestBroadcastReachesRoomOnly(t *testing.T) {
	hub, srv := startHub(t)
	a1, a2, b := dial(t, srv, "A"), dial(t, srv, "A"), dial(t, srv, "B")
	waitRoom(t, hub, "A", 2)
	waitRoom(t, hub, "B", 1)

	hub.Broadcast("A", []byte(`{"type":"votes"}`))
	for _, c := range []*websocket.Conn{a1, a2} {
		if msg, err := read(c, time.Second); err != nil || msg != `{"type":"votes"}` {
			t.Fatalf("A client got %q %v", msg, err)
		}
	}
	if msg, err := read(b, 200*time.Millisecond); err == nil {
		t.Fatalf("B client got %q", msg)
	}
}

func TestDisconnectUnregisters(t *testing.T) {
	hub, srv := startHub(t)
	gone, stay := dial(t, srv, "A"), dial(t, srv, "A")
	waitRoom(t, hub, "A", 2)
	_ = gone.Close()
	waitRoom(t, hub, "A", 1)
	hub.Broadcast("A", []byte("hi"))
	if msg, err := read(stay, time.Second); err != nil || msg != "hi" {
		t.Fatalf("got %q %v", msg, err)
	}
}

func TestSlowClientDropped(t *testing.T) {
	hub, srv := startHub(t)
	stuck := &Client{PollID: "A", send: make(chan []byte, sendBuffer), done: make(chan struct{})}
	hub.Join(stuck)
	fast := dial(t, srv, "A")
	waitRoom(t, hub, "A", 2)
	for range 50 {
		hub.Broadcast("A", []byte("x"))
	}
	for i := range 50 {
		if _, err := read(fast, 2*time.Second); err != nil {
			t.Fatalf("fast client missed message %d: %v", i, err)
		}
	}
	for range sendBuffer {
		hub.Broadcast("A", []byte("x"))
	}
	waitRoom(t, hub, "A", 1)
}

func TestFullBufferDropsClient(t *testing.T) {
	hub := NewHub()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go hub.Run(ctx)
	c := &Client{PollID: "A", send: make(chan []byte, sendBuffer), done: make(chan struct{})}
	hub.Join(c)
	for range sendBuffer + 1 {
		hub.Broadcast("A", []byte("x"))
	}
	waitRoom(t, hub, "A", 0)
}
