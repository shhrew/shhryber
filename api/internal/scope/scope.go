package scope

import (
	"errors"
	"net/netip"
	"net/url"
	"strings"
	"unicode/utf8"
)

const (
	TypeURL      = "url"
	TypeWildcard = "wildcard"
	TypeIP       = "ip"
	TypeCIDR     = "cidr"
	TypeOther    = "other"
)

const (
	maxAssetLen = 500
	maxNotesLen = 10_000
)

type Item struct {
	Asset   string
	Type    string
	InScope bool
	Notes   string
}

func Classify(asset string) string {
	switch {
	case strings.ContainsAny(asset, " \t\r\n"):
		return TypeOther
	case isAddr(asset):
		return TypeIP
	case isPrefix(asset):
		return TypeCIDR
	case strings.Contains(asset, "*"):
		return TypeWildcard
	case isURL(asset):
		return TypeURL
	}
	return TypeOther
}

func NewItem(asset string, inScope bool, notes string) (Item, error) {
	asset = strings.TrimSpace(asset)
	notes = strings.TrimSpace(notes)
	if n := utf8.RuneCountInString(asset); n < 1 || n > maxAssetLen {
		return Item{}, errors.New("asset must be between 1 and 500 characters")
	}
	if utf8.RuneCountInString(notes) > maxNotesLen {
		return Item{}, errors.New("notes must be at most 10000 characters")
	}
	return Item{Asset: asset, Type: Classify(asset), InScope: inScope, Notes: notes}, nil
}

func isAddr(s string) bool {
	_, err := netip.ParseAddr(s)
	return err == nil
}

func isPrefix(s string) bool {
	_, err := netip.ParsePrefix(s)
	return err == nil
}

func isURL(s string) bool {
	if !strings.Contains(s, "://") {
		s = "http://" + s
	}
	u, err := url.Parse(s)
	if err != nil {
		return false
	}
	host := u.Hostname()
	if isAddr(host) {
		return true
	}
	if !strings.Contains(host, ".") {
		return false
	}
	for _, r := range host {
		if !(r == '.' || r == '-' || r == '_' || r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9') {
			return false
		}
	}
	return true
}
