package middleware

import (
	"crypto/subtle"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"strconv"
	"strings"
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

const (
	originSecretHeader = "X-Origin-Secret"
	resolvedIPHeader   = "X-Resolved-Client-IP"
)

func TrustClientIP(r *gin.Engine, platformHeader, originSecret string) {
	_ = r.SetTrustedProxies(nil)
	r.TrustedPlatform = resolvedIPHeader
	r.Use(func(c *gin.Context) {
		h := c.Request.Header
		if ip := resolveClientIP(h, platformHeader, originSecret); ip != "" {
			h.Set(resolvedIPHeader, ip)
		} else {
			h.Del(resolvedIPHeader)
		}
		h.Del(originSecretHeader)
	})
}

func resolveClientIP(h http.Header, platformHeader, originSecret string) string {
	if platformHeader == "" {
		return ""
	}
	hop := firstIP(h.Get(platformHeader))
	if hop != "" && originSecret != "" && subtle.ConstantTimeCompare([]byte(h.Get(originSecretHeader)), []byte(originSecret)) == 1 {
		if ip := ipBefore(strings.Join(h.Values("X-Forwarded-For"), ","), hop); ip != "" {
			return ip
		}
	}
	return hop
}

func ipBefore(list, hop string) string {
	entries := strings.Split(list, ",")
	for i := len(entries) - 1; i > 0; i-- {
		if parseIP(entries[i]) == hop {
			return parseIP(entries[i-1])
		}
	}
	return ""
}

func firstIP(list string) string {
	first, _, _ := strings.Cut(list, ",")
	return parseIP(first)
}

func parseIP(s string) string {
	ip := net.ParseIP(strings.TrimSpace(s))
	if ip == nil {
		return ""
	}
	return ip.String()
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
