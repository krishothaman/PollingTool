package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const (
	VoterCookie    = "voter_id"
	voterIDKey     = "voterID"
	voterCookieAge = 365 * 24 * 60 * 60
)

func Voter(secure bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := c.Cookie(VoterCookie)
		if parsed, perr := uuid.Parse(id); err != nil || perr != nil || parsed.Version() != 4 {
			id = uuid.NewString()
			c.SetSameSite(http.SameSiteLaxMode)
			c.SetCookie(VoterCookie, id, voterCookieAge, "/", "", secure, true)
		}
		c.Set(voterIDKey, id)
		c.Next()
	}
}

func VoterIDFrom(c *gin.Context) string {
	return c.GetString(voterIDKey)
}
