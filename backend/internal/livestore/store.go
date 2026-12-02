package livestore

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	ChannelPrefix  = "poll:"
	presenceWindow = 45 * time.Second
	closeLockTTL   = 30 * time.Second
	viewersTTL     = 24 * time.Hour
)

type Tally struct {
	Counts      map[string]int64 `json:"counts"`
	Predictions map[string]int64 `json:"-"`
	Total       int64            `json:"total"`
}

type Store struct {
	rdb *redis.Client
}

func New(rdb *redis.Client) *Store {
	return &Store{rdb: rdb}
}

func Channel(pollID string) string { return ChannelPrefix + pollID }

func PollIDFromChannel(ch string) (string, bool) {
	id, ok := strings.CutPrefix(ch, ChannelPrefix)
	if !ok || id == "" {
		return "", false
	}
	return id, true
}

func key(pollID, part string) string { return ChannelPrefix + pollID + ":" + part }

func countsKey(id string) string      { return key(id, "counts") }
func predictionsKey(id string) string { return key(id, "predictions") }
func votersKey(id string) string      { return key(id, "voters") }
func viewersKey(id string) string     { return key(id, "viewers") }
func closingKey(id string) string     { return key(id, "closing") }

func allKeys(id string) []string {
	return []string{countsKey(id), predictionsKey(id), votersKey(id), viewersKey(id), closingKey(id)}
}

func zeroFields(optionIDs []string, values map[string]int64) []any {
	fields := make([]any, 0, len(optionIDs)*2)
	for _, id := range optionIDs {
		fields = append(fields, id, values[id])
	}
	return fields
}

func (s *Store) Init(ctx context.Context, pollID string, optionIDs []string, withPredictions bool) error {
	_, err := s.rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
		p.HSet(ctx, countsKey(pollID), zeroFields(optionIDs, nil)...)
		if withPredictions {
			p.HSet(ctx, predictionsKey(pollID), zeroFields(optionIDs, nil)...)
		}
		return nil
	})
	return err
}

func (s *Store) RecordVote(ctx context.Context, pollID, voterID, optionID, predictedOptionID string) (bool, Tally, error) {
	keys := []string{votersKey(pollID), countsKey(pollID), predictionsKey(pollID)}
	res, err := voteScript.Run(ctx, s.rdb, keys, voterID, optionID, predictedOptionID).Slice()
	if err != nil {
		return false, Tally{}, err
	}
	if len(res) == 0 || res[0].(int64) == 0 {
		return false, Tally{}, nil
	}
	if len(res) != 3 {
		return false, Tally{}, fmt.Errorf("vote script: unexpected reply %v", res)
	}
	flat, _ := res[2].([]any)
	counts, err := pairsToMap(flat)
	if err != nil {
		return false, Tally{}, err
	}
	return true, Tally{Counts: counts, Total: res[1].(int64)}, nil
}

func pairsToMap(flat []any) (map[string]int64, error) {
	m := make(map[string]int64, len(flat)/2)
	for i := 0; i+1 < len(flat); i += 2 {
		k, _ := flat[i].(string)
		v, _ := flat[i+1].(string)
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			return nil, fmt.Errorf("bad count %q: %w", v, err)
		}
		m[k] = n
	}
	return m, nil
}

func (s *Store) UndoVote(ctx context.Context, pollID, voterID, optionID, predictedOptionID string) error {
	keys := []string{votersKey(pollID), countsKey(pollID), predictionsKey(pollID)}
	return undoScript.Run(ctx, s.rdb, keys, voterID, optionID, predictedOptionID).Err()
}

func (s *Store) GetTally(ctx context.Context, pollID string) (Tally, bool, error) {
	var counts, preds *redis.MapStringStringCmd
	var total *redis.IntCmd
	_, err := s.rdb.Pipelined(ctx, func(p redis.Pipeliner) error {
		counts = p.HGetAll(ctx, countsKey(pollID))
		preds = p.HGetAll(ctx, predictionsKey(pollID))
		total = p.SCard(ctx, votersKey(pollID))
		return nil
	})
	if err != nil {
		return Tally{}, false, err
	}
	if len(counts.Val()) == 0 {
		return Tally{}, false, nil
	}
	c, err := toInt64Map(counts.Val())
	if err != nil {
		return Tally{}, false, err
	}
	pr, err := toInt64Map(preds.Val())
	if err != nil {
		return Tally{}, false, err
	}
	return Tally{Counts: c, Predictions: pr, Total: total.Val()}, true, nil
}

func toInt64Map(in map[string]string) (map[string]int64, error) {
	out := make(map[string]int64, len(in))
	for k, v := range in {
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			return nil, fmt.Errorf("bad count %q: %w", v, err)
		}
		out[k] = n
	}
	return out, nil
}

func (s *Store) Rebuild(ctx context.Context, pollID string, optionIDs []string, counts, predictions map[string]int64, voterIDs []string) error {
	_, err := s.rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
		p.Del(ctx, countsKey(pollID), predictionsKey(pollID), votersKey(pollID))
		p.HSet(ctx, countsKey(pollID), zeroFields(optionIDs, counts)...)
		if len(predictions) > 0 {
			p.HSet(ctx, predictionsKey(pollID), zeroFields(optionIDs, predictions)...)
		}
		if len(voterIDs) > 0 {
			members := make([]any, len(voterIDs))
			for i, v := range voterIDs {
				members[i] = v
			}
			p.SAdd(ctx, votersKey(pollID), members...)
		}
		return nil
	})
	return err
}

func (s *Store) Publish(ctx context.Context, pollID string, msg any) error {
	b, err := json.Marshal(msg)
	if err != nil {
		return err
	}
	return s.rdb.Publish(ctx, Channel(pollID), b).Err()
}

func (s *Store) ExpireAll(ctx context.Context, pollID string, ttl time.Duration) error {
	_, err := s.rdb.Pipelined(ctx, func(p redis.Pipeliner) error {
		for _, k := range allKeys(pollID) {
			p.Expire(ctx, k, ttl)
		}
		return nil
	})
	return err
}

func (s *Store) DeleteAll(ctx context.Context, pollID string) error {
	return s.rdb.Del(ctx, allKeys(pollID)...).Err()
}

func (s *Store) AcquireCloseLock(ctx context.Context, pollID string) (bool, error) {
	return s.rdb.SetNX(ctx, closingKey(pollID), 1, closeLockTTL).Result()
}

func (s *Store) Heartbeat(ctx context.Context, pollID, connID string) (int64, error) {
	now := time.Now()
	k := viewersKey(pollID)
	var card *redis.IntCmd
	_, err := s.rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
		p.ZAdd(ctx, k, redis.Z{Score: float64(now.Unix()), Member: connID})
		p.ZRemRangeByScore(ctx, k, "-inf", "("+strconv.FormatInt(now.Add(-presenceWindow).Unix(), 10))
		card = p.ZCard(ctx, k)
		p.Expire(ctx, k, viewersTTL)
		return nil
	})
	if err != nil {
		return 0, err
	}
	return card.Val(), nil
}

func (s *Store) Leave(ctx context.Context, pollID, connID string) (int64, error) {
	k := viewersKey(pollID)
	var card *redis.IntCmd
	_, err := s.rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
		p.ZRem(ctx, k, connID)
		card = p.ZCard(ctx, k)
		return nil
	})
	if err != nil {
		return 0, err
	}
	return card.Val(), nil
}
