package scope

import (
	"strings"
	"testing"
)

func TestClassify(t *testing.T) {
	cases := map[string]string{
		"uber.com":                  TypeURL,
		"https://assets.uber.com":   TypeURL,
		"api.example.com:8443/v1":   TypeURL,
		"http://10.0.0.1:8080/":     TypeURL,
		"*.uber.com":                TypeWildcard,
		"*ubereats.com":             TypeWildcard,
		"scaledsolutions*.uber.com": TypeWildcard,
		"10.0.0.1":                  TypeIP,
		"2001:db8::1":               TypeIP,
		"10.0.0.0/24":               TypeCIDR,
		"2001:db8::/32":             TypeCIDR,
		"Fraud Reports":             TypeOther,
		"localhost":                 TypeOther,
		"com_uber_app":              TypeOther,
	}
	for asset, want := range cases {
		if got := Classify(asset); got != want {
			t.Errorf("Classify(%q) = %q, want %q", asset, got, want)
		}
	}
}

func TestNewItemValidates(t *testing.T) {
	if _, err := NewItem("  ", true, ""); err == nil {
		t.Error("blank asset: want error")
	}
	if _, err := NewItem(strings.Repeat("a", 501), true, ""); err == nil {
		t.Error("long asset: want error")
	}
	item, err := NewItem("  *.example.com ", false, "  no dos ")
	if err != nil {
		t.Fatal(err)
	}
	want := Item{Asset: "*.example.com", Type: TypeWildcard, InScope: false, Notes: "no dos"}
	if item != want {
		t.Errorf("got %+v, want %+v", item, want)
	}
}

const hackerOneCSV = "\ufeffidentifier,asset_type,instruction,eligible_for_bounty,eligible_for_submission,availability_requirement,confidentiality_requirement,integrity_requirement,max_severity,system_tags,created_at,updated_at\n" +
	`*.uberscoot.us,URL,This asset is not eligible.,false,false,,,,critical,,2021-12-21 22:53:42 UTC,2023-01-24 12:29:18 UTC
uber.com,URL,"",true,true,,,,critical,,2023-03-14 17:20:09 UTC,2026-05-06 16:51:49 UTC
Recon Data,OTHER,"Uber provides endpoints:

https://example.com/ListDomains",true,true,,,,none,,2023-03-14 17:20:09 UTC,2023-03-14 17:20:09 UTC
*.uberinternal.com,OTHER,,true,true,,,,none,,2023-03-14 17:20:09 UTC,2023-03-14 17:20:09 UTC
com.ubercab,GOOGLE_PLAY_APP_ID,,true,true,,,,critical,,2023-03-14 17:20:09 UTC,2023-03-14 17:20:09 UTC
,URL,,true,true,,,,critical,,,
`

func TestParseHackerOne(t *testing.T) {
	items, err := Formats["hackerone"](strings.NewReader(hackerOneCSV))
	if err != nil {
		t.Fatal(err)
	}
	want := []Item{
		{Asset: "*.uberscoot.us", Type: TypeWildcard, InScope: false, Notes: "This asset is not eligible."},
		{Asset: "uber.com", Type: TypeURL, InScope: true},
		{Asset: "Recon Data", Type: TypeOther, InScope: true, Notes: "Uber provides endpoints:\n\nhttps://example.com/ListDomains"},
		{Asset: "*.uberinternal.com", Type: TypeWildcard, InScope: true},
		{Asset: "com.ubercab", Type: TypeOther, InScope: true},
	}
	if len(items) != len(want) {
		t.Fatalf("got %d items, want %d: %+v", len(items), len(want), items)
	}
	for i := range want {
		if items[i] != want[i] {
			t.Errorf("item %d = %+v, want %+v", i, items[i], want[i])
		}
	}
}

func TestParseHackerOneRejectsOtherFiles(t *testing.T) {
	_, err := Formats["hackerone"](strings.NewReader("name,url\nfoo,https://foo.com\n"))
	if err == nil || !strings.Contains(err.Error(), "not a HackerOne scope export") {
		t.Errorf("got %v, want missing column error", err)
	}
}
