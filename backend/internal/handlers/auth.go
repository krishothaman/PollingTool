package handlers

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/krishothaman/PollingTool/backend/internal/auth"
	"github.com/krishothaman/PollingTool/backend/internal/middleware"
	"github.com/krishothaman/PollingTool/backend/internal/repository"
	"github.com/krishothaman/PollingTool/backend/internal/service"
	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

type AuthHandler struct {
	Service      *service.AuthService
	Users        *repository.UserRepository
	Tokens       *auth.TokenManager
	SecureCookie bool
}

func (h *AuthHandler) Signup(c *gin.Context) {
	var req validation.SignupRequest
	if err := validation.Bind(c, &req); err != nil {
		respondBindError(c, err)
		return
	}

	user, token, err := h.Service.Signup(c.Request.Context(), req.Name, req.Email, req.Password)
	switch {
	case errors.Is(err, repository.ErrEmailTaken):
		respondError(c, http.StatusConflict, "an account with this email already exists")
		return
	case errors.Is(err, service.ErrPasswordTooLong):
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "validation failed", "fields": gin.H{"password": "is too long"}})
		return
	case err != nil:
		respondInternal(c, err)
		return
	}

	h.setSession(c, token)
	c.JSON(http.StatusCreated, gin.H{"user": user})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req validation.LoginRequest
	if err := validation.Bind(c, &req); err != nil {
		respondBindError(c, err)
		return
	}

	user, token, err := h.Service.Login(c.Request.Context(), req.Email, req.Password)
	if errors.Is(err, service.ErrInvalidCredentials) {
		respondError(c, http.StatusUnauthorized, err.Error())
		return
	}
	if err != nil {
		respondInternal(c, err)
		return
	}

	h.setSession(c, token)
	c.JSON(http.StatusOK, gin.H{"user": user})
}

func LoginAccountKey(c *gin.Context) string {
	body, err := io.ReadAll(c.Request.Body)
	c.Request.Body = io.NopCloser(bytes.NewReader(body))
	var req validation.LoginRequest
	if err != nil || json.Unmarshal(body, &req) != nil {
		return "unreadable"
	}
	req.Normalize()
	sum := sha256.Sum256([]byte(req.Email))
	return hex.EncodeToString(sum[:16])
}

func (h *AuthHandler) Logout(c *gin.Context) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(auth.SessionCookie, "", -1, "/", "", h.SecureCookie, true)
	c.Status(http.StatusNoContent)
}

func (h *AuthHandler) Me(c *gin.Context) {
	userID, ok := middleware.UserID(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "not logged in")
		return
	}

	user, err := h.Users.FindByID(c.Request.Context(), userID)
	if errors.Is(err, repository.ErrNotFound) {
		respondError(c, http.StatusUnauthorized, "not logged in")
		return
	}
	if err != nil {
		respondInternal(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

func (h *AuthHandler) setSession(c *gin.Context, token string) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(auth.SessionCookie, token, int(h.Tokens.TTL().Seconds()), "/", "", h.SecureCookie, true)
}
