package realtime

import "context"

type roomMessage struct {
	pollID string
	msg    []byte
}

type sizeQuery struct {
	pollID string
	reply  chan int
}

type joinRequest struct {
	client *Client
	done   chan struct{}
}

type Hub struct {
	rooms     map[string]map[*Client]bool
	join      chan joinRequest
	leave     chan *Client
	broadcast chan roomMessage
	size      chan sizeQuery
}

func NewHub() *Hub {
	return &Hub{
		rooms:     map[string]map[*Client]bool{},
		join:      make(chan joinRequest),
		leave:     make(chan *Client, 64),
		broadcast: make(chan roomMessage, 256),
		size:      make(chan sizeQuery),
	}
}

func (h *Hub) Run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			for _, room := range h.rooms {
				for c := range room {
					c.Close()
				}
			}
			return
		case req := <-h.join:
			room := h.rooms[req.client.PollID]
			if room == nil {
				room = map[*Client]bool{}
				h.rooms[req.client.PollID] = room
			}
			room[req.client] = true
			close(req.done)
		case c := <-h.leave:
			h.remove(c)
		case m := <-h.broadcast:
			for c := range h.rooms[m.pollID] {
				if !c.Send(m.msg) {
					h.remove(c)
					c.Close()
				}
			}
		case q := <-h.size:
			q.reply <- len(h.rooms[q.pollID])
		}
	}
}

func (h *Hub) remove(c *Client) {
	room := h.rooms[c.PollID]
	if room == nil {
		return
	}
	delete(room, c)
	if len(room) == 0 {
		delete(h.rooms, c.PollID)
	}
}

func (h *Hub) Join(c *Client) {
	done := make(chan struct{})
	h.join <- joinRequest{client: c, done: done}
	<-done
}

func (h *Hub) LeaveRoom(c *Client) {
	h.leave <- c
}

func (h *Hub) Broadcast(pollID string, msg []byte) {
	h.broadcast <- roomMessage{pollID: pollID, msg: msg}
}

func (h *Hub) RoomSize(pollID string) int {
	reply := make(chan int)
	h.size <- sizeQuery{pollID: pollID, reply: reply}
	return <-reply
}
