package repository

import (
	"context"

	"github.com/shramjagaran/cms-backend/internal/domain/entity"
)

type PublicEventRegistrationRepository interface {
	Create(ctx context.Context, r *entity.PublicEventRegistration) error
	ListByEvent(ctx context.Context, eventID string) ([]entity.PublicEventRegistration, error)
}

type MemberApplicationRepository interface {
	Create(ctx context.Context, a *entity.MemberApplication) error
	List(ctx context.Context, opts ListMemberApplicationsOptions) ([]entity.MemberApplication, int, error)
	UpdateStatus(ctx context.Context, id, status, branchID string, branchIDs []string) (*entity.MemberApplication, error)
	Approve(ctx context.Context, id, requestedBranchID, branchID string, branchIDs []string) (*entity.Member, error)
}

type ListMemberApplicationsOptions struct {
	Page      int
	PageSize  int
	Status    string
	BranchID  string
	BranchIDs []string
}

type ContactRepository interface {
	Create(ctx context.Context, m *entity.ContactMessage) error
	List(ctx context.Context, opts ListContactOptions) ([]entity.ContactMessage, int, error)
}

type ListContactOptions struct {
	Page     int
	PageSize int
	IsRead   *bool
}