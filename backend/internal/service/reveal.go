package service

import (
	"slices"
)

type Reveal struct {
	Winners            []string         `json:"winners"`
	Predictions        map[string]int64 `json:"predictions,omitempty"`
	TotalPredictions   int64            `json:"totalPredictions"`
	CorrectPredictions int64            `json:"correctPredictions"`
	RoomAccuracy       *float64         `json:"roomAccuracy"`
}

func ComputeReveal(counts, predictions map[string]int64) Reveal {
	r := Reveal{Winners: []string{}}

	var top int64
	for _, n := range counts {
		top = max(top, n)
	}
	if top > 0 {
		for id, n := range counts {
			if n == top {
				r.Winners = append(r.Winners, id)
			}
		}
		slices.Sort(r.Winners)
	}

	for id, n := range predictions {
		r.TotalPredictions += n
		if slices.Contains(r.Winners, id) {
			r.CorrectPredictions += n
		}
	}
	if r.TotalPredictions > 0 {
		r.Predictions = predictions
		acc := float64(r.CorrectPredictions) / float64(r.TotalPredictions)
		r.RoomAccuracy = &acc
	}
	return r
}

func (r Reveal) CalledIt(predictedOptionID string) bool {
	return predictedOptionID != "" && slices.Contains(r.Winners, predictedOptionID)
}
