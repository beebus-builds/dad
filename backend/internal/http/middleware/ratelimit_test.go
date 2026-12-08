package middleware

import (
	"fmt"
	"math"
	"testing"
	"time"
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

func TestRateLimiterUsesConfiguredWindow(t *testing.T) {
	limiter := NewRateLimiterWithWindow(10, 10*time.Second)
	if math.Abs(float64(limiter.r)-1.0) > 0.000001 {
		t.Fatalf("rate = %v requests/second, want 1", limiter.r)
	}
	if limiter.burst != 10 {
		t.Fatalf("burst = %d, want 10", limiter.burst)
	}
}
