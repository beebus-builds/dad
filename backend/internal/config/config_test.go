package config

import (
	"reflect"
	"testing"
)

func TestSplitCSV(t *testing.T) {
	tests := []struct {
		name string
		input string
		want []string
	}{
		{name: "trims whitespace", input: "https://one.example, https://two.example ,https://three.example", want: []string{"https://one.example", "https://two.example", "https://three.example"}},
		{name: "ignores empty entries", input: " https://one.example,, ,https://two.example,", want: []string{"https://one.example", "https://two.example"}},
		{name: "blank input", input: "  ", want: nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := splitCSV(tt.input); !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("splitCSV(%q) = %#v, want %#v", tt.input, got, tt.want)
			}
		})
	}
}
