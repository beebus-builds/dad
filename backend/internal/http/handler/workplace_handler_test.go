package handler

import (
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/internal/http/middleware"
)

func workplaceTestContext(role string) *gin.Context {
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set(middleware.CtxRole, role)
	return c
}

func TestWorkplaceBranchScope(t *testing.T) {
	tests := []struct {
		name      string
		role      string
		branchID  string
		scopeID   string
		scopeIDs  []string
		want      bool
	}{
		{name: "national admin has organisation scope", role: "NATIONAL_ADMIN", branchID: "branch-a", want: true},
		{name: "branch admin can access assigned branch", role: "BRANCH_ADMIN", branchID: "branch-a", scopeID: "branch-a", want: true},
		{name: "branch admin cannot access another branch", role: "BRANCH_ADMIN", branchID: "branch-b", scopeID: "branch-a", want: false},
		{name: "branch admin without assigned branch is denied", role: "BRANCH_ADMIN", branchID: "branch-a", want: false},
		{name: "province admin can access an allowed branch", role: "PROVINCE_ADMIN", branchID: "branch-b", scopeIDs: []string{"branch-a", "branch-b"}, want: true},
		{name: "province admin cannot access an outside branch", role: "PROVINCE_ADMIN", branchID: "branch-c", scopeIDs: []string{"branch-a", "branch-b"}, want: false},
		{name: "province admin without resolved branches is denied", role: "PROVINCE_ADMIN", branchID: "branch-a", want: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := workplaceTestContext(tt.role)
			if tt.scopeID != "" {
				c.Set(middleware.CtxScopeBranchID, tt.scopeID)
			}
			if tt.scopeIDs != nil {
				c.Set(middleware.CtxScopeBranchIDs, tt.scopeIDs)
			}
			if got := workplaceBranchAllowed(c, tt.branchID); got != tt.want {
				t.Fatalf("workplaceBranchAllowed() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestWorkplaceScopeRequiresResolvedRegionalBranch(t *testing.T) {
	for _, role := range []string{"BRANCH_ADMIN", "PROVINCE_ADMIN", "DISTRICT_ADMIN"} {
		t.Run(role, func(t *testing.T) {
			if workplaceScopeValid(workplaceTestContext(role)) {
				t.Fatalf("%s without a resolved branch scope must be denied", role)
			}
		})
	}
}
