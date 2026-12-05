package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

const (
	closedKeysTTL = 7 * 24 * time.Hour
	MaxOpenPolls  = 50
)

var (
	ErrPollNotFound         = errors.New("poll not found")
	ErrPollClosed           = errors.New("poll is closed")
	ErrAlreadyVoted         = errors.New("you have already voted")
	ErrInvalidOption        = errors.New("is not an option in this poll")
	ErrInvalidPrediction    = errors.New("prediction is not an option in this poll")
	ErrPredictionNotAllowed = errors.New("is not allowed for this poll")
	ErrTooManyOpenPolls     = fmt.Errorf("you already have %d open polls; close one before creating another", MaxOpenPolls)
)

type Scheduler interface {
	Schedule(pollID string, at time.Time)
	Cancel(pollID string)
}

type MyVote struct {
	OptionID          string `json:"optionId"`
	PredictedOptionID string `json:"predictedOptionId,omitempty"`
	CalledIt          *bool  `json:"calledIt,omitempty"`
}

type PollView struct {
	Poll   *models.Poll     `json:"poll"`
	Counts map[string]int64 `json:"counts,omitempty"`
	Total  int64            `json:"total"`
	Reveal *Reveal          `json:"reveal,omitempty"`
	MyVote *MyVote          `json:"myVote,omitempty"`
}

type PollSummary struct {
	*models.Poll
	Total int64 `json:"total"`
}

type closedMessage struct {
	Type   string           `json:"type"`
	Poll   *models.Poll     `json:"poll"`
	Counts map[string]int64 `json:"counts"`
	Total  int64            `json:"total"`
	Reveal Reveal           `json:"reveal"`
}

type PollService struct {
	polls *repository.PollRepository
	votes *repository.VoteRepository
	live  *livestore.Store
	sched Scheduler
}

func NewPollService(polls *repository.PollRepository, votes *repository.VoteRepository, live *livestore.Store) *PollService {
	return &PollService{polls: polls, votes: votes, live: live}
}

func (s *PollService) SetScheduler(sched Scheduler) { s.sched = sched }

func (s *PollService) schedule(pollID string, at time.Time) {
	if s.sched != nil {
		s.sched.Schedule(pollID, at)
	}
}

func (s *PollService) cancel(pollID string) {
	if s.sched != nil {
		s.sched.Cancel(pollID)
	}
}

func optionIDs(p *models.Poll) []string {
	ids := make([]string, len(p.Options))
	for i, o := range p.Options {
		ids[i] = o.ID
	}
	return ids
}

func (s *PollService) Create(ctx context.Context, ownerID bson.ObjectID, req validation.CreatePollRequest) (*models.Poll, error) {
	open, err := s.polls.CountOpenByOwner(ctx, ownerID)
	if err != nil {
		return nil, err
	}
	if open >= MaxOpenPolls {
		return nil, ErrTooManyOpenPolls
	}
	now := time.Now().UTC()
	p := &models.Poll{
		OwnerID:     ownerID,
		Question:    req.Question,
		Mode:        models.PollMode(req.Mode),
		ReadTheRoom: req.ReadTheRoom && req.Mode == string(models.ModeReveal),
		Status:      models.StatusOpen,
		CreatedAt:   now,
	}
	for i, text := range req.Options {
		p.Options = append(p.Options, models.Option{ID: string(rune('a' + i)), Text: text})
	}
	if req.DurationMinutes != nil {
		at := now.Add(time.Duration(*req.DurationMinutes) * time.Minute)
		p.ClosesAt = &at
	}

	if err := s.polls.Create(ctx, p); err != nil {
		return nil, err
	}
	if err := s.live.Init(ctx, p.ID.Hex(), optionIDs(p), p.ReadTheRoom); err != nil {
		slog.Warn("live init failed, counts will be rebuilt on first use", "poll", p.ID.Hex(), "err", err)
	}
	if p.ClosesAt != nil {
		s.schedule(p.ID.Hex(), *p.ClosesAt)
	}
	return p, nil
}

func (s *PollService) find(ctx context.Context, id bson.ObjectID) (*models.Poll, error) {
	p, err := s.polls.FindByID(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrPollNotFound
	}
	return p, err
}

func (s *PollService) ensureTally(ctx context.Context, p *models.Poll) (livestore.Tally, error) {
	id := p.ID.Hex()
	t, ok, err := s.live.GetTally(ctx, id)
	if err != nil {
		return livestore.Tally{}, err
	}
	if ok {
		return t, nil
	}

	counts, preds, voters, err := s.votes.Tally(ctx, p.ID)
	if err != nil {
		return livestore.Tally{}, err
	}
	ids := optionIDs(p)
	if err := s.live.Rebuild(ctx, id, ids, counts, preds, voters); err != nil {
		return livestore.Tally{}, err
	}
	if p.Status == models.StatusClosed {
		_ = s.live.ExpireAll(ctx, id, closedKeysTTL)
	}

	full := make(map[string]int64, len(ids))
	for _, o := range ids {
		full[o] = counts[o]
	}
	return livestore.Tally{Counts: full, Predictions: preds, Total: int64(len(voters))}, nil
}

func (s *PollService) View(ctx context.Context, pollID bson.ObjectID, voterID string) (*PollView, error) {
	p, err := s.find(ctx, pollID)
	if err != nil {
		return nil, err
	}
	if p.Status == models.StatusOpen && !p.IsOpenAt(time.Now()) {
		if err := s.CloseByDeadline(ctx, pollID); err != nil {
			return nil, err
		}
		if p, err = s.find(ctx, pollID); err != nil {
			return nil, err
		}
	}
	return s.buildView(ctx, p, voterID)
}

func (s *PollService) buildView(ctx context.Context, p *models.Poll, voterID string) (*PollView, error) {
	t, err := s.ensureTally(ctx, p)
	if err != nil {
		return nil, err
	}
	v := &PollView{Poll: p, Total: t.Total}
	if p.CountsVisible() {
		v.Counts = t.Counts
	}
	var reveal Reveal
	if p.Status == models.StatusClosed {
		reveal = ComputeReveal(t.Counts, t.Predictions)
		v.Reveal = &reveal
	}

	if voterID != "" {
		mine, err := s.votes.FindByVoter(ctx, p.ID, voterID)
		switch {
		case errors.Is(err, repository.ErrNotFound):
		case err != nil:
			return nil, err
		default:
			v.MyVote = &MyVote{OptionID: mine.OptionID, PredictedOptionID: mine.PredictedOptionID}
			if v.Reveal != nil && mine.PredictedOptionID != "" {
				called := reveal.CalledIt(mine.PredictedOptionID)
				v.MyVote.CalledIt = &called
			}
		}
	}
	return v, nil
}

func (s *PollService) ListMine(ctx context.Context, ownerID bson.ObjectID) ([]PollSummary, error) {
	polls, err := s.polls.ListByOwner(ctx, ownerID)
	if err != nil {
		return nil, err
	}
	ids := make([]bson.ObjectID, len(polls))
	for i := range polls {
		ids[i] = polls[i].ID
	}
	totals, err := s.votes.TotalsByPoll(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]PollSummary, len(polls))
	for i := range polls {
		out[i] = PollSummary{Poll: &polls[i], Total: totals[polls[i].ID]}
	}
	return out, nil
}

func detach(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
}

func (s *PollService) Close(ctx context.Context, pollID, ownerID bson.ObjectID) (*PollView, error) {
	ctx, cancel := detach(ctx)
	defer cancel()
	p, err := s.find(ctx, pollID)
	if err != nil {
		return nil, err
	}
	if p.OwnerID != ownerID {
		return nil, ErrPollNotFound
	}
	if p.Status == models.StatusOpen {
		if err := s.finishClose(ctx, p); err != nil {
			return nil, err
		}
	}
	return s.buildView(ctx, p, "")
}

func (s *PollService) CloseByDeadline(ctx context.Context, pollID bson.ObjectID) error {
	got, err := s.live.AcquireCloseLock(ctx, pollID.Hex())
	if err != nil || !got {
		return err
	}
	p, err := s.find(ctx, pollID)
	if errors.Is(err, ErrPollNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if p.Status != models.StatusOpen {
		return nil
	}
	return s.finishClose(ctx, p)
}

func (s *PollService) finishClose(ctx context.Context, p *models.Poll) error {
	now := time.Now().UTC()
	changed, err := s.polls.MarkClosed(ctx, p.ID, now)
	if err != nil {
		return err
	}
	p.Status = models.StatusClosed
	if !changed {
		fresh, err := s.find(ctx, p.ID)
		if err != nil {
			return err
		}
		*p = *fresh
		return nil
	}
	p.ClosedAt = &now

	id := p.ID.Hex()
	t, err := s.ensureTally(ctx, p)
	if err != nil {
		return err
	}
	msg := closedMessage{Type: "closed", Poll: p, Counts: t.Counts, Total: t.Total, Reveal: ComputeReveal(t.Counts, t.Predictions)}
	if err := s.live.Publish(ctx, id, msg); err != nil {
		slog.Warn("publish closed failed", "poll", id, "err", err)
	}
	if err := s.live.ExpireAll(ctx, id, closedKeysTTL); err != nil {
		slog.Warn("expire keys failed", "poll", id, "err", err)
	}
	s.cancel(id)
	return nil
}

func (s *PollService) Delete(ctx context.Context, pollID, ownerID bson.ObjectID) error {
	ok, err := s.polls.Delete(ctx, pollID, ownerID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrPollNotFound
	}
	id := pollID.Hex()
	if err := s.votes.DeleteByPoll(ctx, pollID); err != nil {
		return err
	}
	if err := s.live.DeleteAll(ctx, id); err != nil {
		slog.Warn("delete live keys failed", "poll", id, "err", err)
	}
	if err := s.live.Publish(ctx, id, map[string]string{"type": "deleted"}); err != nil {
		slog.Warn("publish deleted failed", "poll", id, "err", err)
	}
	s.cancel(id)
	return nil
}
