package repository

import (
	"context"
	"crypto/rand"
	"errors"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"

	"github.com/krishothaman/PollingTool/backend/internal/models"
)

const listLimit = 100

type PollRepository struct {
	col *mongo.Collection
}

func NewPollRepository(db *mongo.Database) *PollRepository {
	return &PollRepository{col: db.Collection("polls")}
}

func (r *PollRepository) EnsureIndexes(ctx context.Context) error {
	_, err := r.col.Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys: bson.D{{Key: "ownerId", Value: 1}, {Key: "createdAt", Value: -1}},
	})
	return err
}

func newPollID() bson.ObjectID {
	var id bson.ObjectID
	_, _ = rand.Read(id[:])
	return id
}

func (r *PollRepository) Create(ctx context.Context, p *models.Poll) error {
	p.ID = newPollID()
	if _, err := r.col.InsertOne(ctx, p); err != nil {
		p.ID = bson.ObjectID{}
		return err
	}
	return nil
}

func (r *PollRepository) CountOpenByOwner(ctx context.Context, ownerID bson.ObjectID) (int64, error) {
	return r.col.CountDocuments(ctx, bson.D{{Key: "ownerId", Value: ownerID}, {Key: "status", Value: models.StatusOpen}})
}

func (r *PollRepository) FindByID(ctx context.Context, id bson.ObjectID) (*models.Poll, error) {
	var p models.Poll
	err := r.col.FindOne(ctx, bson.D{{Key: "_id", Value: id}}).Decode(&p)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *PollRepository) ListByOwner(ctx context.Context, ownerID bson.ObjectID) ([]models.Poll, error) {
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(listLimit)
	return r.find(ctx, bson.D{{Key: "ownerId", Value: ownerID}}, opts)
}

func (r *PollRepository) ListOpenWithDeadline(ctx context.Context) ([]models.Poll, error) {
	filter := bson.D{
		{Key: "status", Value: models.StatusOpen},
		{Key: "closesAt", Value: bson.D{{Key: "$ne", Value: nil}}},
	}
	return r.find(ctx, filter, options.Find())
}

func (r *PollRepository) MarkClosed(ctx context.Context, id bson.ObjectID, at time.Time) (bool, error) {
	res, err := r.col.UpdateOne(ctx,
		bson.D{{Key: "_id", Value: id}, {Key: "status", Value: models.StatusOpen}},
		bson.D{{Key: "$set", Value: bson.D{{Key: "status", Value: models.StatusClosed}, {Key: "closedAt", Value: at}}}},
	)
	if err != nil {
		return false, err
	}
	return res.ModifiedCount == 1, nil
}

func (r *PollRepository) Delete(ctx context.Context, id, ownerID bson.ObjectID) (bool, error) {
	res, err := r.col.DeleteOne(ctx, bson.D{{Key: "_id", Value: id}, {Key: "ownerId", Value: ownerID}})
	if err != nil {
		return false, err
	}
	return res.DeletedCount == 1, nil
}

func (r *PollRepository) find(ctx context.Context, filter bson.D, opts *options.FindOptionsBuilder) ([]models.Poll, error) {
	cur, err := r.col.Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	polls := []models.Poll{}
	if err := cur.All(ctx, &polls); err != nil {
		return nil, err
	}
	return polls, nil
}
