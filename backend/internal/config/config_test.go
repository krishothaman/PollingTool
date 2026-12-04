package config

import (
	"strings"
	"testing"
)

func setRequired(t *testing.T) {
	t.Setenv("MONGO_URI", "mongodb://localhost:27017")
	t.Setenv("REDIS_URL", "redis://localhost:6379")
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("ORIGIN_SECRET", "")
	t.Setenv("CLIENT_IP_HEADER", "")
}

func TestProductionRequiresClientIPSettings(t *testing.T) {
	setRequired(t)
	t.Setenv("APP_ENV", "production")
	_, err := Load()
	if err == nil || !strings.Contains(err.Error(), "ORIGIN_SECRET") || !strings.Contains(err.Error(), "CLIENT_IP_HEADER") {
		t.Fatalf("err = %v, want ORIGIN_SECRET and CLIENT_IP_HEADER reported missing", err)
	}

	t.Setenv("ORIGIN_SECRET", "shared-with-vercel")
	t.Setenv("CLIENT_IP_HEADER", "CF-Connecting-IP")
	if _, err := Load(); err != nil {
		t.Fatalf("err = %v, want a complete production config to load", err)
	}
}

func TestDevelopmentAllowsEmptyClientIPSettings(t *testing.T) {
	setRequired(t)
	t.Setenv("APP_ENV", "development")
	if _, err := Load(); err != nil {
		t.Fatalf("err = %v, want local dev to load without proxy settings", err)
	}
}
