package auth

import (
	"testing"
	"time"
)

const testSecret = "test-secret-that-is-at-least-32-characters"

func TestIssueAndParse(t *testing.T) {
	m := NewTokenManager(testSecret, time.Hour)
	token, err := m.Issue("user123")
	if err != nil {
		t.Fatal(err)
	}
	got, err := m.Parse(token)
	if err != nil || got != "user123" {
		t.Fatalf("got %q, %v; want user123", got, err)
	}
}

func TestParseRejectsWrongSecret(t *testing.T) {
	token, _ := NewTokenManager(testSecret, time.Hour).Issue("user123")
	other := NewTokenManager("a-completely-different-secret-value-here", time.Hour)
	if _, err := other.Parse(token); err == nil {
		t.Fatal("expected error for token signed with another secret")
	}
}

func TestParseRejectsExpired(t *testing.T) {
	m := NewTokenManager(testSecret, -time.Minute)
	token, _ := m.Issue("user123")
	if _, err := m.Parse(token); err == nil {
		t.Fatal("expected error for expired token")
	}
}

func TestParseRejectsTampered(t *testing.T) {
	m := NewTokenManager(testSecret, time.Hour)
	token, _ := m.Issue("user123")
	tampered := token[:len(token)-2] + "xx"
	if _, err := m.Parse(tampered); err == nil {
		t.Fatal("expected error for tampered token")
	}
}

func TestPasswordHashing(t *testing.T) {
	hash, err := HashPassword("correct horse battery")
	if err != nil {
		t.Fatal(err)
	}
	if !CheckPassword(hash, "correct horse battery") {
		t.Fatal("correct password rejected")
	}
	if CheckPassword(hash, "wrong password") {
		t.Fatal("wrong password accepted")
	}
}
