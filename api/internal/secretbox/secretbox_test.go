package secretbox

import (
	"encoding/base64"
	"strings"
	"testing"
)

func TestRoundTrip(t *testing.T) {
	box, err := FromBase64(base64.StdEncoding.EncodeToString(make([]byte, 32)))
	if err != nil {
		t.Fatal(err)
	}
	sealed := box.Seal("sk-secret")
	if strings.Contains(string(sealed), "sk-secret") {
		t.Fatal("plaintext visible in sealed output")
	}
	got, err := box.Open(sealed)
	if err != nil || got != "sk-secret" {
		t.Fatalf("Open = %q, %v", got, err)
	}
	sealed[len(sealed)-1] ^= 1
	if _, err := box.Open(sealed); err == nil {
		t.Fatal("tampered ciphertext opened")
	}
}

func TestInvalidKey(t *testing.T) {
	for _, k := range []string{"", "not base64!", base64.StdEncoding.EncodeToString(make([]byte, 16))} {
		if _, err := FromBase64(k); err != ErrInvalidKey {
			t.Errorf("FromBase64(%q) err = %v", k, err)
		}
	}
}
