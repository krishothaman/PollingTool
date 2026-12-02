package service

import (
	"slices"
	"testing"
)

func TestComputeReveal(t *testing.T) {
	r := ComputeReveal(map[string]int64{"a": 5, "b": 3, "c": 5}, map[string]int64{"a": 2, "b": 1, "c": 1})
	if !slices.Equal(r.Winners, []string{"a", "c"}) {
		t.Fatalf("winners = %v", r.Winners)
	}
	if r.TotalPredictions != 4 || r.CorrectPredictions != 3 {
		t.Fatalf("predictions total=%d correct=%d", r.TotalPredictions, r.CorrectPredictions)
	}
	if r.RoomAccuracy == nil || *r.RoomAccuracy != 0.75 {
		t.Fatalf("accuracy = %v", r.RoomAccuracy)
	}
	if !r.CalledIt("c") || r.CalledIt("b") || r.CalledIt("") {
		t.Fatal("CalledIt")
	}
}

func TestRevealPlanCases(t *testing.T) {
	cases := []struct {
		name            string
		counts, preds   map[string]int64
		winners         []string
		total, correct  int64
		accuracy        float64
		accuracyPresent bool
	}{
		{"single winner", map[string]int64{"a": 5, "b": 3}, map[string]int64{"a": 4, "b": 4}, []string{"a"}, 8, 4, 0.5, true},
		{"tie", map[string]int64{"a": 3, "b": 3, "c": 1}, map[string]int64{"a": 1, "b": 2, "c": 3}, []string{"a", "b"}, 6, 3, 0.5, true},
		{"no predictions", map[string]int64{"a": 2}, map[string]int64{}, []string{"a"}, 0, 0, 0, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := ComputeReveal(tc.counts, tc.preds)
			if !slices.Equal(r.Winners, tc.winners) || r.TotalPredictions != tc.total || r.CorrectPredictions != tc.correct {
				t.Fatalf("got %+v", r)
			}
			if (r.RoomAccuracy != nil) != tc.accuracyPresent || (tc.accuracyPresent && *r.RoomAccuracy != tc.accuracy) {
				t.Fatalf("accuracy = %v", r.RoomAccuracy)
			}
			if !tc.accuracyPresent && len(r.Predictions) != 0 {
				t.Fatalf("predictions = %v", r.Predictions)
			}
		})
	}
	tie := ComputeReveal(map[string]int64{"a": 3, "b": 3, "c": 1}, nil)
	if !tie.CalledIt("b") || tie.CalledIt("c") || tie.CalledIt("") {
		t.Fatal("CalledIt on a tie")
	}
}

func TestComputeRevealNoVotes(t *testing.T) {
	r := ComputeReveal(map[string]int64{"a": 0, "b": 0}, map[string]int64{"a": 0})
	if r.Winners == nil || len(r.Winners) != 0 {
		t.Fatalf("winners = %v", r.Winners)
	}
	if r.RoomAccuracy != nil || r.TotalPredictions != 0 {
		t.Fatalf("accuracy = %v total=%d", r.RoomAccuracy, r.TotalPredictions)
	}
	if r.CalledIt("a") {
		t.Fatal("nobody can call an empty poll")
	}
}
