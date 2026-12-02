package models

import (
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
)

type PollMode string

const (
	ModeLive   PollMode = "live"
	ModeReveal PollMode = "reveal"
)

type PollStatus string

const (
	StatusOpen   PollStatus = "open"
	StatusClosed PollStatus = "closed"
)

type Option struct {
	ID   string `bson:"id" json:"id"`
	Text string `bson:"text" json:"text"`
}

type Poll struct {
	ID          bson.ObjectID `bson:"_id,omitempty" json:"id"`
	OwnerID     bson.ObjectID `bson:"ownerId" json:"ownerId"`
	Question    string        `bson:"question" json:"question"`
	Options     []Option      `bson:"options" json:"options"`
	Mode        PollMode      `bson:"mode" json:"mode"`
	ReadTheRoom bool          `bson:"readTheRoom" json:"readTheRoom"`
	Status      PollStatus    `bson:"status" json:"status"`
	ClosesAt    *time.Time    `bson:"closesAt" json:"closesAt"`
	ClosedAt    *time.Time    `bson:"closedAt" json:"closedAt"`
	CreatedAt   time.Time     `bson:"createdAt" json:"createdAt"`
}

func (p *Poll) HasOption(id string) bool {
	for _, o := range p.Options {
		if o.ID == id {
			return true
		}
	}
	return false
}

func (p *Poll) IsOpenAt(t time.Time) bool {
	if p.Status != StatusOpen {
		return false
	}
	return p.ClosesAt == nil || t.Before(*p.ClosesAt)
}

func (p *Poll) CountsVisible() bool {
	return p.Mode == ModeLive || p.Status == StatusClosed
}

type Vote struct {
	ID                bson.ObjectID `bson:"_id,omitempty" json:"id"`
	PollID            bson.ObjectID `bson:"pollId" json:"pollId"`
	VoterID           string        `bson:"voterId" json:"-"`
	OptionID          string        `bson:"optionId" json:"optionId"`
	PredictedOptionID string        `bson:"predictedOptionId,omitempty" json:"predictedOptionId,omitempty"`
	CreatedAt         time.Time     `bson:"createdAt" json:"createdAt"`
}
