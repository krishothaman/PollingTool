package middleware

import (
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

var hitScript = redis.NewScript(`
local n = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {n, ttl}
`)

func TrustClientIP(r *gin.Engine, header string) {
	_ = r.SetTrustedProxies(nil)
	r.TrustedPlatform = header
}

func RateLimit(rdb *redis.Client, name string, limit int64, window time.Duration) gin.HandlerFunc {
	return RateLimitBy(rdb, name, limit, window, func(c *gin.Context) string { return c.ClientIP() })
}

func RateLimitBy(rdb *redis.Client, name string, limit int64, window time.Duration, keyFn func(*gin.Context) string) gin.HandlerFunc {
	return func(c *gin.Context) {
		key := fmt.Sprintf("rl:%s:%s", name, keyFn(c))
		ctx := c.Request.Context()

		res, err := hitScript.Run(ctx, rdb, []string{key}, window.Milliseconds()).Int64Slice()
		if err != nil || len(res) != 2 {
			slog.Warn("rate limiter unavailable, allowing request", "err", err)
			c.Next()
			return
		}
		count, ttlMs := res[0], res[1]

		if count > limit {
			c.Header("Retry-After", strconv.FormatInt((ttlMs+999)/1000, 10))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "too many requests, please slow down"})
			return
		}
		c.Next()
	}
}
