package validation

import (
	"slices"
	"strings"
	"testing"
)

func validReq() CreatePollRequest {
	return CreatePollRequest{Question: "Best language?", Options: []string{"Go", "TypeScript"}, Mode: "live"}
}

func TestNormalize(t *testing.T) {
	r := CreatePollRequest{Question: "  Best   language? ", Options: []string{" Go ", "Type  Script"}, Mode: " REVEAL "}
	r.Normalize()
	if r.Question != "Best language?" {
		t.Errorf("question = %q", r.Question)
	}
	if !slices.Equal(r.Options, []string{"Go", "Type Script"}) {
		t.Errorf("options = %q", r.Options)
	}
	if r.Mode != "reveal" {
		t.Errorf("mode = %q", r.Mode)
	}

	r2 := CreatePollRequest{}
	r2.Normalize()
	if r2.Mode != "live" {
		t.Errorf("empty mode = %q, want live", r2.Mode)
	}
}

func TestVoteNormalize(t *testing.T) {
	r := VoteRequest{OptionID: " a ", PredictedOptionID: " b "}
	r.Normalize()
	if r.OptionID != "a" || r.PredictedOptionID != "b" {
		t.Errorf("got %q %q", r.OptionID, r.PredictedOptionID)
	}
}

func TestCheck(t *testing.T) {
	cases := []struct {
		name    string
		mutate  func(*CreatePollRequest)
		wantKey string
	}{
		{"valid", func(r *CreatePollRequest) {}, ""},
		{"emoji question counts runes", func(r *CreatePollRequest) { r.Question = "🍕🍕🍕🍕🍕" }, ""},
		{"question too short", func(r *CreatePollRequest) { r.Question = "Hi" }, "question"},
		{"question too long", func(r *CreatePollRequest) { r.Question = strings.Repeat("a", 201) }, "question"},
		{"one option", func(r *CreatePollRequest) { r.Options = []string{"Go"} }, "options"},
		{"seven options", func(r *CreatePollRequest) { r.Options = []string{"a", "b", "c", "d", "e", "f", "g"} }, "options"},
		{"empty option", func(r *CreatePollRequest) { r.Options = []string{"Go", ""} }, "options"},
		{"option too long", func(r *CreatePollRequest) { r.Options = []string{"Go", strings.Repeat("x", 81)} }, "options"},
		{"duplicate ignoring case", func(r *CreatePollRequest) { r.Options = []string{"Go", "go"} }, "options"},
		{"bad mode", func(r *CreatePollRequest) { r.Mode = "quiz" }, "mode"},
		{"read the room on live", func(r *CreatePollRequest) { r.ReadTheRoom = true }, "readTheRoom"},
		{"read the room on reveal ok", func(r *CreatePollRequest) { r.Mode = "reveal"; r.ReadTheRoom = true }, ""},
		{"duration not allowed", func(r *CreatePollRequest) { d := 3; r.DurationMinutes = &d }, "durationMinutes"},
		{"duration allowed", func(r *CreatePollRequest) { d := 5; r.DurationMinutes = &d }, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			r := validReq()
			c.mutate(&r)
			got := r.Check()
			if c.wantKey == "" {
				if len(got) != 0 {
					t.Fatalf("want no errors, got %v", got)
				}
				return
			}
			if got[c.wantKey] == "" || len(got) != 1 {
				t.Fatalf("want exactly one error on %q, got %v", c.wantKey, got)
			}
		})
	}
}
