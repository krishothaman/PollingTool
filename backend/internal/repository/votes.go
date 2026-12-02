package repository

import (
	"context"
	"errors"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"

	"github.com/krishothaman/PollingTool/backend/internal/models"
)

var ErrAlreadyVoted = errors.New("already voted")

type VoteRepository struct {
	col *mongo.Collection
}

func NewVoteRepository(db *mongo.Database) *VoteRepository {
	return &VoteRepository{col: db.Collection("votes")}
}

func (r *VoteRepository) EnsureIndexes(ctx context.Context) error {
	_, err := r.col.Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys:    bson.D{{Key: "pollId", Value: 1}, {Key: "voterId", Value: 1}},
		Options: options.Index().SetUnique(true),
	})
	return err
}

func (r *VoteRepository) Insert(ctx context.Context, v *models.Vote) error {
	res, err := r.col.InsertOne(ctx, v)
	if mongo.IsDuplicateKeyError(err) {
		return ErrAlreadyVoted
	}
	if err != nil {
		return err
	}
	v.ID = res.InsertedID.(bson.ObjectID)
	return nil
}

func (r *VoteRepository) FindByVoter(ctx context.Context, pollID bson.ObjectID, voterID string) (*models.Vote, error) {
	var v models.Vote
	err := r.col.FindOne(ctx, bson.D{{Key: "pollId", Value: pollID}, {Key: "voterId", Value: voterID}}).Decode(&v)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

type groupCount struct {
	ID    string `bson:"_id"`
	Count int64  `bson:"count"`
}

func (r *VoteRepository) Tally(ctx context.Context, pollID bson.ObjectID) (map[string]int64, map[string]int64, []string, error) {
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: bson.D{{Key: "pollId", Value: pollID}}}},
		{{Key: "$facet", Value: bson.D{
			{Key: "counts", Value: bson.A{
				bson.D{{Key: "$group", Value: bson.D{{Key: "_id", Value: "$optionId"}, {Key: "count", Value: bson.D{{Key: "$sum", Value: 1}}}}}},
			}},
			{Key: "predictions", Value: bson.A{
				bson.D{{Key: "$match", Value: bson.D{{Key: "predictedOptionId", Value: bson.D{{Key: "$nin", Value: bson.A{nil, ""}}}}}}},
				bson.D{{Key: "$group", Value: bson.D{{Key: "_id", Value: "$predictedOptionId"}, {Key: "count", Value: bson.D{{Key: "$sum", Value: 1}}}}}},
			}},
		}}},
	}
	cur, err := r.col.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, nil, nil, err
	}
	var out []struct {
		Counts      []groupCount `bson:"counts"`
		Predictions []groupCount `bson:"predictions"`
	}
	if err := cur.All(ctx, &out); err != nil {
		return nil, nil, nil, err
	}
	counts, preds := map[string]int64{}, map[string]int64{}
	if len(out) == 1 {
		for _, g := range out[0].Counts {
			counts[g.ID] = g.Count
		}
		for _, g := range out[0].Predictions {
			preds[g.ID] = g.Count
		}
	}

	vcur, err := r.col.Find(ctx, bson.D{{Key: "pollId", Value: pollID}}, options.Find().SetProjection(bson.D{{Key: "voterId", Value: 1}}))
	if err != nil {
		return nil, nil, nil, err
	}
	var rows []struct {
		VoterID string `bson:"voterId"`
	}
	if err := vcur.All(ctx, &rows); err != nil {
		return nil, nil, nil, err
	}
	voters := make([]string, len(rows))
	for i, row := range rows {
		voters[i] = row.VoterID
	}
	return counts, preds, voters, nil
}

func (r *VoteRepository) TotalsByPoll(ctx context.Context, ids []bson.ObjectID) (map[bson.ObjectID]int64, error) {
	totals := map[bson.ObjectID]int64{}
	if len(ids) == 0 {
		return totals, nil
	}
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: bson.D{{Key: "pollId", Value: bson.D{{Key: "$in", Value: ids}}}}}},
		{{Key: "$group", Value: bson.D{{Key: "_id", Value: "$pollId"}, {Key: "count", Value: bson.D{{Key: "$sum", Value: 1}}}}}},
	}
	cur, err := r.col.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}
	var rows []struct {
		ID    bson.ObjectID `bson:"_id"`
		Count int64         `bson:"count"`
	}
	if err := cur.All(ctx, &rows); err != nil {
		return nil, err
	}
	for _, row := range rows {
		totals[row.ID] = row.Count
	}
	return totals, nil
}

func (r *VoteRepository) DeleteByPoll(ctx context.Context, pollID bson.ObjectID) error {
	_, err := r.col.DeleteMany(ctx, bson.D{{Key: "pollId", Value: pollID}})
	return err
}
