package repository

import (
	"bytes"
	"testing"
)

func TestNewPollIDIsNotSequential(t *testing.T) {
	seen := map[string]bool{}
	prev := newPollID()
	for range 200 {
		id := newPollID()
		if id.IsZero() {
			t.Fatal("got a zero id")
		}
		if seen[id.Hex()] {
			t.Fatalf("repeated id %s", id.Hex())
		}
		seen[id.Hex()] = true
		if bytes.Equal(prev[:8], id[:8]) {
			t.Fatalf("ids share their first 8 bytes: %s then %s", prev.Hex(), id.Hex())
		}
		prev = id
	}
}
