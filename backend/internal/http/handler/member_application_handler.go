package handler

import (
	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/internal/domain/repository"
	"github.com/shramjagaran/cms-backend/internal/http/middleware"
	"github.com/shramjagaran/cms-backend/pkg/response"
)

func (h *Handlers) ListMemberApplications(c *gin.Context) {
	page, size := listOpts(c)
	branchID, branchIDs := scopedBranchFilter(c, c.Query("branchId"))
	items, total, err := h.MemberApps.List(c.Request.Context(), repository.ListMemberApplicationsOptions{
		Page: page, PageSize: size, Status: c.Query("status"),
		BranchID: branchID, BranchIDs: branchIDs,
	})
	if err != nil {
		handleErr(c, err)
		return
	}
	response.Paginated(c, items, response.Pagination{
		Page: page, PageSize: size, Total: total, TotalPages: totalPages(total, size),
	})
}

func (h *Handlers) ReviewMemberApplication(c *gin.Context) {
	var in struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		response.Error(c, 422, "VALIDATION", err.Error())
		return
	}
	branchID := ""
	var branchIDs []string
	if scoped, ok := c.Get(middleware.CtxScopeBranchID); ok {
		branchID, _ = scoped.(string)
	}
	if scoped, ok := c.Get(middleware.CtxScopeBranchIDs); ok {
		branchIDs, _ = scoped.([]string)
	}
	item, err := h.MemberApps.Review(c.Request.Context(), c.Param("id"), in.Status, branchID, branchIDs)
	if err != nil {
		handleErr(c, err)
		return
	}
	response.OK(c, item)
}

func (h *Handlers) ApproveMemberApplication(c *gin.Context) {
	var in struct {
		BranchID string `json:"branchId"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		response.Error(c, 422, "VALIDATION", err.Error())
		return
	}
	branchID := ""
	var branchIDs []string
	if scoped, ok := c.Get(middleware.CtxScopeBranchID); ok {
		branchID, _ = scoped.(string)
	}
	if scoped, ok := c.Get(middleware.CtxScopeBranchIDs); ok {
		branchIDs, _ = scoped.([]string)
	}
	member, err := h.MemberApps.Approve(c.Request.Context(), c.Param("id"), in.BranchID, branchID, branchIDs)
	if err != nil {
		handleErr(c, err)
		return
	}
	response.Created(c, member)
}
