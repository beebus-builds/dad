package handler

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/internal/http/middleware"
	"github.com/shramjagaran/cms-backend/pkg/response"
)

type membershipPayment struct {
	ID        string     `json:"id"`
	ReceiptNumber string `json:"receiptNumber"`
	MemberID  string     `json:"memberId"`
	Amount    float64    `json:"amount"`
	Currency  string     `json:"currency"`
	Method    string     `json:"method"`
	Reference *string    `json:"reference,omitempty"`
	Status    string     `json:"status"`
	PaidAt    time.Time  `json:"paidAt"`
	ValidFrom *time.Time `json:"validFrom,omitempty"`
	ValidUntil *time.Time `json:"validUntil,omitempty"`
	Notes     *string    `json:"notes,omitempty"`
	CreatedAt time.Time  `json:"createdAt"`
}

func (h *Handlers) ListMembershipPayments(c *gin.Context) {
	memberID := c.Param("id")
	var branchID string
	if err := h.DB.QueryRow(c.Request.Context(), `SELECT branch_id FROM members WHERE id=$1 AND deleted_at IS NULL`, memberID).Scan(&branchID); err != nil {
		response.Error(c, http.StatusNotFound, "NOT_FOUND", "Member not found")
		return
	}
	if !workplaceBranchAllowed(c, branchID) {
		response.Error(c, http.StatusForbidden, "FORBIDDEN", "You cannot access this member")
		return
	}
	rows, err := h.DB.Query(c.Request.Context(), `SELECT id,receipt_number,member_id,amount,currency,method,reference,status,paid_at,valid_from,valid_until,notes,created_at
		FROM membership_payments WHERE member_id=$1 ORDER BY paid_at DESC,created_at DESC LIMIT 100`, memberID)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not load membership payments")
		return
	}
	defer rows.Close()
	items := make([]membershipPayment, 0)
	for rows.Next() {
		var p membershipPayment
		if err := rows.Scan(&p.ID,&p.ReceiptNumber,&p.MemberID,&p.Amount,&p.Currency,&p.Method,&p.Reference,&p.Status,&p.PaidAt,&p.ValidFrom,&p.ValidUntil,&p.Notes,&p.CreatedAt); err != nil {
			response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not read membership payments")
			return
		}
		items = append(items,p)
	}
	if err := rows.Err(); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL", "Could not read membership payments")
		return
	}
	response.OK(c, items)
}

func (h *Handlers) CreateMembershipPayment(c *gin.Context) {
	memberID := c.Param("id")
	var in struct {
		Amount float64 `json:"amount"`
		Currency string `json:"currency"`
		Method string `json:"method"`
		Reference string `json:"reference"`
		PaidAt string `json:"paidAt"`
		ValidFrom string `json:"validFrom"`
		ValidUntil string `json:"validUntil"`
		Notes string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION", "Invalid payment details")
		return
	}
	if in.Amount <= 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION", "Amount must be greater than zero")
		return
	}
	in.Method = strings.ToUpper(strings.TrimSpace(in.Method))
	switch in.Method {
	case "CASH", "BANK_TRANSFER", "ESEWA", "KHALTI", "CARD", "CHEQUE", "OTHER":
	default:
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION", "Unsupported payment method")
		return
	}
	in.Currency = strings.ToUpper(strings.TrimSpace(in.Currency))
	if in.Currency == "" { in.Currency = "NPR" }
	if len(in.Currency) != 3 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION", "Currency must be a three-letter code")
		return
	}
	parseDate := func(value string) (*time.Time, error) {
		if strings.TrimSpace(value)=="" { return nil,nil }
		t,err:=time.Parse("2006-01-02",value)
		if err!=nil { return nil,err }
		return &t,nil
	}
	paidAt,err:=parseDate(in.PaidAt)
	if err!=nil { response.Error(c,422,"VALIDATION","paidAt must use YYYY-MM-DD"); return }
	validFrom,err:=parseDate(in.ValidFrom)
	if err!=nil { response.Error(c,422,"VALIDATION","validFrom must use YYYY-MM-DD"); return }
	validUntil,err:=parseDate(in.ValidUntil)
	if err!=nil { response.Error(c,422,"VALIDATION","validUntil must use YYYY-MM-DD"); return }
	if validFrom!=nil && validUntil!=nil && validUntil.Before(*validFrom) {
		response.Error(c,422,"VALIDATION","validUntil cannot be before validFrom"); return
	}
	ctx:=c.Request.Context()
	tx,err:=h.DB.Begin(ctx)
	if err!=nil { response.Error(c,500,"INTERNAL","Could not start payment transaction"); return }
	defer tx.Rollback(ctx)
	var branchID string
	if err=tx.QueryRow(ctx,`SELECT branch_id FROM members WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,memberID).Scan(&branchID);err!=nil {
		response.Error(c,404,"NOT_FOUND","Member not found"); return
	}
	if !workplaceBranchAllowed(c,branchID) {
		response.Error(c,403,"FORBIDDEN","You cannot record a payment for this member"); return
	}
	paid:=time.Now()
	if paidAt!=nil { paid=*paidAt }
	uid,_:=c.Get(middleware.CtxUserID)
	createdBy,_:=uid.(string)
	var p membershipPayment
	err=tx.QueryRow(ctx,`INSERT INTO membership_payments
		(member_id,amount,currency,method,reference,status,paid_at,valid_from,valid_until,created_by,notes)
		VALUES ($1,$2,$3,$4,NULLIF($5,''),'COMPLETED',$6,$7,$8,NULLIF($9,'')::uuid,NULLIF($10,''))
		RETURNING id,receipt_number,member_id,amount,currency,method,reference,status,paid_at,valid_from,valid_until,notes,created_at`,
		memberID,in.Amount,in.Currency,in.Method,strings.TrimSpace(in.Reference),paid,validFrom,validUntil,createdBy,strings.TrimSpace(in.Notes)).
		Scan(&p.ID,&p.MemberID,&p.Amount,&p.Currency,&p.Method,&p.Reference,&p.Status,&p.PaidAt,&p.ValidFrom,&p.ValidUntil,&p.Notes,&p.CreatedAt)
	if err!=nil { response.Error(c,500,"INTERNAL","Could not record membership payment"); return }
	if validUntil!=nil {
		if _,err=tx.Exec(ctx,`UPDATE members SET status='ACTIVE',expires_at=$2,updated_at=NOW() WHERE id=$1`,memberID,*validUntil);err!=nil {
			response.Error(c,500,"INTERNAL","Payment was not applied to membership"); return
		}
	}
	if err=tx.Commit(ctx);err!=nil { response.Error(c,500,"INTERNAL","Could not complete payment"); return }
	response.Created(c,p)
}
