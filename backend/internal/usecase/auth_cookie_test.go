package usecase

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/shramjagaran/cms-backend/internal/domain/entity"
)

func TestAuthResultDoesNotExposeTokensInJSON(t *testing.T) {
	result := AuthResult{
		User:         &entity.User{},
		AccessToken:  "access-secret",
		RefreshToken: "refresh-secret",
	}
	encoded, err := json.Marshal(result)
	if err != nil {
		t.Fatalf("marshal auth result: %v", err)
	}
	body := string(encoded)
	if strings.Contains(body, "access-secret") || strings.Contains(body, "refresh-secret") {
		t.Fatalf("auth response exposed token material: %s", body)
	}
	if !strings.Contains(body, "\"user\"") {
		t.Fatalf("auth response is missing user: %s", body)
	}
}
