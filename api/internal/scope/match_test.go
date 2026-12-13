package scope

import "testing"

func items(t *testing.T, in map[string]bool) []Item {
	t.Helper()
	var out []Item
	for asset, inScope := range in {
		item, err := NewItem(asset, inScope, "")
		if err != nil {
			t.Fatal(err)
		}
		out = append(out, item)
	}
	return out
}

func TestCheck(t *testing.T) {
	scope := items(t, map[string]bool{
		"*.example.com":              true,
		"admin.example.com":          false,
		"*.internal.example.com":     false,
		"vpn.internal.example.com":   true,
		"https://shop.test.org/app":  true,
		"api-*.test.org":             true,
		"10.0.0.0/24":                true,
		"10.0.0.13":                  false,
		"192.168.1.1":                true,
		"2001:db8::/32":              true,
		"Fraud Reports":              true,
		"https://*.cdn.net/public/*": true,
	})
	cases := map[string]Status{
		"*.example.com":                  StatusInScope,
		"api.example.com":                StatusInScope,
		"https://a.b.example.com:8443/x": StatusInScope,
		"API.Example.com.":               StatusInScope,
		"*.api.example.com":              StatusInScope,
		"example.com":                    StatusUnlisted, // *. does not cover the apex
		"admin.example.com":              StatusOutOfScope,
		"https://admin.example.com/":     StatusOutOfScope,
		"db.internal.example.com":        StatusOutOfScope,
		"vpn.internal.example.com":       StatusInScope, // exact listing beats the exclusion
		"shop.test.org/app/cart":         StatusInScope,
		"shop.test.org/application":      StatusUnlisted,
		"shop.test.org":                  StatusUnlisted,
		"api-v2.test.org":                StatusInScope,
		"www.test.org":                   StatusUnlisted,
		"10.0.0.5":                       StatusInScope,
		"http://10.0.0.5:8080/admin":     StatusInScope,
		"10.0.0.0/28":                    StatusInScope,
		"10.0.0.0/16":                    StatusUnlisted,
		"10.0.0.13":                      StatusOutOfScope,
		"10.0.1.1":                       StatusUnlisted,
		"https://192.168.1.1/":           StatusInScope,
		"2001:db8::1":                    StatusInScope,
		"fraud reports":                  StatusInScope,
		"Fraud":                          StatusUnlisted,
		"img.cdn.net/public/a.png":       StatusInScope,
		"img.cdn.net/private":            StatusUnlisted,
		"evil-example.com":               StatusUnlisted,
	}
	for asset, want := range cases {
		got, i := Check(scope, asset)
		if got != want {
			t.Errorf("Check(%q) = %s, want %s", asset, got, want)
		}
		if (i < 0) != (got == StatusUnlisted) {
			t.Errorf("Check(%q) matched index %d with status %s", asset, i, got)
		}
	}
}

func TestCheckEmptyScope(t *testing.T) {
	if got, i := Check(nil, "example.com"); got != StatusUnlisted || i != -1 {
		t.Errorf("got %s, %d", got, i)
	}
}
