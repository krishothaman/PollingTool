package livestore

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/krishothaman/PollingTool/backend/internal/testutil"
)

func newStore(t *testing.T) (*Store, *redis.Client, string) {
	rdb := testutil.Redis(t)
	id := "test" + testutil.RandomHex(6)
	s := New(rdb)
	t.Cleanup(func() { _ = s.DeleteAll(context.Background(), id) })
	return s, rdb, id
}

func TestChannelNames(t *testing.T) {
	if Channel("abc") != "poll:abc" {
		t.Fatal(Channel("abc"))
	}
	if id, ok := PollIDFromChannel("poll:abc"); id != "abc" || !ok {
		t.Fatal(id, ok)
	}
	if id, ok := PollIDFromChannel("other"); id != "" || ok {
		t.Fatal(id, ok)
	}
}

func TestInitAndTally(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	if _, ok, err := s.GetTally(ctx, id); err != nil || ok {
		t.Fatalf("missing poll: ok=%v err=%v", ok, err)
	}
	if err := s.Init(ctx, id, []string{"a", "b", "c"}, true); err != nil {
		t.Fatal(err)
	}
	tally, ok, err := s.GetTally(ctx, id)
	if err != nil || !ok {
		t.Fatalf("ok=%v err=%v", ok, err)
	}
	if tally.Total != 0 || len(tally.Counts) != 3 || tally.Counts["a"] != 0 || tally.Counts["c"] != 0 {
		t.Fatalf("tally = %+v", tally)
	}
}

func TestRecordVoteDedupe(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	_ = s.Init(ctx, id, []string{"a", "b"}, false)
	added, tally, err := s.RecordVote(ctx, id, "v1", "a", "")
	if err != nil || !added || tally.Total != 1 || tally.Counts["a"] != 1 {
		t.Fatalf("first: added=%v tally=%+v err=%v", added, tally, err)
	}
	added, _, err = s.RecordVote(ctx, id, "v1", "b", "")
	if err != nil || added {
		t.Fatalf("second: added=%v err=%v", added, err)
	}
	tally, _, _ = s.GetTally(ctx, id)
	if tally.Total != 1 || tally.Counts["a"] != 1 || tally.Counts["b"] != 0 {
		t.Fatalf("after dup: %+v", tally)
	}
}

func TestPredictionHiddenFromJSON(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	_ = s.Init(ctx, id, []string{"a", "b"}, true)
	_, tally, err := s.RecordVote(ctx, id, "v1", "b", "a")
	if err != nil {
		t.Fatal(err)
	}
	full, _, _ := s.GetTally(ctx, id)
	if full.Predictions["a"] != 1 {
		t.Fatalf("predictions = %v", full.Predictions)
	}
	b, _ := json.Marshal(tally)
	if strings.Contains(string(b), "predictions") {
		t.Fatalf("predictions leaked: %s", b)
	}
}

func TestUndoVote(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	_ = s.Init(ctx, id, []string{"a", "b"}, true)
	_, _, _ = s.RecordVote(ctx, id, "v1", "a", "b")
	if err := s.UndoVote(ctx, id, "v1", "a", "b"); err != nil {
		t.Fatal(err)
	}
	tally, _, _ := s.GetTally(ctx, id)
	if tally.Total != 0 || tally.Counts["a"] != 0 || tally.Predictions["b"] != 0 {
		t.Fatalf("not restored: %+v", tally)
	}
	if err := s.UndoVote(ctx, id, "v1", "a", "b"); err != nil {
		t.Fatal(err)
	}
	tally, _, _ = s.GetTally(ctx, id)
	if tally.Counts["a"] != 0 {
		t.Fatalf("double undo went negative: %+v", tally)
	}
	if added, _, _ := s.RecordVote(ctx, id, "v1", "a", ""); !added {
		t.Fatal("voter could not vote again")
	}
}

func TestConcurrentVotes(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	_ = s.Init(ctx, id, []string{"a", "b", "c"}, false)
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			opt := []string{"a", "b", "c"}[i%3]
			if _, _, err := s.RecordVote(ctx, id, fmt.Sprintf("v%d", i), opt, ""); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	tally, _, _ := s.GetTally(ctx, id)
	sum := tally.Counts["a"] + tally.Counts["b"] + tally.Counts["c"]
	if tally.Total != 100 || sum != 100 {
		t.Fatalf("total=%d sum=%d", tally.Total, sum)
	}
}

func TestRebuild(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	err := s.Rebuild(ctx, id, []string{"a", "b", "c"}, map[string]int64{"a": 2, "b": 1}, map[string]int64{"b": 2}, []string{"v1", "v2", "v3"})
	if err != nil {
		t.Fatal(err)
	}
	tally, ok, _ := s.GetTally(ctx, id)
	if !ok || tally.Total != 3 || tally.Counts["a"] != 2 || tally.Counts["b"] != 1 || tally.Counts["c"] != 0 || tally.Predictions["b"] != 2 {
		t.Fatalf("tally = %+v", tally)
	}
	if added, _, _ := s.RecordVote(ctx, id, "v2", "a", ""); added {
		t.Fatal("rebuilt voter could vote again")
	}
}

func TestCloseLock(t *testing.T) {
	ctx := context.Background()
	s, _, id := newStore(t)
	first, err := s.AcquireCloseLock(ctx, id)
	if err != nil || !first {
		t.Fatalf("first: %v %v", first, err)
	}
	second, err := s.AcquireCloseLock(ctx, id)
	if err != nil || second {
		t.Fatalf("second: %v %v", second, err)
	}
}

func TestPresence(t *testing.T) {
	ctx := context.Background()
	s, rdb, id := newStore(t)
	if n, err := s.Heartbeat(ctx, id, "c1"); err != nil || n != 1 {
		t.Fatalf("c1: %d %v", n, err)
	}
	if n, _ := s.Heartbeat(ctx, id, "c2"); n != 2 {
		t.Fatalf("c2: %d", n)
	}
	if n, _ := s.Leave(ctx, id, "c1"); n != 1 {
		t.Fatalf("leave: %d", n)
	}
	stale := float64(time.Now().Add(-60 * time.Second).Unix())
	rdb.ZAdd(ctx, "poll:"+id+":viewers", redis.Z{Score: stale, Member: "ghost"})
	if n, _ := s.Heartbeat(ctx, id, "c2"); n != 1 {
		t.Fatalf("stale entry counted: %d", n)
	}
}
