package auth

import (
	"errors"
	"testing"
)

func TestSetupTokenIsSingleUse(t *testing.T) {
	s := &SetupToken{}
	noop := func() error { return nil }

	if ok, _ := s.Use("", noop); ok {
		t.Fatal("empty token accepted before Ensure")
	}
	if err := s.Ensure(); err != nil {
		t.Fatal(err)
	}
	token := s.token
	if err := s.Ensure(); err != nil || s.token != token {
		t.Fatal("Ensure replaced an active token")
	}

	if ok, _ := s.Use("wrong", noop); ok {
		t.Fatal("wrong token accepted")
	}
	if ok, _ := s.Use(token, func() error { return errors.New("db down") }); !ok {
		t.Fatal("valid token rejected")
	}
	// A failed attempt must not burn the token.
	if ok, err := s.Use(token, noop); !ok || err != nil {
		t.Fatalf("retry after failure: ok=%v err=%v", ok, err)
	}
	if ok, _ := s.Use(token, noop); ok {
		t.Fatal("token reused")
	}

}

func TestPasswords(t *testing.T) {
	hash, err := HashPassword("correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if !CheckPassword(hash, "correct horse") || CheckPassword(hash, "wrong") || CheckPassword("", "anything") {
		t.Fatal("CheckPassword gave wrong result")
	}
}

func TestValidateCredentials(t *testing.T) {
	cases := []struct {
		user, pass string
		want       error
	}{
		{"alice", "password1", nil},
		{"al", "password1", ErrInvalidUsername},
		{"al ice", "password1", ErrInvalidUsername},
		{"alice", "short", ErrInvalidPassword},
		{"alice", string(make([]byte, 73)), ErrInvalidPassword},
	}
	for _, c := range cases {
		if got := ValidateCredentials(c.user, c.pass); got != c.want {
			t.Errorf("ValidateCredentials(%q, len %d) = %v, want %v", c.user, len(c.pass), got, c.want)
		}
	}
}
