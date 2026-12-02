package service

import (
	"context"
	"testing"

	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

func cancelled() context.Context {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	return ctx
}

func TestCastFinishesAfterClientDisconnect(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	if _, err := f.voteSvc().Cast(cancelled(), p.ID, "v1", validation.VoteRequest{OptionID: "a"}); err != nil {
		t.Fatalf("cast with cancelled request context: %v", err)
	}
	tally, _, err := f.live.GetTally(ctx, p.ID.Hex())
	if err != nil || tally.Total != 1 {
		t.Fatalf("redis total = %+v %v", tally, err)
	}
	if _, err := f.votes.FindByVoter(ctx, p.ID, "v1"); err != nil {
		t.Fatalf("redis counted the vote but mongo has none: %v", err)
	}
}

func TestCloseFinishesAfterClientDisconnect(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	if _, err := f.svc.Close(cancelled(), p.ID, p.OwnerID); err != nil {
		t.Fatalf("close with cancelled request context: %v", err)
	}
	got, err := f.polls.FindByID(ctx, p.ID)
	if err != nil || got.Status != models.StatusClosed {
		t.Fatalf("poll = %+v %v", got, err)
	}
}
