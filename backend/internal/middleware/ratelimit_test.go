package middleware

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/krishothaman/PollingTool/backend/internal/testutil"
)

func TestRateLimitHealsKeyWithoutExpiry(t *testing.T) {
	ctx := context.Background()
	rdb := testutil.Redis(t)
	name := fmt.Sprintf("test%d", time.Now().UnixNano())
	key := "rl:" + name + ":192.0.2.1"
	t.Cleanup(func() { rdb.Del(ctx, key) })
	if err := rdb.Set(ctx, key, 50, 0).Err(); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/", RateLimit(rdb, name, 10, time.Minute), func(c *gin.Context) { c.Status(http.StatusOK) })
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "192.0.2.1:1234"
	r.ServeHTTP(httptest.NewRecorder(), req)

	ttl, err := rdb.TTL(ctx, key).Result()
	if err != nil || ttl <= 0 {
		t.Fatalf("a counter that lost its expiry must get one back, ttl=%v err=%v", ttl, err)
	}
}

func TestClientIPIgnoresSpoofedForwardedFor(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	TrustClientIP(r, "")
	var got string
	r.GET("/", func(c *gin.Context) { got = c.ClientIP() })
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "192.0.2.1:1234"
	req.Header.Set("X-Forwarded-For", "6.6.6.6")
	r.ServeHTTP(httptest.NewRecorder(), req)
	if got != "192.0.2.1" {
		t.Fatalf("ClientIP = %q, want the socket address", got)
	}

	r2 := gin.New()
	TrustClientIP(r2, "True-Client-IP")
	r2.GET("/", func(c *gin.Context) { got = c.ClientIP() })
	req.Header.Set("True-Client-IP", "203.0.113.7")
	r2.ServeHTTP(httptest.NewRecorder(), req)
	if got != "203.0.113.7" {
		t.Fatalf("ClientIP = %q, want the platform header", got)
	}
}
