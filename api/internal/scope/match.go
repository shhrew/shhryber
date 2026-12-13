package scope

import (
	"net"
	"net/netip"
	"regexp"
	"strings"
)

type Status string

const (
	StatusInScope    Status = "in_scope"
	StatusOutOfScope Status = "out_of_scope"
	// Unlisted assets are not covered by the scope and need approval before use.
	StatusUnlisted Status = "unlisted"
)

func Check(items []Item, target string) (Status, int) {
	t := parseTarget(target)
	for i, item := range items {
		if !strings.EqualFold(strings.TrimSpace(item.Asset), t.raw) {
			continue
		}
		if item.InScope {
			return StatusInScope, i
		}
		return StatusOutOfScope, i
	}
	match := -1
	for i, item := range items {
		if !covers(item, t) {
			continue
		}
		if !item.InScope {
			return StatusOutOfScope, i
		}
		if match < 0 {
			match = i
		}
	}
	if match < 0 {
		return StatusUnlisted, -1
	}
	return StatusInScope, match
}

type target struct {
	raw    string
	host   string
	path   string
	prefix netip.Prefix
}

func parseTarget(s string) target {
	t := target{raw: strings.ToLower(strings.TrimSpace(s))}
	if p, err := netip.ParsePrefix(t.raw); err == nil {
		t.prefix = p.Masked()
		return t
	}
	host := t.raw
	if _, rest, ok := strings.Cut(host, "://"); ok {
		host = rest
	}
	if i := strings.IndexAny(host, "/?#"); i >= 0 {
		host, t.path = host[:i], host[i:]
		t.path, _, _ = strings.Cut(t.path, "?")
		t.path, _, _ = strings.Cut(t.path, "#")
	}
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	t.host = strings.TrimSuffix(strings.Trim(host, "[]"), ".")
	if a, err := netip.ParseAddr(t.host); err == nil {
		t.prefix = netip.PrefixFrom(a, a.BitLen())
	}
	return t
}

func covers(item Item, t target) bool {
	s := parseTarget(item.Asset)
	switch item.Type {
	case TypeIP, TypeCIDR:
		return s.prefix.IsValid() && t.prefix.IsValid() &&
			s.prefix.Bits() <= t.prefix.Bits() && s.prefix.Contains(t.prefix.Addr())
	case TypeURL:
		if s.prefix.IsValid() && t.prefix.IsValid() {
			return s.prefix == t.prefix && pathCovers(s.path, t.path)
		}
		return t.host != "" && s.host == t.host && pathCovers(s.path, t.path)
	case TypeWildcard:
		return t.host != "" && glob(s.host).MatchString(t.host) &&
			pathCovers(strings.TrimRight(s.path, "*"), t.path)
	}
	return false
}

func glob(pattern string) *regexp.Regexp {
	return regexp.MustCompile("^" + strings.ReplaceAll(regexp.QuoteMeta(pattern), `\*`, ".*") + "$")
}

func pathCovers(scopePath, path string) bool {
	scopePath = strings.TrimRight(scopePath, "/")
	return scopePath == "" || path == scopePath || strings.HasPrefix(path, scopePath+"/")
}
