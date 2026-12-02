package realtime

import (
	"context"
	"errors"

	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
)

func RunSubscriber(ctx context.Context, rdb *redis.Client, hub *Hub) error {
	pubsub := rdb.PSubscribe(ctx, livestore.ChannelPrefix+"*")
	defer pubsub.Close()
	ch := pubsub.Channel()
	for {
		select {
		case <-ctx.Done():
			return nil
		case msg, ok := <-ch:
			if !ok {
				return errors.New("redis subscription closed")
			}
			if id, ok := livestore.PollIDFromChannel(msg.Channel); ok {
				hub.Broadcast(id, []byte(msg.Payload))
			}
		}
	}
}
