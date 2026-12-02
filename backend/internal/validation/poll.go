package validation

import (
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"
)

const (
	MinQuestion  = 5
	MaxQuestion  = 200
	MinOptions   = 2
	MaxOptions   = 6
	MaxOptionLen = 80
)

var AllowedDurations = []int{1, 2, 5, 10, 30}

type CreatePollRequest struct {
	Question        string   `json:"question" binding:"required"`
	Options         []string `json:"options" binding:"required"`
	Mode            string   `json:"mode"`
	ReadTheRoom     bool     `json:"readTheRoom"`
	DurationMinutes *int     `json:"durationMinutes"`
}

func (r *CreatePollRequest) Normalize() {
	r.Question = collapseSpaces(r.Question)
	for i, o := range r.Options {
		r.Options[i] = collapseSpaces(o)
	}
	r.Mode = strings.ToLower(strings.TrimSpace(r.Mode))
	if r.Mode == "" {
		r.Mode = "live"
	}
}

func collapseSpaces(s string) string {
	return strings.Join(strings.Fields(s), " ")
}

func (r *CreatePollRequest) Check() map[string]string {
	errs := map[string]string{}

	if n := utf8.RuneCountInString(r.Question); n < MinQuestion || n > MaxQuestion {
		errs["question"] = fmt.Sprintf("must be %d–%d characters", MinQuestion, MaxQuestion)
	}

	if len(r.Options) < MinOptions || len(r.Options) > MaxOptions {
		errs["options"] = fmt.Sprintf("must have %d–%d options", MinOptions, MaxOptions)
	} else {
		seen := map[string]bool{}
		for i, o := range r.Options {
			if n := utf8.RuneCountInString(o); n == 0 || n > MaxOptionLen {
				errs["options"] = fmt.Sprintf("option %d must be 1–%d characters", i+1, MaxOptionLen)
				break
			}
			key := strings.ToLower(o)
			if seen[key] {
				errs["options"] = "options must be different"
				break
			}
			seen[key] = true
		}
	}

	if r.Mode != "live" && r.Mode != "reveal" {
		errs["mode"] = "must be live or reveal"
	}

	if r.ReadTheRoom && r.Mode != "reveal" {
		errs["readTheRoom"] = "only available in reveal mode"
	}

	if r.DurationMinutes != nil && !slices.Contains(AllowedDurations, *r.DurationMinutes) {
		errs["durationMinutes"] = "must be 1, 2, 5, 10 or 30"
	}

	return errs
}

type VoteRequest struct {
	OptionID          string `json:"optionId" binding:"required,max=8"`
	PredictedOptionID string `json:"predictedOptionId" binding:"max=8"`
}

func (r *VoteRequest) Normalize() {
	r.OptionID = strings.TrimSpace(r.OptionID)
	r.PredictedOptionID = strings.TrimSpace(r.PredictedOptionID)
}
