package handler

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/internal/http/middleware"
	"github.com/shramjagaran/cms-backend/pkg/response"
)

type membershipAttentionItem struct {
	ID              string     `json:"id"`
	FullName        string     `json:"fullName"`
	MembershipNumber string    `json:"membershipNumber"`
	Phone           string     `json:"phone"`
	BranchName      string     `json:"branchName"`
	Tier            string     `json:"tier"`
	Status          string     `json:"status"`
	ExpiresAt       *time.Time `json:"expiresAt,omitempty"`
	Category        string     `json:"category"`
}

type membershipDuesOverview struct {
	TotalMembers       int64                    `json:"totalMembers"`
	ActiveMembers      int64                    `json:"activeMembers"`
	ExpiredMembers     int64                    `json:"expiredMembers"`
	ExpiringSoon       int64                    `json:"expiringSoon"`
	NoPaymentHistory   int64                    `json:"noPaymentHistory"`
	CollectedThisMonth float64                  `json:"collectedThisMonth"`
	CollectedTotal     float64                  `json:"collectedTotal"`
	Attention          []membershipAttentionItem `json:"attention"`
}

func (h *Handlers) MembershipDuesOverview(c *gin.Context) {
	var branchIDs []string
	switch c.GetString(middleware.CtxRole) {
	case "BRANCH_ADMIN":
		value, ok := c.Get(middleware.CtxScopeBranchID)
		id, valid := value.(string)
		if !ok || !valid || id == "" {
			response.Error(c, http.StatusForbidden, "FORBIDDEN", "No branch scope is available")
			return
		}
		branchIDs = []string{id}
	case "PROVINCE_ADMIN", "DISTRICT_ADMIN":
		value, ok := c.Get(middleware.CtxScopeBranchIDs)
		ids, valid := value.([]string)
		if !ok || !valid || len(ids) == 0 {
			response.Error(c, http.StatusForbidden, "FORBIDDEN", "No branch scope is available")
			return
		}
		branchIDs = ids
	}

	ctx := c.Request.Context()
	var out membershipDuesOverview
	err := h.DB.QueryRow(ctx, `
		WITH scoped_members AS (
			SELECT m.id, m.status, m.tier, m.expires_at, m.branch_id
			FROM members m
			WHERE m.deleted_at IS NULL
			  AND ($1::uuid[] IS NULL OR m.branch_id = ANY($1::uuid[]))
		)
		SELECT
			COUNT(*),
			COUNT(*) FILTER (WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at::date >= CURRENT_DATE)),
			COUNT(*) FILTER (WHERE status = 'EXPIRED' OR (expires_at IS NOT NULL AND expires_at::date < CURRENT_DATE)),
			COUNT(*) FILTER (WHERE status <> 'EXPIRED' AND expires_at::date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30),
			COUNT(*) FILTER (WHERE tier = 'STANDARD' AND NOT EXISTS (
				SELECT 1 FROM membership_payments p
				WHERE p.member_id = scoped_members.id AND p.status = 'COMPLETED'
			)),
			COALESCE((SELECT SUM(p.amount) FROM membership_payments p JOIN scoped_members sm ON sm.id = p.member_id
				WHERE p.status = 'COMPLETED' AND p.currency = 'NPR' AND p.paid_at >= date_trunc('month', NOW())), 0),
			COALESCE((SELECT SUM(p.amount) FROM membership_payments p JOIN scoped_members sm ON sm.id = p.member_id
				WHERE p.status = 'COMPLETED' AND p.currency = 'NPR'), 0)
		FROM scoped_members
	`, branchIDs).Scan(
		&out.TotalMembers, &out.ActiveMembers, &out.ExpiredMembers, &out.ExpiringSoon,
		&out.NoPaymentHistory, &out.CollectedThisMonth, &out.CollectedTotal,
	)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not load membership dues overview")
		return
	}

	rows, err := h.DB.Query(ctx, `
		SELECT m.id, m.full_name, m.membership_number, m.phone, COALESCE(b.name, ''),
			m.tier, m.status, m.expires_at,
			CASE
				WHEN m.status = 'EXPIRED' OR (m.expires_at IS NOT NULL AND m.expires_at::date < CURRENT_DATE) THEN 'EXPIRED'
				WHEN m.expires_at::date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30 THEN 'EXPIRING'
				ELSE 'NO_PAYMENT'
			END AS category
		FROM members m
		LEFT JOIN branches b ON b.id = m.branch_id
		WHERE m.deleted_at IS NULL
		  AND ($1::uuid[] IS NULL OR m.branch_id = ANY($1::uuid[]))
		  AND (
			m.status = 'EXPIRED'
			OR (m.expires_at IS NOT NULL AND m.expires_at::date <= CURRENT_DATE + 30)
			OR (m.tier = 'STANDARD' AND NOT EXISTS (
				SELECT 1 FROM membership_payments p
				WHERE p.member_id = m.id AND p.status = 'COMPLETED'
			))
		  )
		ORDER BY
			CASE WHEN m.status = 'EXPIRED' OR (m.expires_at IS NOT NULL AND m.expires_at::date < CURRENT_DATE) THEN 0
			     WHEN m.expires_at IS NOT NULL THEN 1 ELSE 2 END,
			m.expires_at ASC NULLS LAST, m.full_name ASC
		LIMIT 100
	`, branchIDs)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not load membership follow-ups")
		return
	}
	defer rows.Close()
	out.Attention = make([]membershipAttentionItem, 0)
	for rows.Next() {
		var item membershipAttentionItem
		if err := rows.Scan(&item.ID, &item.FullName, &item.MembershipNumber, &item.Phone,
			&item.BranchName, &item.Tier, &item.Status, &item.ExpiresAt, &item.Category); err != nil {
			response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not read membership follow-ups")
			return
		}
		out.Attention = append(out.Attention, item)
	}
	if err := rows.Err(); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not read membership follow-ups")
		return
	}
	response.OK(c, out)
}
