package models

import (
	"testing"
	"time"
)

func TestPollMethods(t *testing.T) {
	now := time.Now()
	deadline := now.Add(time.Minute)
	p := Poll{Status: StatusOpen, Mode: ModeLive, ClosesAt: &deadline, Options: []Option{{ID: "a", Text: "A"}}}

	if !p.IsOpenAt(now) {
		t.Error("open before deadline")
	}
	if p.IsOpenAt(deadline.Add(time.Second)) {
		t.Error("closed after deadline")
	}
	p.ClosesAt = nil
	if !p.IsOpenAt(now.Add(24 * time.Hour)) {
		t.Error("no deadline stays open")
	}
	p.Status = StatusClosed
	if p.IsOpenAt(now) {
		t.Error("closed status is not open")
	}

	if !p.HasOption("a") || p.HasOption("b") {
		t.Error("HasOption")
	}

	live := Poll{Mode: ModeLive, Status: StatusOpen}
	revealOpen := Poll{Mode: ModeReveal, Status: StatusOpen}
	revealClosed := Poll{Mode: ModeReveal, Status: StatusClosed}
	if !live.CountsVisible() || revealOpen.CountsVisible() || !revealClosed.CountsVisible() {
		t.Error("CountsVisible")
	}
}
