package service

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/livestore"
	"github.com/krishothaman/PollingTool/backend/internal/models"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

type VotesMessage struct {
	Type   string           `json:"type"`
	Total  int64            `json:"total"`
	Counts map[string]int64 `json:"counts,omitempty"`
}

type VoteService struct {
	polls *repository.PollRepository
	votes *repository.VoteRepository
	live  *livestore.Store
	view  *PollService
}

func NewVoteService(polls *repository.PollRepository, votes *repository.VoteRepository, live *livestore.Store, view *PollService) *VoteService {
	return &VoteService{polls: polls, votes: votes, live: live, view: view}
}

func (s *VoteService) Cast(ctx context.Context, pollID bson.ObjectID, voterID string, req validation.VoteRequest) (*PollView, error) {
	ctx, cancel := detach(ctx)
	defer cancel()
	p, err := s.view.find(ctx, pollID)
	if err != nil {
		return nil, err
	}
	if !p.IsOpenAt(time.Now()) {
		return nil, ErrPollClosed
	}
	if !p.HasOption(req.OptionID) {
		return nil, ErrInvalidOption
	}
	if req.PredictedOptionID != "" {
		if !p.ReadTheRoom {
			return nil, ErrPredictionNotAllowed
		}
		if !p.HasOption(req.PredictedOptionID) {
			return nil, ErrInvalidPrediction
		}
	}

	if _, err := s.view.ensureTally(ctx, p); err != nil {
		return nil, err
	}
	id := p.ID.Hex()
	added, tally, err := s.live.RecordVote(ctx, id, voterID, req.OptionID, req.PredictedOptionID)
	if err != nil {
		return nil, err
	}
	if !added {
		return nil, ErrAlreadyVoted
	}

	vote := &models.Vote{PollID: p.ID, VoterID: voterID, OptionID: req.OptionID, PredictedOptionID: req.PredictedOptionID, CreatedAt: time.Now().UTC()}
	if err := s.votes.Insert(ctx, vote); err != nil {
		if undoErr := s.live.UndoVote(ctx, id, voterID, req.OptionID, req.PredictedOptionID); undoErr != nil {
			slog.Error("undo vote failed, redis may be ahead of mongo", "poll", id, "err", undoErr)
		}
		if errors.Is(err, repository.ErrAlreadyVoted) {
			return nil, ErrAlreadyVoted
		}
		return nil, err
	}

	msg := VotesMessage{Type: "votes", Total: tally.Total}
	if p.CountsVisible() {
		msg.Counts = tally.Counts
	}
	if err := s.live.Publish(ctx, id, msg); err != nil {
		slog.Warn("publish votes failed", "poll", id, "err", err)
	}
	return s.view.buildView(ctx, p, voterID)
}
