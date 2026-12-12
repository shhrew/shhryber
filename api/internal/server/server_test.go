package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestRoutesRequireAuthUnlessPublic(t *testing.T) {
	// Unreachable database: public routes fail with 5xx instead of 401, no DB needed.
	pool, err := pgxpool.New(context.Background(), "postgres://u:p@127.0.0.1:1/db?connect_timeout=1")
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	h := New(pool).Routes()

	cases := []struct {
		method, path string
		public       bool
	}{
		{"GET", "/api/health", true},
		{"GET", "/api/auth/setup", true},
		{"POST", "/api/auth/setup", true},
		{"POST", "/api/auth/login", true},
		{"GET", "/api/platforms", false},
		{"POST", "/api/platforms/1/programs", false},
		{"GET", "/api/auth/me", false},
		{"POST", "/api/auth/logout", false},
		{"GET", "/api/does-not-exist", false},
	}
	for _, c := range cases {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(c.method, c.path, nil))
		if got := rec.Code == http.StatusUnauthorized; got == c.public {
			t.Errorf("%s %s: status %d, public=%v", c.method, c.path, rec.Code, c.public)
		}
	}
}
