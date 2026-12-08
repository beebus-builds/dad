package middleware

import (
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/pkg/response"
	"golang.org/x/time/rate"
)

type ipLimiter struct {
	lim  *rate.Limiter
	last time.Time
}

const maxTrackedVisitors = 10000

type RateLimiter struct {
	mu       sync.Mutex
	visitors map[string]*ipLimiter
	fallback *rate.Limiter
	r        rate.Limit
	burst    int
}

func NewRateLimiter(perMinute int) *RateLimiter {
	return NewRateLimiterWithWindow(perMinute, time.Minute)
}

func NewRateLimiterWithWindow(requests int, window time.Duration) *RateLimiter {
	if window <= 0 { window = time.Minute }
	if requests <= 0 { requests = 1 }
	perSecond := rate.Limit(float64(requests) / window.Seconds())
	return &RateLimiter{
		visitors: make(map[string]*ipLimiter),
		fallback: rate.NewLimiter(perSecond, requests),
		r:        perSecond,
		burst:    requests,
	}
}

func (l *RateLimiter) get(ip string) *rate.Limiter {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	if v, ok := l.visitors[ip]; ok {
		if now.Sub(v.last) > 10*time.Minute {
			v = &ipLimiter{lim: rate.NewLimiter(l.r, l.burst)}
			l.visitors[ip] = v
		}
		v.last = now
		return v.lim
	}

	// Expire inactive entries before accepting a new client. This keeps the
	// in-memory IP table bounded even if requests arrive from many unique IPs.
	if len(l.visitors) >= maxTrackedVisitors {
		for key, visitor := range l.visitors {
			if now.Sub(visitor.last) > 10*time.Minute {
				delete(l.visitors, key)
			}
		}
	}
	if len(l.visitors) >= maxTrackedVisitors {
		// Unknown clients share a conservative overflow bucket rather than
		// allowing unbounded memory growth from spoofed/rotating source IPs.
		return l.fallback
	}

	v := &ipLimiter{lim: rate.NewLimiter(l.r, l.burst), last: now}
	l.visitors[ip] = v
	return v.lim
}

func (l *RateLimiter) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		lim := l.get(c.ClientIP())
		if !lim.Allow() {
			response.Error(c, 429, "RATE_LIMIT", "too many requests")
			return
		}
		c.Next()
	}
}
