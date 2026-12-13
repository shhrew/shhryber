package services

import (
	"slices"
	"strings"
	"testing"
)

func TestCleanTask(t *testing.T) {
	got, err := cleanTask(TaskInput{
		Name:          "  Recon ",
		Objective:     " find IDORs ",
		InitialAssets: []string{" api.example.com", "", "API.example.com", "*.example.com"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Recon" || got.Objective != "find IDORs" {
		t.Errorf("not trimmed: %+v", got)
	}
	if want := []string{"api.example.com", "*.example.com"}; !slices.Equal(got.InitialAssets, want) {
		t.Errorf("assets = %q, want %q", got.InitialAssets, want)
	}

	valid := TaskInput{Name: "a", Objective: "b", InitialAssets: []string{"example.com"}}
	invalid := map[string]func(*TaskInput){
		"blank name":      func(in *TaskInput) { in.Name = " " },
		"long name":       func(in *TaskInput) { in.Name = strings.Repeat("a", 101) },
		"blank objective": func(in *TaskInput) { in.Objective = "" },
		"no assets":       func(in *TaskInput) { in.InitialAssets = []string{" "} },
		"too many assets": func(in *TaskInput) {
			in.InitialAssets = nil
			for i := range 51 {
				in.InitialAssets = append(in.InitialAssets, strings.Repeat("a", i+1)+".com")
			}
		},
	}
	for name, mutate := range invalid {
		in := valid
		mutate(&in)
		if _, err := cleanTask(in); err == nil {
			t.Errorf("%s: want error", name)
		}
	}
}
