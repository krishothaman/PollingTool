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

func newPoll(owner bson.ObjectID, created time.Time) *models.Poll {
	return &models.Poll{
		OwnerID:   owner,
		Question:  "Best language?",
		Options:   []models.Option{{ID: "a", Text: "Go"}, {ID: "b", Text: "Rust"}},
		Mode:      models.ModeLive,
		Status:    models.StatusOpen,
		CreatedAt: created.UTC().Truncate(time.Millisecond),
	}
}

func pollRepo(t *testing.T) *PollRepository {
	r := NewPollRepository(testutil.Mongo(t))
	if err := r.EnsureIndexes(context.Background()); err != nil {
		t.Fatal(err)
	}
	return r
}

func TestPollCreateFind(t *testing.T) {
	ctx := context.Background()
	r := pollRepo(t)
	p := newPoll(bson.NewObjectID(), time.Now())
	if err := r.Create(ctx, p); err != nil {
		t.Fatal(err)
	}
	if p.ID.IsZero() {
		t.Fatal("ID not set")
	}
	got, err := r.FindByID(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Question != p.Question || len(got.Options) != 2 || got.Options[1].Text != "Rust" || got.Mode != models.ModeLive {
		t.Fatalf("round trip mismatch: %+v", got)
	}
	if _, err := r.FindByID(ctx, bson.NewObjectID()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestMarkClosed(t *testing.T) {
	ctx := context.Background()
	r := pollRepo(t)
	p := newPoll(bson.NewObjectID(), time.Now())
	if err := r.Create(ctx, p); err != nil {
		t.Fatal(err)
	}
	at := time.Now()
	changed, err := r.MarkClosed(ctx, p.ID, at)
	if err != nil || !changed {
		t.Fatalf("first close: %v %v", changed, err)
	}
	changed, err = r.MarkClosed(ctx, p.ID, at)
	if err != nil || changed {
		t.Fatalf("second close: %v %v", changed, err)
	}
	got, _ := r.FindByID(ctx, p.ID)
	if got.Status != models.StatusClosed || got.ClosedAt == nil {
		t.Fatalf("not closed: %+v", got)
	}
}

func TestListByOwner(t *testing.T) {
	ctx := context.Background()
	r := pollRepo(t)
	owner := bson.NewObjectID()
	base := time.Now()
	older := newPoll(owner, base.Add(-time.Hour))
	newer := newPoll(owner, base)
	other := newPoll(bson.NewObjectID(), base)
	for _, p := range []*models.Poll{older, newer, other} {
		if err := r.Create(ctx, p); err != nil {
			t.Fatal(err)
		}
	}
	got, err := r.ListByOwner(ctx, owner)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].ID != newer.ID || got[1].ID != older.ID {
		t.Fatalf("want [newer older], got %d polls", len(got))
	}
}

func TestListOpenWithDeadline(t *testing.T) {
	ctx := context.Background()
	r := pollRepo(t)
	deadline := time.Now().Add(time.Minute)
	withDeadline := newPoll(bson.NewObjectID(), time.Now())
	withDeadline.ClosesAt = &deadline
	noDeadline := newPoll(bson.NewObjectID(), time.Now())
	closedWithDeadline := newPoll(bson.NewObjectID(), time.Now())
	closedWithDeadline.ClosesAt = &deadline
	closedWithDeadline.Status = models.StatusClosed
	for _, p := range []*models.Poll{withDeadline, noDeadline, closedWithDeadline} {
		if err := r.Create(ctx, p); err != nil {
			t.Fatal(err)
		}
	}
	got, err := r.ListOpenWithDeadline(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].ID != withDeadline.ID {
		t.Fatalf("want only the open poll with a deadline, got %d", len(got))
	}
}

func TestDelete(t *testing.T) {
	ctx := context.Background()
	r := pollRepo(t)
	owner := bson.NewObjectID()
	p := newPoll(owner, time.Now())
	if err := r.Create(ctx, p); err != nil {
		t.Fatal(err)
	}
	ok, err := r.Delete(ctx, p.ID, bson.NewObjectID())
	if err != nil || ok {
		t.Fatalf("wrong owner deleted: %v %v", ok, err)
	}
	ok, err = r.Delete(ctx, p.ID, owner)
	if err != nil || !ok {
		t.Fatalf("owner delete: %v %v", ok, err)
	}
	if _, err := r.FindByID(ctx, p.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("still there: %v", err)
	}
}
