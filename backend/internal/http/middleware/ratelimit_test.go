package middleware

import (
	"fmt"
	"testing"
)

func TestRateLimiterBoundsTrackedVisitors(t *testing.T) {
	limiter := NewRateLimiter(100)
	for i := 0; i < maxTrackedVisitors+25; i++ {
		limiter.get(fmt.Sprintf("192.0.2.%d", i))
	}
	if got := len(limiter.visitors); got > maxTrackedVisitors {
		t.Fatalf("tracked visitors = %d, want at most %d", got, maxTrackedVisitors)
	}
	if got := limiter.get("overflow-client"); got != limiter.fallback {
		t.Fatal("overflow clients should use the shared fallback limiter")
	}
}
