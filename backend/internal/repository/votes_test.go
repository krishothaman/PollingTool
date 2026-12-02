package repository

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/testutil"
)

func voteRepo(t *testing.T) *VoteRepository {
	r := NewVoteRepository(testutil.Mongo(t))
	if err := r.EnsureIndexes(context.Background()); err != nil {
		t.Fatal(err)
	}
	return r
}

func vote(poll bson.ObjectID, voter, option, pred string) *models.Vote {
	return &models.Vote{PollID: poll, VoterID: voter, OptionID: option, PredictedOptionID: pred, CreatedAt: time.Now()}
}

func TestVoteInsertDuplicate(t *testing.T) {
	ctx := context.Background()
	r := voteRepo(t)
	poll := bson.NewObjectID()
	if err := r.Insert(ctx, vote(poll, "v1", "a", "")); err != nil {
		t.Fatal(err)
	}
	if err := r.Insert(ctx, vote(poll, "v1", "b", "")); !errors.Is(err, ErrAlreadyVoted) {
		t.Fatalf("want ErrAlreadyVoted, got %v", err)
	}
	got, err := r.FindByVoter(ctx, poll, "v1")
	if err != nil || got.OptionID != "a" {
		t.Fatalf("FindByVoter: %+v %v", got, err)
	}
	if _, err := r.FindByVoter(ctx, poll, "nobody"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestTally(t *testing.T) {
	ctx := context.Background()
	r := voteRepo(t)
	poll := bson.NewObjectID()
	for _, v := range []*models.Vote{vote(poll, "v1", "a", "b"), vote(poll, "v2", "a", "b"), vote(poll, "v3", "b", "")} {
		if err := r.Insert(ctx, v); err != nil {
			t.Fatal(err)
		}
	}
	if err := r.Insert(ctx, vote(bson.NewObjectID(), "v9", "a", "a")); err != nil {
		t.Fatal(err)
	}
	counts, preds, voters, err := r.Tally(ctx, poll)
	if err != nil {
		t.Fatal(err)
	}
	if counts["a"] != 2 || counts["b"] != 1 || len(counts) != 2 {
		t.Fatalf("counts = %v", counts)
	}
	if preds["b"] != 2 || len(preds) != 1 {
		t.Fatalf("predictions = %v", preds)
	}
	if len(voters) != 3 {
		t.Fatalf("voters = %v", voters)
	}
}

func TestTotalsByPoll(t *testing.T) {
	ctx := context.Background()
	r := voteRepo(t)
	p1, p2, p3 := bson.NewObjectID(), bson.NewObjectID(), bson.NewObjectID()
	for _, v := range []*models.Vote{vote(p1, "v1", "a", ""), vote(p1, "v2", "b", ""), vote(p2, "v1", "a", "")} {
		if err := r.Insert(ctx, v); err != nil {
			t.Fatal(err)
		}
	}
	got, err := r.TotalsByPoll(ctx, []bson.ObjectID{p1, p2, p3})
	if err != nil {
		t.Fatal(err)
	}
	if got[p1] != 2 || got[p2] != 1 || got[p3] != 0 {
		t.Fatalf("totals = %v", got)
	}
	if err := r.DeleteByPoll(ctx, p1); err != nil {
		t.Fatal(err)
	}
	got, _ = r.TotalsByPoll(ctx, []bson.ObjectID{p1})
	if got[p1] != 0 {
		t.Fatalf("after delete = %v", got)
	}
}
