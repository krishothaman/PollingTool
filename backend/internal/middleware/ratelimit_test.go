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

func TestClientIP(t *testing.T) {
	const secret = "s3cret-from-the-proxy"
	cases := []struct {
		name           string
		platformHeader string
		originSecret   string
		headers        map[string]string
		want           string
	}{
		{
			name:    "local dev ignores every forwarded header",
			headers: map[string]string{"X-Forwarded-For": "6.6.6.6", "CF-Connecting-IP": "6.6.6.7", resolvedIPHeader: "6.6.6.8"},
			want:    "192.0.2.1",
		},
		{
			name:           "direct traffic uses the platform header",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "6.6.6.6, 203.0.113.7"},
			want:           "203.0.113.7",
		},
		{
			name:           "proxied traffic uses the entry the proxy added just before its own hop",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: secret, "X-Real-IP": "76.76.21.21", "X-Forwarded-For": "6.6.6.6, 198.51.100.9, 76.76.21.21", "CF-Connecting-IP": "76.76.21.21"},
			want:           "198.51.100.9",
		},
		{
			name:           "proxied traffic where the proxy replaced the list",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: secret, "X-Forwarded-For": "198.51.100.9, 76.76.21.21", "CF-Connecting-IP": "76.76.21.21"},
			want:           "198.51.100.9",
		},
		{
			name:           "proxied traffic ignores hops added after the proxy and fakes that repeat its IP",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: secret, "X-Forwarded-For": "6.6.6.6, 76.76.21.21, 198.51.100.9, 76.76.21.21, 10.0.0.5", "CF-Connecting-IP": "76.76.21.21"},
			want:           "198.51.100.9",
		},
		{
			name:           "proxied traffic without the proxy hop in the list falls back to the platform header",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: secret, "X-Forwarded-For": "6.6.6.6", "CF-Connecting-IP": "76.76.21.21"},
			want:           "76.76.21.21",
		},
		{
			name:           "proxied traffic with garbage before the proxy hop falls back to the platform header",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: secret, "X-Forwarded-For": "not-an-ip, 76.76.21.21", "CF-Connecting-IP": "76.76.21.21"},
			want:           "76.76.21.21",
		},
		{
			name:           "a wrong secret falls back to the platform header",
			platformHeader: "CF-Connecting-IP",
			originSecret:   secret,
			headers:        map[string]string{originSecretHeader: "guess", "X-Real-IP": "6.6.6.5", "X-Forwarded-For": "6.6.6.6", "CF-Connecting-IP": "203.0.113.7"},
			want:           "203.0.113.7",
		},
		{
			name:           "no secret configured never trusts forwarded IPs",
			platformHeader: "CF-Connecting-IP",
			headers:        map[string]string{originSecretHeader: "", "X-Forwarded-For": "6.6.6.6", "CF-Connecting-IP": "203.0.113.7"},
			want:           "203.0.113.7",
		},
		{
			name:           "garbage in the platform header falls back to the socket",
			platformHeader: "CF-Connecting-IP",
			headers:        map[string]string{"CF-Connecting-IP": "not-an-ip", resolvedIPHeader: "6.6.6.8"},
			want:           "192.0.2.1",
		},
	}

	gin.SetMode(gin.TestMode)
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := gin.New()
			TrustClientIP(r, tc.platformHeader, tc.originSecret)
			var got string
			r.GET("/", func(c *gin.Context) { got = c.ClientIP() })
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			req.RemoteAddr = "192.0.2.1:1234"
			for k, v := range tc.headers {
				req.Header.Set(k, v)
			}
			r.ServeHTTP(httptest.NewRecorder(), req)
			if got != tc.want {
				t.Fatalf("ClientIP = %q, want %q", got, tc.want)
			}
		})
	}
}
