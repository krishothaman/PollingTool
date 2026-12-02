package scheduler

import (
	"context"
	"sync"
	"testing"
	"time"
)

type recorder struct {
	mu    sync.Mutex
	calls []string
	times []time.Time
}

func (r *recorder) close(_ context.Context, id string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.calls = append(r.calls, id)
	r.times = append(r.times, time.Now())
	return nil
}

func (r *recorder) count() int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return len(r.calls)
}

func TestFiresOnce(t *testing.T) {
	rec := &recorder{}
	c := NewCloser(rec.close)
	c.Schedule("p1", time.Now().Add(50*time.Millisecond))
	time.Sleep(500 * time.Millisecond)
	if rec.count() != 1 || rec.calls[0] != "p1" {
		t.Fatalf("calls = %v", rec.calls)
	}
	if c.Pending() != 0 {
		t.Fatalf("pending = %d", c.Pending())
	}
}

func TestCancel(t *testing.T) {
	rec := &recorder{}
	c := NewCloser(rec.close)
	c.Schedule("p1", time.Now().Add(50*time.Millisecond))
	c.Cancel("p1")
	time.Sleep(200 * time.Millisecond)
	if rec.count() != 0 || c.Pending() != 0 {
		t.Fatalf("calls = %v pending = %d", rec.calls, c.Pending())
	}
}

func TestReschedule(t *testing.T) {
	rec := &recorder{}
	c := NewCloser(rec.close)
	start := time.Now()
	c.Schedule("p1", start.Add(50*time.Millisecond))
	c.Schedule("p1", start.Add(250*time.Millisecond))
	time.Sleep(500 * time.Millisecond)
	if rec.count() != 1 {
		t.Fatalf("calls = %v", rec.calls)
	}
	if rec.times[0].Sub(start) < 240*time.Millisecond {
		t.Fatalf("fired at the old time: %v", rec.times[0].Sub(start))
	}
	if c.Pending() != 0 {
		t.Fatalf("pending = %d", c.Pending())
	}
}

func TestPastFiresNow(t *testing.T) {
	rec := &recorder{}
	c := NewCloser(rec.close)
	c.Schedule("p1", time.Now().Add(-time.Second))
	time.Sleep(100 * time.Millisecond)
	if rec.count() != 1 {
		t.Fatalf("calls = %v", rec.calls)
	}
}
