package handler

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shramjagaran/cms-backend/internal/http/middleware"
	"github.com/shramjagaran/cms-backend/pkg/response"
)

type workplaceRecord struct {
	ID                 string     `json:"id"`
	Name               string     `json:"name"`
	Industry           *string    `json:"industry,omitempty"`
	RegistrationNumber *string    `json:"registrationNumber,omitempty"`
	BranchID           string     `json:"branchId"`
	BranchName         string     `json:"branchName,omitempty"`
	Address            *string    `json:"address,omitempty"`
	ContactName        *string    `json:"contactName,omitempty"`
	ContactEmail       *string    `json:"contactEmail,omitempty"`
	ContactPhone       *string    `json:"contactPhone,omitempty"`
	Status             string     `json:"status"`
	Notes              *string    `json:"notes,omitempty"`
	MemberCount        int        `json:"memberCount"`
	RepresentativeCount int       `json:"representativeCount"`
	CreatedAt          time.Time  `json:"createdAt"`
	UpdatedAt          time.Time  `json:"updatedAt"`
}

func (h *Handlers) ListWorkplaces(c *gin.Context) {
	if !workplaceScopeValid(c) { response.Error(c,403,"FORBIDDEN","Your account has no assigned branch scope"); return }
	page, size := listOpts(c)
	if page < 1 { page = 1 }
	if size < 1 || size > 100 { size = 20 }
	branchID, branchIDs := scopedBranchFilter(c, c.Query("branchId"))
	conds := []string{"w.deleted_at IS NULL"}
	args := []any{}
	if q := strings.TrimSpace(c.Query("search")); q != "" {
		args = append(args, "%"+q+"%")
		conds = append(conds, "(w.name ILIKE $1 OR COALESCE(w.industry,'') ILIKE $1 OR COALESCE(w.registration_number,'') ILIKE $1)")
	}
	if branchID != "" {
		args = append(args, branchID)
		conds = append(conds, "w.branch_id = $"+itoa(len(args)))
	} else if len(branchIDs) > 0 {
		args = append(args, branchIDs)
		conds = append(conds, "w.branch_id = ANY($"+itoa(len(args))+")")
	}
	if status := strings.TrimSpace(c.Query("status")); status != "" {
		args = append(args, strings.ToUpper(status))
		conds = append(conds, "w.status = $"+itoa(len(args)))
	}
	where := strings.Join(conds, " AND ")
	var total int
	if err := h.DB.QueryRow(c.Request.Context(), "SELECT COUNT(*) FROM workplaces w WHERE "+where, args...).Scan(&total); err != nil {
		response.Error(c, 500, "INTERNAL", "Could not load workplaces")
		return
	}
	args = append(args, size, (page-1)*size)
	query := `SELECT w.id, w.name, w.industry, w.registration_number, w.branch_id, b.name,
		w.address, w.contact_name, w.contact_email, w.contact_phone, w.status, w.notes,
		(SELECT COUNT(*) FROM workplace_members wm WHERE wm.workplace_id=w.id AND wm.ended_at IS NULL),
		(SELECT COUNT(*) FROM workplace_members wm WHERE wm.workplace_id=w.id AND wm.ended_at IS NULL AND wm.role='REPRESENTATIVE'),
		w.created_at, w.updated_at
		FROM workplaces w JOIN branches b ON b.id=w.branch_id
		WHERE `+where+` ORDER BY w.name LIMIT $`+itoa(len(args)-1)+` OFFSET $`+itoa(len(args))
	rows, err := h.DB.Query(c.Request.Context(), query, args...)
	if err != nil {
		response.Error(c, 500, "INTERNAL", "Could not load workplaces")
		return
	}
	defer rows.Close()
	out := make([]workplaceRecord, 0, size)
	for rows.Next() {
		var w workplaceRecord
		if err := rows.Scan(&w.ID,&w.Name,&w.Industry,&w.RegistrationNumber,&w.BranchID,&w.BranchName,&w.Address,&w.ContactName,&w.ContactEmail,&w.ContactPhone,&w.Status,&w.Notes,&w.MemberCount,&w.RepresentativeCount,&w.CreatedAt,&w.UpdatedAt); err != nil {
			response.Error(c, 500, "INTERNAL", "Could not read workplaces")
			return
		}
		out = append(out, w)
	}
	if err := rows.Err(); err != nil {
		response.Error(c, 500, "INTERNAL", "Could not read workplaces")
		return
	}
	response.Paginated(c, out, response.Pagination{Page:page, PageSize:size, Total:total, TotalPages:totalPages(total,size)})
}

func (h *Handlers) CreateWorkplace(c *gin.Context) {
	var in struct {
		Name string `json:"name"`
		Industry string `json:"industry"`
		RegistrationNumber string `json:"registrationNumber"`
		BranchID string `json:"branchId"`
		Address string `json:"address"`
		ContactName string `json:"contactName"`
		ContactEmail string `json:"contactEmail"`
		ContactPhone string `json:"contactPhone"`
		Notes string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		response.Error(c, 422, "VALIDATION", "Invalid workplace details")
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" || strings.TrimSpace(in.BranchID) == "" {
		response.Error(c, 422, "VALIDATION", "Workplace name and branch are required")
		return
	}
	if !workplaceBranchAllowed(c, in.BranchID) {
		response.Error(c, http.StatusForbidden, "FORBIDDEN", "You cannot create workplaces outside your branch scope")
		return
	}
	var w workplaceRecord
	err := h.DB.QueryRow(c.Request.Context(), `INSERT INTO workplaces
		(name,industry,registration_number,branch_id,address,contact_name,contact_email,contact_phone,notes)
		VALUES ($1,NULLIF($2,''),NULLIF($3,''),$4,NULLIF($5,''),NULLIF($6,''),NULLIF($7,''),NULLIF($8,''),NULLIF($9,''))
		RETURNING id,name,industry,registration_number,branch_id,address,contact_name,contact_email,contact_phone,status,notes,created_at,updated_at`,
		in.Name,in.Industry,in.RegistrationNumber,in.BranchID,in.Address,in.ContactName,in.ContactEmail,in.ContactPhone,in.Notes).
		Scan(&w.ID,&w.Name,&w.Industry,&w.RegistrationNumber,&w.BranchID,&w.Address,&w.ContactName,&w.ContactEmail,&w.ContactPhone,&w.Status,&w.Notes,&w.CreatedAt,&w.UpdatedAt)
	if err != nil {
		response.Error(c, 500, "INTERNAL", "Could not create workplace")
		return
	}
	response.Created(c, w)
}

func (h *Handlers) GetWorkplace(c *gin.Context) {
	id := c.Param("id")
	var w workplaceRecord
	err := h.DB.QueryRow(c.Request.Context(), `SELECT w.id,w.name,w.industry,w.registration_number,w.branch_id,b.name,
		w.address,w.contact_name,w.contact_email,w.contact_phone,w.status,w.notes,
		(SELECT COUNT(*) FROM workplace_members wm WHERE wm.workplace_id=w.id AND wm.ended_at IS NULL),
		(SELECT COUNT(*) FROM workplace_members wm WHERE wm.workplace_id=w.id AND wm.ended_at IS NULL AND wm.role='REPRESENTATIVE'),
		w.created_at,w.updated_at
		FROM workplaces w JOIN branches b ON b.id=w.branch_id WHERE w.id=$1 AND w.deleted_at IS NULL`, id).
		Scan(&w.ID,&w.Name,&w.Industry,&w.RegistrationNumber,&w.BranchID,&w.BranchName,&w.Address,&w.ContactName,&w.ContactEmail,&w.ContactPhone,&w.Status,&w.Notes,&w.MemberCount,&w.RepresentativeCount,&w.CreatedAt,&w.UpdatedAt)
	if err != nil {
		response.Error(c, 404, "NOT_FOUND", "Workplace not found")
		return
	}
	if !workplaceBranchAllowed(c, w.BranchID) {
		response.Error(c, 403, "FORBIDDEN", "You cannot access this workplace")
		return
	}
	response.OK(c, w)
}

func (h *Handlers) UpdateWorkplace(c *gin.Context) {
	var in struct {
		Name *string `json:"name"`
		Industry *string `json:"industry"`
		RegistrationNumber *string `json:"registrationNumber"`
		Address *string `json:"address"`
		ContactName *string `json:"contactName"`
		ContactEmail *string `json:"contactEmail"`
		ContactPhone *string `json:"contactPhone"`
		Status *string `json:"status"`
		Notes *string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		response.Error(c, 422, "VALIDATION", "Invalid workplace details")
		return
	}
	w, err := h.getWorkplaceBranch(c, c.Param("id"))
	if err != nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,w) { response.Error(c,403,"FORBIDDEN","You cannot update this workplace"); return }
	if in.Name != nil && strings.TrimSpace(*in.Name)=="" { response.Error(c,422,"VALIDATION","Workplace name cannot be empty"); return }
	if in.Status != nil {
		*in.Status = strings.ToUpper(strings.TrimSpace(*in.Status))
		if *in.Status!="ACTIVE" && *in.Status!="INACTIVE" { response.Error(c,422,"VALIDATION","Status must be ACTIVE or INACTIVE"); return }
	}
	_, err = h.DB.Exec(c.Request.Context(), `UPDATE workplaces SET
		name=COALESCE($2,name), industry=COALESCE($3,industry), registration_number=COALESCE($4,registration_number),
		address=COALESCE($5,address), contact_name=COALESCE($6,contact_name), contact_email=COALESCE($7,contact_email),
		contact_phone=COALESCE($8,contact_phone), status=COALESCE($9,status), notes=COALESCE($10,notes), updated_at=NOW()
		WHERE id=$1 AND deleted_at IS NULL`, c.Param("id"),in.Name,in.Industry,in.RegistrationNumber,in.Address,in.ContactName,in.ContactEmail,in.ContactPhone,in.Status,in.Notes)
	if err != nil { response.Error(c,500,"INTERNAL","Could not update workplace"); return }
	h.GetWorkplace(c)
}

func (h *Handlers) DeleteWorkplace(c *gin.Context) {
	w, err := h.getWorkplaceBranch(c,c.Param("id"))
	if err != nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,w) { response.Error(c,403,"FORBIDDEN","You cannot delete this workplace"); return }
	var activeMembers int
	if err:=h.DB.QueryRow(c.Request.Context(),`SELECT COUNT(*) FROM workplace_members WHERE workplace_id=$1 AND ended_at IS NULL`,c.Param("id")).Scan(&activeMembers);err!=nil {
		response.Error(c,500,"INTERNAL","Could not verify workplace assignments"); return
	}
	if activeMembers>0 { response.Error(c,409,"CONFLICT","Remove all assigned members before deleting this workplace"); return }
	_, err = h.DB.Exec(c.Request.Context(), `UPDATE workplaces SET deleted_at=NOW(),updated_at=NOW(),status='INACTIVE' WHERE id=$1 AND deleted_at IS NULL`, c.Param("id"))
	if err != nil { response.Error(c,500,"INTERNAL","Could not delete workplace"); return }
	response.NoContent(c)
}

func (h *Handlers) ListWorkplaceMembers(c *gin.Context) {
	branchID, err := h.getWorkplaceBranch(c,c.Param("id"))
	if err != nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,branchID) { response.Error(c,403,"FORBIDDEN","You cannot access this workplace"); return }
	rows, err := h.DB.Query(c.Request.Context(), `SELECT m.id,m.membership_number,m.full_name,m.full_name_nepali,m.phone,m.status,wm.role,wm.started_at
		FROM workplace_members wm JOIN members m ON m.id=wm.member_id
		WHERE wm.workplace_id=$1 AND wm.ended_at IS NULL AND m.deleted_at IS NULL
		ORDER BY CASE WHEN wm.role='REPRESENTATIVE' THEN 0 ELSE 1 END,m.full_name`,c.Param("id"))
	if err != nil { response.Error(c,500,"INTERNAL","Could not load workplace members"); return }
	defer rows.Close()
	type item struct { ID string `json:"id"`; MembershipNumber string `json:"membershipNumber"`; FullName string `json:"fullName"`; FullNameNepali *string `json:"fullNameNepali,omitempty"`; Phone string `json:"phone"`; Status string `json:"status"`; Role string `json:"role"`; StartedAt *time.Time `json:"startedAt,omitempty"` }
	out:=make([]item,0)
	for rows.Next(){ var m item; if err:=rows.Scan(&m.ID,&m.MembershipNumber,&m.FullName,&m.FullNameNepali,&m.Phone,&m.Status,&m.Role,&m.StartedAt);err!=nil{response.Error(c,500,"INTERNAL","Could not read workplace members");return};out=append(out,m)}
	response.OK(c,out)
}

func (h *Handlers) AssignWorkplaceMember(c *gin.Context) {
	branchID, err := h.getWorkplaceBranch(c,c.Param("id"))
	if err != nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,branchID) { response.Error(c,403,"FORBIDDEN","You cannot manage this workplace"); return }
	var in struct { Role string `json:"role"`; StartedAt string `json:"startedAt"` }
	if err:=c.ShouldBindJSON(&in);err!=nil{response.Error(c,422,"VALIDATION","Invalid member assignment");return}
	in.Role=strings.ToUpper(strings.TrimSpace(in.Role));if in.Role==""{in.Role="WORKER"}
	if in.Role!="WORKER" && in.Role!="REPRESENTATIVE"{response.Error(c,422,"VALIDATION","Role must be WORKER or REPRESENTATIVE");return}
	var startedAt any
	if in.StartedAt!="" { parsed,err:=time.Parse("2006-01-02",in.StartedAt);if err!=nil{response.Error(c,422,"VALIDATION","startedAt must use YYYY-MM-DD");return};startedAt=parsed }
	var workplaceStatus string
	if err:=h.DB.QueryRow(c.Request.Context(),"SELECT status FROM workplaces WHERE id=$1 AND deleted_at IS NULL",c.Param("id")).Scan(&workplaceStatus);err!=nil{response.Error(c,404,"NOT_FOUND","Workplace not found");return}
	if workplaceStatus!="ACTIVE" { response.Error(c,422,"VALIDATION","Cannot assign members to an inactive workplace"); return }
	tx,err:=h.DB.Begin(c.Request.Context());if err!=nil{response.Error(c,500,"INTERNAL","Could not assign member");return};defer tx.Rollback(c.Request.Context())
	var memberBranch string
	if err:=tx.QueryRow(c.Request.Context(),"SELECT branch_id FROM members WHERE id=$1 AND deleted_at IS NULL",c.Param("memberId")).Scan(&memberBranch);err!=nil{response.Error(c,404,"NOT_FOUND","Member not found");return}
	if memberBranch != branchID { response.Error(c,422,"VALIDATION","Member and workplace must belong to the same branch"); return }; if !workplaceBranchAllowed(c,memberBranch){response.Error(c,403,"FORBIDDEN","You cannot assign members outside your branch scope");return}
	_,err=tx.Exec(c.Request.Context(),`UPDATE workplace_members SET is_primary=FALSE,ended_at=CURRENT_DATE,updated_at=NOW() WHERE member_id=$1 AND ended_at IS NULL AND is_primary=TRUE`,c.Param("memberId"))
	if err==nil { _,err=tx.Exec(c.Request.Context(),`INSERT INTO workplace_members(workplace_id,member_id,role,is_primary,started_at)
		VALUES($1,$2,$3,TRUE,$4) ON CONFLICT (workplace_id,member_id) WHERE ended_at IS NULL
		DO UPDATE SET role=EXCLUDED.role,is_primary=TRUE,started_at=COALESCE(EXCLUDED.started_at,workplace_members.started_at),updated_at=NOW()`,c.Param("id"),c.Param("memberId"),in.Role,startedAt) }
	if err!=nil{response.Error(c,500,"INTERNAL","Could not assign member");return}
	_,err=tx.Exec(c.Request.Context(),`UPDATE members SET employer=(SELECT name FROM workplaces WHERE id=$1),updated_at=NOW() WHERE id=$2`,c.Param("id"),c.Param("memberId"))
	if err!=nil{response.Error(c,500,"INTERNAL","Could not update member employer");return}
	if err=tx.Commit(c.Request.Context());err!=nil{response.Error(c,500,"INTERNAL","Could not save member assignment");return}
	response.OK(c,gin.H{"message":"Member assigned to workplace","role":in.Role})
}

func (h *Handlers) getWorkplaceBranch(c *gin.Context,id string)(string,error){
	var branchID string
	err:=h.DB.QueryRow(c.Request.Context(),"SELECT branch_id FROM workplaces WHERE id=$1 AND deleted_at IS NULL",id).Scan(&branchID)
	return branchID,err
}

func workplaceScopeValid(c *gin.Context) bool {
	role := c.GetString(middleware.CtxRole)
	switch role {
	case "BRANCH_ADMIN":
		value, ok := c.Get(middleware.CtxScopeBranchID)
		id, isString := value.(string)
		return ok && isString && id != ""
	case "PROVINCE_ADMIN", "DISTRICT_ADMIN":
		value, ok := c.Get(middleware.CtxScopeBranchIDs)
		if !ok { return false }
		ids, ok := value.([]string)
		return ok && len(ids) > 0
	default:
		return true
	}
}

// branchIDOf dereferences a nullable entity branch ID. A nil branch means the
// record is national (not tied to any branch); it maps to "" so scoped roles
// are denied access, mirroring list queries that never match NULL branch_id.
func branchIDOf(id *string) string {
	if id == nil {
		return ""
	}
	return *id
}

func workplaceBranchAllowed(c *gin.Context, branchID string) bool {
	if !workplaceScopeValid(c) { return false }
	if scoped,ok:=c.Get(middleware.CtxScopeBranchID);ok { if id,ok:=scoped.(string);ok && id!="" { return id==branchID } }
	if scoped,ok:=c.Get(middleware.CtxScopeBranchIDs);ok { if ids,ok:=scoped.([]string);ok && len(ids)>0 { for _,id:=range ids { if id==branchID{return true} };return false } }
	return true
}

func itoa(n int) string {
	const digits="0123456789"
	if n==0{return "0"}
	var b [20]byte;i:=len(b)
	for n>0{i--;b[i]=digits[n%10];n/=10}
	return string(b[i:])
}

func (h *Handlers) ListWorkplaceBranches(c *gin.Context) {
	if !workplaceScopeValid(c) { response.Error(c,403,"FORBIDDEN","Your account has no assigned branch scope"); return }
	branchID, branchIDs := scopedBranchFilter(c, "")
	query := `SELECT id,name FROM branches WHERE deleted_at IS NULL AND is_active=TRUE`
	args := []any{}
	if branchID != "" {
		args = append(args, branchID)
		query += " AND id = $" + itoa(len(args)) + "::uuid"
	} else if len(branchIDs) > 0 {
		args = append(args, branchIDs)
		query += " AND id::text = ANY($" + itoa(len(args)) + "::text[])"
	}
	query += " ORDER BY name"
	rows, err := h.DB.Query(c.Request.Context(), query, args...)
	if err != nil { response.Error(c,500,"INTERNAL","Could not load branches"); return }
	defer rows.Close()
	type branchOption struct { ID string `json:"id"`; Name string `json:"name"` }
	out:=make([]branchOption,0)
	for rows.Next(){ var b branchOption; if err:=rows.Scan(&b.ID,&b.Name);err!=nil{response.Error(c,500,"INTERNAL","Could not read branches");return};out=append(out,b) }
	response.OK(c,out)
}

func (h *Handlers) ListWorkplaceCandidates(c *gin.Context) {
	branchID, err := h.getWorkplaceBranch(c,c.Param("id"))
	if err != nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,branchID) { response.Error(c,403,"FORBIDDEN","You cannot access this workplace"); return }
	search := strings.TrimSpace(c.Query("search"))
	if len(search)<2 { response.OK(c,[]gin.H{}); return }
	rows,err:=h.DB.Query(c.Request.Context(),`SELECT m.id,m.membership_number,m.full_name,m.phone
		FROM members m
		WHERE m.branch_id=$1 AND m.deleted_at IS NULL
		AND (m.full_name ILIKE $2 OR m.membership_number ILIKE $2 OR m.phone ILIKE $2)
		AND NOT EXISTS (SELECT 1 FROM workplace_members wm WHERE wm.member_id=m.id AND wm.workplace_id=$3 AND wm.ended_at IS NULL)
		ORDER BY m.full_name LIMIT 20`,branchID,"%"+search+"%",c.Param("id"))
	if err!=nil { response.Error(c,500,"INTERNAL","Could not search members"); return }
	defer rows.Close()
	type candidate struct { ID string `json:"id"`; MembershipNumber string `json:"membershipNumber"`; FullName string `json:"fullName"`; Phone string `json:"phone"` }
	out:=make([]candidate,0)
	for rows.Next(){var m candidate;if err:=rows.Scan(&m.ID,&m.MembershipNumber,&m.FullName,&m.Phone);err!=nil{response.Error(c,500,"INTERNAL","Could not read members");return};out=append(out,m)}
	response.OK(c,out)
}

func (h *Handlers) RemoveWorkplaceMember(c *gin.Context) {
	branchID,err:=h.getWorkplaceBranch(c,c.Param("id"))
	if err!=nil { response.Error(c,404,"NOT_FOUND","Workplace not found"); return }
	if !workplaceBranchAllowed(c,branchID) { response.Error(c,403,"FORBIDDEN","You cannot manage this workplace"); return }
	tag,err:=h.DB.Exec(c.Request.Context(),`UPDATE workplace_members SET ended_at=CURRENT_DATE,is_primary=FALSE,updated_at=NOW()
		WHERE workplace_id=$1 AND member_id=$2 AND ended_at IS NULL`,c.Param("id"),c.Param("memberId"))
	if err!=nil { response.Error(c,500,"INTERNAL","Could not remove workplace member"); return }
	if tag.RowsAffected()==0 { response.Error(c,404,"NOT_FOUND","Workplace assignment not found"); return }
	_,err=h.DB.Exec(c.Request.Context(),`UPDATE members SET employer=NULL,updated_at=NOW()
		WHERE id=$1 AND lower(btrim(COALESCE(employer,''))) = lower(btrim((SELECT name FROM workplaces WHERE id=$2)))`,c.Param("memberId"),c.Param("id"))
	if err!=nil { response.Error(c,500,"INTERNAL","Could not update member employer"); return }
	response.NoContent(c)
}
