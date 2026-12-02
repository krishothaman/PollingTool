package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

func (f *fixture) voteSvc() *VoteService {
	return NewVoteService(f.polls, f.votes, f.live, f.svc)
}

func TestCastLive(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	v, err := f.voteSvc().Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "a"})
	if err != nil || v.Total != 1 || v.Counts["a"] != 1 || v.MyVote == nil || v.MyVote.OptionID != "a" {
		t.Fatalf("view = %+v %v", v, err)
	}
	if _, err := f.votes.FindByVoter(ctx, p.ID, "v1"); err != nil {
		t.Fatalf("mongo vote missing: %v", err)
	}
}

func TestCastTwice(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	vs := f.voteSvc()
	_, _ = vs.Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "a"})
	if _, err := vs.Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "b"}); !errors.Is(err, ErrAlreadyVoted) {
		t.Fatalf("want ErrAlreadyVoted, got %v", err)
	}
}

func TestCastInvalidOption(t *testing.T) {
	f := newFixture(t)
	p := f.create(t, liveReq())
	if _, err := f.voteSvc().Cast(context.Background(), p.ID, "v1", validation.VoteRequest{OptionID: "z"}); !errors.Is(err, ErrInvalidOption) {
		t.Fatalf("got %v", err)
	}
}

func TestCastPredictionOnLive(t *testing.T) {
	f := newFixture(t)
	p := f.create(t, liveReq())
	_, err := f.voteSvc().Cast(context.Background(), p.ID, "v1", validation.VoteRequest{OptionID: "a", PredictedOptionID: "b"})
	if !errors.Is(err, ErrPredictionNotAllowed) {
		t.Fatalf("got %v", err)
	}
}

func TestCastInvalidPrediction(t *testing.T) {
	f := newFixture(t)
	p := f.create(t, revealReq())
	_, err := f.voteSvc().Cast(context.Background(), p.ID, "v1", validation.VoteRequest{OptionID: "a", PredictedOptionID: "z"})
	if !errors.Is(err, ErrInvalidPrediction) {
		t.Fatalf("got %v", err)
	}
}

func TestCastReveal(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, revealReq())
	v, err := f.voteSvc().Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "a", PredictedOptionID: "b"})
	if err != nil || v.Counts != nil || v.Total != 1 || v.MyVote.PredictedOptionID != "b" {
		t.Fatalf("view = %+v %v", v, err)
	}
	tally, _, _ := f.live.GetTally(ctx, p.ID.Hex())
	if tally.Predictions["b"] != 1 {
		t.Fatalf("predictions = %v", tally.Predictions)
	}
}

func TestCastClosed(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	_, _ = f.svc.Close(ctx, p.ID, f.owner)
	if _, err := f.voteSvc().Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "a"}); !errors.Is(err, ErrPollClosed) {
		t.Fatalf("got %v", err)
	}
}

func TestCastPastDeadline(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	past := time.Now().Add(-time.Minute)
	p := &models.Poll{OwnerID: f.owner, Question: "Late poll?", Options: []models.Option{{ID: "a", Text: "Yes"}, {ID: "b", Text: "No"}},
		Mode: models.ModeLive, Status: models.StatusOpen, ClosesAt: &past, CreatedAt: time.Now()}
	if err := f.polls.Create(ctx, p); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = f.live.DeleteAll(context.Background(), p.ID.Hex()) })
	if _, err := f.voteSvc().Cast(ctx, p.ID, "v1", validation.VoteRequest{OptionID: "a"}); !errors.Is(err, ErrPollClosed) {
		t.Fatalf("got %v", err)
	}
}

func TestCastMongoDuplicateCompensates(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	if err := f.votes.Insert(ctx, &models.Vote{PollID: p.ID, VoterID: "x", OptionID: "b", CreatedAt: time.Now()}); err != nil {
		t.Fatal(err)
	}
	if _, err := f.voteSvc().Cast(ctx, p.ID, "x", validation.VoteRequest{OptionID: "a"}); !errors.Is(err, ErrAlreadyVoted) {
		t.Fatalf("got %v", err)
	}
	tally, _, _ := f.live.GetTally(ctx, p.ID.Hex())
	if tally.Total != 0 || tally.Counts["a"] != 0 {
		t.Fatalf("redis not compensated: %+v", tally)
	}
}
