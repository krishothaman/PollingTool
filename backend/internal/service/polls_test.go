package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/testutil"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

type fixture struct {
	db    *mongo.Database
	polls *repository.PollRepository
	votes *repository.VoteRepository
	live  *livestore.Store
	svc   *PollService
	owner bson.ObjectID
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	ctx := context.Background()
	db := testutil.Mongo(t)
	f := &fixture{
		db:    db,
		polls: repository.NewPollRepository(db),
		votes: repository.NewVoteRepository(db),
		live:  livestore.New(testutil.Redis(t)),
		owner: bson.NewObjectID(),
	}
	if err := f.votes.EnsureIndexes(ctx); err != nil {
		t.Fatal(err)
	}
	f.svc = NewPollService(f.polls, f.votes, f.live)
	return f
}

func (f *fixture) create(t *testing.T, req validation.CreatePollRequest) *models.Poll {
	t.Helper()
	req.Normalize()
	p, err := f.svc.Create(context.Background(), f.owner, req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = f.live.DeleteAll(context.Background(), p.ID.Hex()) })
	return p
}

func liveReq() validation.CreatePollRequest {
	return validation.CreatePollRequest{Question: "Best language?", Options: []string{"Go", "Rust", "Zig"}, Mode: "live"}
}

func revealReq() validation.CreatePollRequest {
	return validation.CreatePollRequest{Question: "Best language?", Options: []string{"Go", "Rust"}, Mode: "reveal", ReadTheRoom: true}
}

func TestCreateInitsRedis(t *testing.T) {
	f := newFixture(t)
	req := liveReq()
	d := 5
	req.DurationMinutes = &d
	p := f.create(t, req)
	if len(p.Options) != 3 || p.Options[0].ID != "a" || p.Options[2].ID != "c" || p.Status != models.StatusOpen {
		t.Fatalf("poll = %+v", p)
	}
	if p.ClosesAt == nil || time.Until(*p.ClosesAt) < 4*time.Minute {
		t.Fatalf("closesAt = %v", p.ClosesAt)
	}
	tally, ok, err := f.live.GetTally(context.Background(), p.ID.Hex())
	if err != nil || !ok || tally.Total != 0 || len(tally.Counts) != 3 {
		t.Fatalf("tally=%+v ok=%v err=%v", tally, ok, err)
	}
}

func TestCreateLiveIgnoresReadTheRoom(t *testing.T) {
	f := newFixture(t)
	p := f.create(t, liveReq())
	if p.ReadTheRoom || p.Mode != models.ModeLive {
		t.Fatalf("poll = %+v", p)
	}
}

func TestViewRules(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)

	live := f.create(t, liveReq())
	v, err := f.svc.View(ctx, live.ID, "")
	if err != nil || v.Counts == nil || v.Reveal != nil {
		t.Fatalf("live view: %+v %v", v, err)
	}

	reveal := f.create(t, revealReq())
	v, err = f.svc.View(ctx, reveal.ID, "")
	if err != nil || v.Counts != nil || v.Reveal != nil {
		t.Fatalf("open reveal view leaked: %+v %v", v, err)
	}

	if _, _, err := f.live.RecordVote(ctx, reveal.ID.Hex(), "v1", "a", "a"); err != nil {
		t.Fatal(err)
	}
	if err := f.votes.Insert(ctx, &models.Vote{PollID: reveal.ID, VoterID: "v1", OptionID: "a", PredictedOptionID: "a", CreatedAt: time.Now()}); err != nil {
		t.Fatal(err)
	}
	v, err = f.svc.View(ctx, reveal.ID, "v1")
	if err != nil || v.MyVote == nil || v.MyVote.OptionID != "a" || v.MyVote.CalledIt != nil {
		t.Fatalf("open myVote: %+v %v", v.MyVote, err)
	}

	if _, err := f.svc.Close(ctx, reveal.ID, f.owner); err != nil {
		t.Fatal(err)
	}
	v, err = f.svc.View(ctx, reveal.ID, "v1")
	if err != nil || v.Counts["a"] != 1 || v.Reveal == nil || v.Reveal.Predictions["a"] != 1 {
		t.Fatalf("closed reveal view: %+v %v", v, err)
	}
	if v.MyVote.CalledIt == nil || !*v.MyVote.CalledIt {
		t.Fatalf("calledIt = %v", v.MyVote.CalledIt)
	}
}

func TestViewRebuildsMissingTally(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	for i, opt := range []string{"a", "a", "b"} {
		v := &models.Vote{PollID: p.ID, VoterID: string(rune('x' + i)), OptionID: opt, CreatedAt: time.Now()}
		if err := f.votes.Insert(ctx, v); err != nil {
			t.Fatal(err)
		}
	}
	if err := f.live.DeleteAll(ctx, p.ID.Hex()); err != nil {
		t.Fatal(err)
	}
	v, err := f.svc.View(ctx, p.ID, "")
	if err != nil || v.Total != 3 || v.Counts["a"] != 2 || v.Counts["c"] != 0 {
		t.Fatalf("view = %+v %v", v, err)
	}
	if _, ok, _ := f.live.GetTally(ctx, p.ID.Hex()); !ok {
		t.Fatal("redis not rebuilt")
	}
}

func TestViewNotFound(t *testing.T) {
	f := newFixture(t)
	if _, err := f.svc.View(context.Background(), bson.NewObjectID(), ""); !errors.Is(err, ErrPollNotFound) {
		t.Fatalf("want ErrPollNotFound, got %v", err)
	}
}

func TestCloseOwnerOnly(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	if _, err := f.svc.Close(ctx, p.ID, bson.NewObjectID()); !errors.Is(err, ErrPollNotFound) {
		t.Fatalf("wrong owner: %v", err)
	}
	v, err := f.svc.Close(ctx, p.ID, f.owner)
	if err != nil || v.Poll.Status != models.StatusClosed || v.Reveal == nil {
		t.Fatalf("close: %+v %v", v, err)
	}
	v, err = f.svc.Close(ctx, p.ID, f.owner)
	if err != nil || v.Poll.Status != models.StatusClosed {
		t.Fatalf("close again: %+v %v", v, err)
	}
}

func TestCloseByDeadlineOnce(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	if err := f.svc.CloseByDeadline(ctx, p.ID); err != nil {
		t.Fatal(err)
	}
	got, _ := f.polls.FindByID(ctx, p.ID)
	if got.Status != models.StatusClosed {
		t.Fatal("not closed")
	}
	if err := f.svc.CloseByDeadline(ctx, p.ID); err != nil {
		t.Fatal(err)
	}
}

func TestListMineAndDelete(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	p := f.create(t, liveReq())
	_ = f.votes.Insert(ctx, &models.Vote{PollID: p.ID, VoterID: "v1", OptionID: "a", CreatedAt: time.Now()})
	list, err := f.svc.ListMine(ctx, f.owner)
	if err != nil || len(list) != 1 || list[0].Total != 1 || list[0].ID != p.ID {
		t.Fatalf("list = %+v %v", list, err)
	}
	if err := f.svc.Delete(ctx, p.ID, bson.NewObjectID()); !errors.Is(err, ErrPollNotFound) {
		t.Fatalf("wrong owner delete: %v", err)
	}
	if err := f.svc.Delete(ctx, p.ID, f.owner); err != nil {
		t.Fatal(err)
	}
	if _, err := f.svc.View(ctx, p.ID, ""); !errors.Is(err, ErrPollNotFound) {
		t.Fatalf("after delete: %v", err)
	}
	if _, ok, _ := f.live.GetTally(ctx, p.ID.Hex()); ok {
		t.Fatal("redis keys left behind")
	}
}

func TestCreateCapsOpenPollsPerOwner(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	full := make([]any, MaxOpenPolls)
	var first bson.ObjectID
	for i := range full {
		id := bson.NewObjectID()
		if i == 0 {
			first = id
		}
		full[i] = models.Poll{ID: id, OwnerID: f.owner, Question: "Filler?", Options: []models.Option{{ID: "a", Text: "A"}, {ID: "b", Text: "B"}}, Mode: models.ModeLive, Status: models.StatusOpen, CreatedAt: time.Now()}
	}
	if _, err := f.db.Collection("polls").InsertMany(ctx, full); err != nil {
		t.Fatal(err)
	}

	req := liveReq()
	req.Normalize()
	if _, err := f.svc.Create(ctx, f.owner, req); !errors.Is(err, ErrTooManyOpenPolls) {
		t.Fatalf("create past the cap: err = %v, want ErrTooManyOpenPolls", err)
	}
	other, err := f.svc.Create(ctx, bson.NewObjectID(), req)
	if err != nil {
		t.Fatalf("another owner is not affected: %v", err)
	}
	t.Cleanup(func() { _ = f.live.DeleteAll(context.Background(), other.ID.Hex()) })

	if _, err := f.polls.MarkClosed(ctx, first, time.Now()); err != nil {
		t.Fatal(err)
	}
	f.create(t, liveReq())
}
