package handlers

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/krishothaman/PollingTool/backend/internal/middleware"
	"github.com/krishothaman/PollingTool/backend/internal/service"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

type PollHandler struct {
	Polls *service.PollService
	Votes *service.VoteService
}

func pollID(c *gin.Context) (bson.ObjectID, bool) {
	id, err := bson.ObjectIDFromHex(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusNotFound, service.ErrPollNotFound.Error())
		return bson.ObjectID{}, false
	}
	return id, true
}

func ownerID(c *gin.Context) (bson.ObjectID, bool) {
	id, ok := middleware.UserID(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "not logged in")
	}
	return id, ok
}

func respondPollError(c *gin.Context, err error) {
	field := func(name, msg string) {
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "validation failed", "fields": gin.H{name: msg}})
	}
	switch {
	case errors.Is(err, service.ErrPollNotFound):
		respondError(c, http.StatusNotFound, err.Error())
	case errors.Is(err, service.ErrPollClosed):
		respondError(c, http.StatusForbidden, err.Error())
	case errors.Is(err, service.ErrAlreadyVoted):
		respondError(c, http.StatusConflict, err.Error())
	case errors.Is(err, service.ErrInvalidOption):
		field("optionId", "is not an option in this poll")
	case errors.Is(err, service.ErrInvalidPrediction):
		field("predictedOptionId", "is not an option in this poll")
	case errors.Is(err, service.ErrPredictionNotAllowed):
		field("predictedOptionId", "is not allowed for this poll")
	default:
		respondInternal(c, err)
	}
}

func (h *PollHandler) Create(c *gin.Context) {
	owner, ok := ownerID(c)
	if !ok {
		return
	}
	var req validation.CreatePollRequest
	if err := validation.Bind(c, &req); err != nil {
		respondBindError(c, err)
		return
	}
	p, err := h.Polls.Create(c.Request.Context(), owner, req)
	if errors.Is(err, service.ErrTooManyOpenPolls) {
		respondError(c, http.StatusConflict, err.Error())
		return
	}
	if err != nil {
		respondInternal(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"poll": p})
}

func (h *PollHandler) Mine(c *gin.Context) {
	owner, ok := ownerID(c)
	if !ok {
		return
	}
	polls, err := h.Polls.ListMine(c.Request.Context(), owner)
	if err != nil {
		respondInternal(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"polls": polls})
}

func (h *PollHandler) Get(c *gin.Context) {
	id, ok := pollID(c)
	if !ok {
		return
	}
	v, err := h.Polls.View(c.Request.Context(), id, middleware.VoterIDFrom(c))
	if err != nil {
		respondPollError(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

func (h *PollHandler) Close(c *gin.Context) {
	owner, ok := ownerID(c)
	if !ok {
		return
	}
	id, ok := pollID(c)
	if !ok {
		return
	}
	v, err := h.Polls.Close(c.Request.Context(), id, owner)
	if err != nil {
		respondPollError(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

func (h *PollHandler) Delete(c *gin.Context) {
	owner, ok := ownerID(c)
	if !ok {
		return
	}
	id, ok := pollID(c)
	if !ok {
		return
	}
	if err := h.Polls.Delete(c.Request.Context(), id, owner); err != nil {
		respondPollError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *PollHandler) Vote(c *gin.Context) {
	id, ok := pollID(c)
	if !ok {
		return
	}
	var req validation.VoteRequest
	if err := validation.Bind(c, &req); err != nil {
		respondBindError(c, err)
		return
	}
	v, err := h.Votes.Cast(c.Request.Context(), id, middleware.VoterIDFrom(c), req)
	if err != nil {
		respondPollError(c, err)
		return
	}
	c.JSON(http.StatusCreated, v)
}
