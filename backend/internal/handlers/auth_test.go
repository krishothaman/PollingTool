package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"github.com/krishothaman/PollingTool/backend/internal/validation"
)

func loginKeyFor(t *testing.T, body string) (string, *gin.Context) {
	t.Helper()
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = httptest.NewRequest(http.MethodPost, "/api/auth/login", strings.NewReader(body))
	return LoginAccountKey(c), c
}

func TestLoginAccountKey(t *testing.T) {
	a, _ := loginKeyFor(t, `{"email":"  Ana@Example.com ","password":"x"}`)
	b, _ := loginKeyFor(t, `{"email":"ana@example.com","password":"y"}`)
	other, _ := loginKeyFor(t, `{"email":"bo@example.com","password":"x"}`)
	bad, _ := loginKeyFor(t, `not json`)

	if a == "" || a != b {
		t.Fatalf("same account must share a key: %q vs %q", a, b)
	}
	if a == other {
		t.Fatal("different accounts must not share a key")
	}
	if strings.Contains(a, "example") {
		t.Fatalf("key must not contain the email: %q", a)
	}
	if bad == "" || bad == a {
		t.Fatalf("unreadable bodies get their own key, got %q", bad)
	}
}

func TestLoginAccountKeyLeavesBodyForHandler(t *testing.T) {
	_, c := loginKeyFor(t, `{"email":"ana@example.com","password":"secret1"}`)
	var req validation.LoginRequest
	if err := validation.Bind(c, &req); err != nil {
		t.Fatalf("handler could not read body after key: %v", err)
	}
	if req.Email != "ana@example.com" || req.Password != "secret1" {
		t.Fatalf("body changed: %+v", req)
	}
}
