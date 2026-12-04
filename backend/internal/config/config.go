package config

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	MongoURI       string
	MongoDB        string
	RedisURL       string
	JWTSecret      string
	FrontendOrigin string
	ClientIPHeader string
	OriginSecret   string
	Env            string
}

func (c Config) IsProduction() bool { return c.Env == "production" }

func Load() (Config, error) {
	_ = godotenv.Load()

	cfg := Config{
		Port:           getOrDefault("PORT", "8080"),
		MongoURI:       os.Getenv("MONGO_URI"),
		MongoDB:        getOrDefault("MONGO_DB", "pollingtool"),
		RedisURL:       os.Getenv("REDIS_URL"),
		JWTSecret:      os.Getenv("JWT_SECRET"),
		FrontendOrigin: getOrDefault("FRONTEND_ORIGIN", "http://localhost:5173"),
		ClientIPHeader: os.Getenv("CLIENT_IP_HEADER"),
		OriginSecret:   os.Getenv("ORIGIN_SECRET"),
		Env:            getOrDefault("APP_ENV", "development"),
	}

	var missing []string
	if cfg.MongoURI == "" {
		missing = append(missing, "MONGO_URI")
	}
	if cfg.RedisURL == "" {
		missing = append(missing, "REDIS_URL")
	}
	if cfg.JWTSecret == "" {
		missing = append(missing, "JWT_SECRET")
	}
	if cfg.IsProduction() {
		if cfg.OriginSecret == "" {
			missing = append(missing, "ORIGIN_SECRET")
		}
		if cfg.ClientIPHeader == "" {
			missing = append(missing, "CLIENT_IP_HEADER")
		}
	}
	if len(missing) > 0 {
		return Config{}, fmt.Errorf("missing required env vars: %s", strings.Join(missing, ", "))
	}

	if len(cfg.JWTSecret) < 32 {
		return Config{}, errors.New("JWT_SECRET must be at least 32 characters")
	}

	return cfg, nil
}

func getOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
