package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/shramjagaran/cms-backend/internal/domain/entity"
	"github.com/shramjagaran/cms-backend/internal/domain/repository"
	"github.com/shramjagaran/cms-backend/pkg/apperror"
)

type publicEventRegRepo struct{ pool *pgxpool.Pool }

func NewPublicEventRegistrationRepository(p *pgxpool.Pool) repository.PublicEventRegistrationRepository {
	return &publicEventRegRepo{pool: p}
}

func (r *publicEventRegRepo) Create(ctx context.Context, reg *entity.PublicEventRegistration) error {
	const q = `INSERT INTO public_event_registrations (event_id,full_name,email,phone,status)
		VALUES ($1,$2,$3,$4,$5) RETURNING id,registered_at`
	return r.pool.QueryRow(ctx, q, reg.EventID, reg.FullName, reg.Email, reg.Phone, reg.Status).
		Scan(&reg.ID, &reg.RegisteredAt)
}

func (r *publicEventRegRepo) ListByEvent(ctx context.Context, eventID string) ([]entity.PublicEventRegistration, error) {
	rows, err := r.pool.Query(ctx, `SELECT id,event_id,full_name,email,phone,status,registered_at FROM public_event_registrations WHERE event_id=$1 ORDER BY registered_at`, eventID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]entity.PublicEventRegistration, 0)
	for rows.Next() {
		e := entity.PublicEventRegistration{}
		if err := rows.Scan(&e.ID, &e.EventID, &e.FullName, &e.Email, &e.Phone, &e.Status, &e.RegisteredAt); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, nil
}

type memberAppRepo struct{ pool *pgxpool.Pool }

func NewMemberApplicationRepository(p *pgxpool.Pool) repository.MemberApplicationRepository {
	return &memberAppRepo{pool: p}
}

func (r *memberAppRepo) Create(ctx context.Context, a *entity.MemberApplication) error {
	const q = `INSERT INTO member_applications (full_name,email,phone,address,branch_id,occupation,employer,notes,status)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,created_at,updated_at`
	return r.pool.QueryRow(ctx, q, a.FullName, a.Email, a.Phone, a.Address, a.BranchID, a.Occupation, a.Employer, a.Notes, a.Status).
		Scan(&a.ID, &a.CreatedAt, &a.UpdatedAt)
}

func (r *memberAppRepo) List(ctx context.Context, opts repository.ListMemberApplicationsOptions) ([]entity.MemberApplication, int, error) {
	conds := []string{"1=1"}
	args := []any{}
	if opts.Status != "" {
		args = append(args, opts.Status)
		conds = append(conds, fmt.Sprintf("status=$%d", len(args)))
	}
	if opts.BranchID != "" {
		args = append(args, opts.BranchID)
		conds = append(conds, fmt.Sprintf("branch_id=$%d", len(args)))
	} else if len(opts.BranchIDs) > 0 {
		args = append(args, opts.BranchIDs)
		conds = append(conds, fmt.Sprintf("branch_id = ANY($%d::uuid[])", len(args)))
	}
	where := "WHERE " + strings.Join(conds, " AND ")
	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM member_applications "+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	args = append(args, opts.PageSize, (opts.Page-1)*opts.PageSize)
	q := fmt.Sprintf("SELECT id,full_name,email,phone,address,branch_id,occupation,employer,notes,status,created_at,updated_at FROM member_applications %s ORDER BY created_at DESC LIMIT $%d OFFSET $%d", where, len(args)-1, len(args))
	rows, err := r.pool.Query(ctx, q, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]entity.MemberApplication, 0, opts.PageSize)
	for rows.Next() {
		a := entity.MemberApplication{}
		if err := rows.Scan(&a.ID, &a.FullName, &a.Email, &a.Phone, &a.Address, &a.BranchID, &a.Occupation, &a.Employer, &a.Notes, &a.Status, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, 0, err
		}
		out = append(out, a)
	}
	return out, total, nil
}

func (r *memberAppRepo) UpdateStatus(ctx context.Context, id, status, branchID string, branchIDs []string) (*entity.MemberApplication, error) {
	args := []any{status, id}
	scope := ""
	if branchID != "" {
		args = append(args, branchID)
		scope = fmt.Sprintf(" AND branch_id=$%d", len(args))
	} else if len(branchIDs) > 0 {
		args = append(args, branchIDs)
		scope = fmt.Sprintf(" AND branch_id = ANY($%d::uuid[])", len(args))
	}
	q := `UPDATE member_applications SET status=$1, updated_at=NOW()
		WHERE id=$2` + scope + `
		RETURNING id,full_name,email,phone,address,branch_id,occupation,employer,notes,status,created_at,updated_at`
	a := &entity.MemberApplication{}
	err := r.pool.QueryRow(ctx, q, args...).Scan(&a.ID, &a.FullName, &a.Email, &a.Phone, &a.Address, &a.BranchID, &a.Occupation, &a.Employer, &a.Notes, &a.Status, &a.CreatedAt, &a.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return a, nil
}

func (r *memberAppRepo) Approve(ctx context.Context, id, requestedBranchID, branchID string, branchIDs []string) (*entity.Member, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil { return nil, err }
	defer tx.Rollback(ctx)
	var app entity.MemberApplication
	err = tx.QueryRow(ctx, `SELECT id, full_name, email, phone, address, branch_id, occupation, employer, status, member_id
		FROM member_applications WHERE id=$1 FOR UPDATE`, id).Scan(
		&app.ID, &app.FullName, &app.Email, &app.Phone, &app.Address, &app.BranchID, &app.Occupation, &app.Employer, &app.Status, &app.MemberID,
	)
	if errors.Is(err, pgx.ErrNoRows) { return nil, apperror.ErrNotFound }
	if err != nil { return nil, err }
	if app.Status == "APPROVED" && app.MemberID != nil {
		m := &entity.Member{}
		if err := scanMember(m, tx.QueryRow(ctx, `SELECT `+memberColumns+` FROM members WHERE id=$1 AND deleted_at IS NULL`, *app.MemberID)); err != nil { return nil, err }
		if err := tx.Commit(ctx); err != nil { return nil, err }
		return m, nil
	}
	if app.Status != "PENDING" && !(app.Status == "APPROVED" && app.MemberID == nil) { return nil, apperror.New(409, "INVALID_STATE", "Only pending applications can be approved") }
	if app.BranchID == nil || strings.TrimSpace(*app.BranchID) == "" {
		if strings.TrimSpace(requestedBranchID) == "" { return nil, apperror.New(422, "BRANCH_REQUIRED", "Select a branch before approving this application") }
		app.BranchID = &requestedBranchID
	} else if requestedBranchID != "" && requestedBranchID != *app.BranchID {
		return nil, apperror.New(422, "BRANCH_MISMATCH", "Application already belongs to a different branch")
	}
	if branchID != "" && *app.BranchID != branchID { return nil, apperror.ErrForbidden }
	if len(branchIDs) > 0 {
		allowed := false
		for _, allowedID := range branchIDs { if allowedID == *app.BranchID { allowed = true; break } }
		if !allowed { return nil, apperror.ErrForbidden }
	}
	// Serialize approvals sharing either identifier to prevent duplicate members on concurrent requests.
	var lockKey int
	if err := tx.QueryRow(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, "member-phone:"+strings.TrimSpace(app.Phone)).Scan(&lockKey); err != nil { return nil, err }
	if app.Email != nil && strings.TrimSpace(*app.Email) != "" {
		if err := tx.QueryRow(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, "member-email:"+strings.ToLower(strings.TrimSpace(*app.Email))).Scan(&lockKey); err != nil { return nil, err }
	}
	var duplicate bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM members WHERE deleted_at IS NULL AND (phone=$1 OR ($2 <> '' AND lower(email)=lower($2))))`, strings.TrimSpace(app.Phone), emailValue(app.Email)).Scan(&duplicate); err != nil { return nil, err }
	if duplicate { return nil, apperror.New(409, "DUPLICATE_MEMBER", "A member with this phone number or email already exists") }
	var membershipNumber string
	if err := tx.QueryRow(ctx, `SELECT 'SJ-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('membership_number_seq')::text, 6, '0')`).Scan(&membershipNumber); err != nil { return nil, err }
	m := &entity.Member{MembershipNumber: membershipNumber, FullName: app.FullName, Email: app.Email, Phone: strings.TrimSpace(app.Phone), Address: app.Address, BranchID: *app.BranchID, Tier: entity.MemberTierStandard, Status: entity.MemberStatusActive, JoinedAt: time.Now(), Tags: []string{}}
	err = tx.QueryRow(ctx, `INSERT INTO members (membership_number, full_name, email, phone, address, branch_id, occupation, employer, tier, status, joined_at, tags)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW(),'{}') RETURNING id, created_at, updated_at`,
		m.MembershipNumber, m.FullName, m.Email, m.Phone, m.Address, m.BranchID, app.Occupation, app.Employer, m.Tier, m.Status,
	).Scan(&m.ID, &m.CreatedAt, &m.UpdatedAt)
	if err != nil { return nil, err }
	if err := tx.QueryRow(ctx, `UPDATE member_applications SET status='APPROVED', member_id=$2, branch_id=$3, updated_at=NOW() WHERE id=$1 RETURNING updated_at`, id, m.ID, m.BranchID).Scan(&app.UpdatedAt); err != nil { return nil, err }
	if err := tx.Commit(ctx); err != nil { return nil, err }
	return m, nil
}

func emailValue(email *string) string {
	if email == nil { return "" }
	return strings.TrimSpace(*email)
}

type contactRepo struct{ pool *pgxpool.Pool }

func NewContactRepository(p *pgxpool.Pool) repository.ContactRepository {
	return &contactRepo{pool: p}
}

func (r *contactRepo) Create(ctx context.Context, m *entity.ContactMessage) error {
	const q = `INSERT INTO contact_messages (name,email,phone,subject,message) VALUES ($1,$2,$3,$4,$5) RETURNING id,created_at`
	return r.pool.QueryRow(ctx, q, m.Name, m.Email, m.Phone, m.Subject, m.Message).Scan(&m.ID, &m.CreatedAt)
}

func (r *contactRepo) List(ctx context.Context, opts repository.ListContactOptions) ([]entity.ContactMessage, int, error) {
	args := []any{}
	conds := []string{"1=1"}
	if opts.IsRead != nil {
		args = append(args, *opts.IsRead)
		conds = append(conds, fmt.Sprintf("is_read=$%d", len(args)))
	}
	where := "WHERE " + strings.Join(conds, " AND ")
	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM contact_messages "+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	args = append(args, opts.PageSize, (opts.Page-1)*opts.PageSize)
	q := fmt.Sprintf("SELECT id,name,email,phone,subject,message,is_read,created_at FROM contact_messages %s ORDER BY created_at DESC LIMIT $%d OFFSET $%d", where, len(args)-1, len(args))
	rows, err := r.pool.Query(ctx, q, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]entity.ContactMessage, 0, opts.PageSize)
	for rows.Next() {
		m := entity.ContactMessage{}
		if err := rows.Scan(&m.ID, &m.Name, &m.Email, &m.Phone, &m.Subject, &m.Message, &m.IsRead, &m.CreatedAt); err != nil {
			return nil, 0, err
		}
		out = append(out, m)
	}
	return out, total, nil
}
