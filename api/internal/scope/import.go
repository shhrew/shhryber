package scope

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"strings"
)

type Format func(io.Reader) ([]Item, error)

var Formats = map[string]Format{
	"hackerone": parseHackerOne,
}

var hackerOneNetworkTypes = map[string]bool{
	"URL": true, "WILDCARD": true, "DOMAIN": true, "CIDR": true, "IP_ADDRESS": true, "API": true, "OTHER": true,
}

func parseHackerOne(r io.Reader) ([]Item, error) {
	cr := csv.NewReader(r)
	cr.FieldsPerRecord = -1
	header, err := cr.Read()
	if err != nil {
		return nil, fmt.Errorf("could not read CSV header: %w", err)
	}
	cols := map[string]int{}
	for i, name := range header {
		cols[strings.TrimSpace(strings.TrimPrefix(name, "\ufeff"))] = i
	}
	for _, name := range []string{"identifier", "asset_type", "eligible_for_submission"} {
		if _, ok := cols[name]; !ok {
			return nil, fmt.Errorf("not a HackerOne scope export: missing %q column", name)
		}
	}
	field := func(rec []string, name string) string {
		if i, ok := cols[name]; ok && i < len(rec) {
			return strings.TrimSpace(rec[i])
		}
		return ""
	}

	var items []Item
	for {
		rec, err := cr.Read()
		if errors.Is(err, io.EOF) {
			return items, nil
		}
		if err != nil {
			return nil, fmt.Errorf("invalid CSV: %w", err)
		}
		line, _ := cr.FieldPos(0)
		if field(rec, "identifier") == "" {
			continue
		}
		item, err := NewItem(field(rec, "identifier"), strings.EqualFold(field(rec, "eligible_for_submission"), "true"), field(rec, "instruction"))
		if err != nil {
			return nil, fmt.Errorf("line %d: %w", line, err)
		}
		if !hackerOneNetworkTypes[strings.ToUpper(field(rec, "asset_type"))] {
			item.Type = TypeOther
		}
		items = append(items, item)
	}
}
