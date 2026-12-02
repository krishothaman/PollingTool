package handlers

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

func respondError(c *gin.Context, status int, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": message})
}

func respondBindError(c *gin.Context, err error) {
	if errors.Is(err, validation.ErrBadJSON) {
		respondError(c, http.StatusBadRequest, err.Error())
		return
	}
	var fe *validation.FieldsError
	if errors.As(err, &fe) {
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "validation failed", "fields": fe.Fields})
		return
	}
	if fields := validation.FieldErrors(err); fields != nil {
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "validation failed", "fields": fields})
		return
	}
	respondError(c, http.StatusBadRequest, "invalid request")
}

func respondInternal(c *gin.Context, err error) {
	slog.Error("internal error", "path", c.FullPath(), "err", err)
	respondError(c, http.StatusInternalServerError, "something went wrong")
}
