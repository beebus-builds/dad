"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Factory, Loader2, Plus, Search, UserRoundPlus, Users, UserStar, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader } from "@/components/dashboard/page-header";
import { PermissionGate } from "@/components/auth/permission-gate";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PERMISSIONS } from "@/lib/rbac";
import { ApiError } from "@/lib/api-client";
import { workplaceService, type WorkplaceInput } from "@/services/workplaces-service";
import type { Workplace } from "@/types";

const PAGE_SIZE = 20;

export default function WorkplacesPage() {
  const t = useTranslations("workplacesAdmin");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Workplace | null>(null);
  const [managing, setManaging] = useState<Workplace | null>(null);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [role, setRole] = useState<"WORKER" | "REPRESENTATIVE">("WORKER");
  const [form, setForm] = useState<WorkplaceInput>({
    name: "", branchId: "", industry: "", registrationNumber: "",
    address: "", contactName: "", contactEmail: "", contactPhone: "", notes: "",
  });

  const listQuery = useQuery({
    queryKey: ["workplaces", page, search],
    queryFn: () => workplaceService.list({ page, pageSize: PAGE_SIZE, search: search || undefined }),
  });
  const branchesQuery = useQuery({
    queryKey: ["workplace-branches"],
    queryFn: workplaceService.branches,
    enabled: createOpen,
  });
  const membersQuery = useQuery({
    queryKey: ["workplace-members", managing?.id],
    queryFn: () => workplaceService.members(managing!.id),
    enabled: Boolean(managing),
  });
  const candidatesQuery = useQuery({
    queryKey: ["workplace-candidates", managing?.id, candidateSearch],
    queryFn: () => workplaceService.candidates(managing!.id, candidateSearch),
    enabled: Boolean(managing && candidateSearch.trim().length >= 2),
  });

  const createMutation = useMutation({
    mutationFn: () => editing ? workplaceService.update(editing.id, form) : workplaceService.create(form),
    onSuccess: () => {
      toast.success(t(editing ? "updated" : "created"));
      setCreateOpen(false);
      setEditing(null);
      setForm({ name: "", branchId: "", industry: "", registrationNumber: "", address: "", contactName: "", contactEmail: "", contactPhone: "", notes: "" });
      queryClient.invalidateQueries({ queryKey: ["workplaces"] });
    },
    onError: (error: ApiError) => toast.error(error.message),
  });
  const assignMutation = useMutation({
    mutationFn: (memberId: string) => workplaceService.assign(managing!.id, memberId, { role }),
    onSuccess: () => {
      toast.success(t("memberAssigned"));
      setCandidateSearch("");
      queryClient.invalidateQueries({ queryKey: ["workplace-members", managing?.id] });
      queryClient.invalidateQueries({ queryKey: ["workplaces"] });
      queryClient.invalidateQueries({ queryKey: ["workplace-candidates", managing?.id] });
    },
    onError: (error: ApiError) => toast.error(error.message),
  });
  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => workplaceService.removeMember(managing!.id, memberId),
    onSuccess: () => {
      toast.success(t("memberRemoved"));
      queryClient.invalidateQueries({ queryKey: ["workplace-members", managing?.id] });
      queryClient.invalidateQueries({ queryKey: ["workplaces"] });
    },
    onError: (error: ApiError) => toast.error(error.message),
  });
  const deactivateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) => workplaceService.update(id, { status }),
    onSuccess: (_data, variables) => {
      toast.success(t(variables.status === "ACTIVE" ? "activated" : "deactivated"));
      queryClient.invalidateQueries({ queryKey: ["workplaces"] });
    },
    onError: (error: ApiError) => toast.error(error.message),
  });

  const data = listQuery.data?.data ?? [];
  const total = listQuery.data?.pagination.total ?? 0;
  const totalPages = listQuery.data?.pagination.totalPages ?? 1;

  const updateForm = (key: keyof WorkplaceInput, value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <PermissionGate permission={PERMISSIONS.MEMBERS_READ}>
      <div className="space-y-6">
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          actions={
            <PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}>
              <Button size="sm" onClick={() => { setEditing(null); setForm({ name: "", branchId: "", industry: "", registrationNumber: "", address: "", contactName: "", contactEmail: "", contactPhone: "", notes: "" }); setCreateOpen(true); }}>
                <Plus className="h-4 w-4" /> {t("add")}
              </Button>
            </PermissionGate>
          }
        />

        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            <div className="relative max-w-md">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={t("search")} className="pl-9" />
            </div>
            {listQuery.isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : listQuery.isError ? (
              <EmptyState icon={Building2} title={t("loadFailed")} description={(listQuery.error as ApiError).message} />
            ) : data.length === 0 ? (
              <EmptyState icon={Factory} title={t("empty")} description={t("emptyDesc")} action={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />{t("add")}</Button>} />
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {data.map((workplace) => (
                  <div key={workplace.id} className="rounded-xl border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="bg-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"><Building2 className="h-5 w-5" /></div>
                        <div className="min-w-0">
                          <h2 className="truncate font-semibold">{workplace.name}</h2>
                          <p className="text-muted-foreground text-sm">{workplace.industry || t("industryNotSet")}</p>
                          <p className="text-muted-foreground mt-1 text-xs">{workplace.branchName}</p>
                        </div>
                      </div>
                      <Badge variant={workplace.status === "ACTIVE" ? "success" : "secondary"}>{t(workplace.status === "ACTIVE" ? "active" : "inactive")}</Badge>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground"><Users className="h-4 w-4" />{workplace.memberCount} {t("workers")}</div>
                      <div className="flex items-center gap-2 text-muted-foreground"><UserStar className="h-4 w-4" />{workplace.representativeCount} {t("representatives")}</div>
                    </div>
                    {(workplace.contactName || workplace.contactPhone || workplace.address) && (
                      <p className="text-muted-foreground mt-3 line-clamp-2 text-xs">
                        {[workplace.contactName, workplace.contactPhone, workplace.address].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                      <Button variant="outline" size="sm" onClick={() => setManaging(workplace)}><Users className="h-4 w-4" />{t("manageMembers")}</Button>
                      <PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}>
                        <Button variant="ghost" size="sm" onClick={() => {
                          setEditing(workplace);
                          setForm({
                            name: workplace.name, branchId: workplace.branchId, industry: workplace.industry ?? "",
                            registrationNumber: workplace.registrationNumber ?? "", address: workplace.address ?? "",
                            contactName: workplace.contactName ?? "", contactEmail: workplace.contactEmail ?? "",
                            contactPhone: workplace.contactPhone ?? "", notes: workplace.notes ?? "",
                          });
                          setCreateOpen(true);
                        }}>{tCommon("edit")}</Button>
                        <Button variant="ghost" size="sm" disabled={deactivateMutation.isPending} onClick={() => deactivateMutation.mutate({ id: workplace.id, status: workplace.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })}>
                          {t(workplace.status === "ACTIVE" ? "deactivate" : "activate")}
                        </Button>
                      </PermissionGate>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {total > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t pt-4 text-sm">
                <span className="text-muted-foreground">{t("total", { count: total })}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>{tCommon("previous")}</Button>
                  <span className="px-2 py-2">{page} / {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>{tCommon("next")}</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setEditing(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t(editing ? "editTitle" : "createTitle")}</DialogTitle>
            <DialogDescription>{t("createDescription")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm sm:col-span-2"><span>{t("name")} *</span><Input value={form.name} onChange={(e) => updateForm("name", e.target.value)} required /></label>
            <label className="space-y-1 text-sm"><span>{t("branch")} *</span>
              <select disabled={Boolean(editing)} value={form.branchId} onChange={(e) => updateForm("branchId", e.target.value)} className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm">
                <option value="">{t("selectBranch")}</option>
                {(branchesQuery.data ?? []).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm"><span>{t("industry")}</span><Input value={form.industry} onChange={(e) => updateForm("industry", e.target.value)} /></label>
            <label className="space-y-1 text-sm"><span>{t("registrationNumber")}</span><Input value={form.registrationNumber} onChange={(e) => updateForm("registrationNumber", e.target.value)} /></label>
            <label className="space-y-1 text-sm"><span>{t("contactName")}</span><Input value={form.contactName} onChange={(e) => updateForm("contactName", e.target.value)} /></label>
            <label className="space-y-1 text-sm"><span>{t("contactPhone")}</span><Input value={form.contactPhone} onChange={(e) => updateForm("contactPhone", e.target.value)} /></label>
            <label className="space-y-1 text-sm"><span>{t("contactEmail")}</span><Input type="email" value={form.contactEmail} onChange={(e) => updateForm("contactEmail", e.target.value)} /></label>
            <label className="space-y-1 text-sm sm:col-span-2"><span>{t("address")}</span><Input value={form.address} onChange={(e) => updateForm("address", e.target.value)} /></label>
            <label className="space-y-1 text-sm sm:col-span-2"><span>{t("notes")}</span><Input value={form.notes} onChange={(e) => updateForm("notes", e.target.value)} /></label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{tCommon("cancel")}</Button>
            <Button disabled={!form.name.trim() || !form.branchId || createMutation.isPending || branchesQuery.isLoading} onClick={() => createMutation.mutate()}>
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}{t("create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(managing)} onOpenChange={(open) => { if (!open) { setManaging(null); setCandidateSearch(""); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("manageTitle", { name: managing?.name ?? "" })}</DialogTitle>
            <DialogDescription>{t("manageDescription")}</DialogDescription>
          </DialogHeader>
          <PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}>
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={candidateSearch} onChange={(e) => setCandidateSearch(e.target.value)} placeholder={t("searchMembers")} />
                <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="border-input bg-background h-10 rounded-md border px-3 text-sm">
                  <option value="WORKER">{t("worker")}</option>
                  <option value="REPRESENTATIVE">{t("representative")}</option>
                </select>
              </div>
              {candidateSearch.trim().length >= 2 && (
                <div className="space-y-2">
                  {candidatesQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (candidatesQuery.data ?? []).length === 0 ? <p className="text-muted-foreground text-sm">{t("noCandidates")}</p> : (candidatesQuery.data ?? []).map((candidate) => (
                    <div key={candidate.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/50 p-2">
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{candidate.fullName}</p><p className="text-muted-foreground text-xs">{candidate.membershipNumber} · {candidate.phone}</p></div>
                      <Button size="sm" disabled={assignMutation.isPending} onClick={() => assignMutation.mutate(candidate.id)}><UserRoundPlus className="h-4 w-4" />{t("assign")}</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </PermissionGate>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("currentMembers")}</h3>
            {membersQuery.isLoading ? <div className="flex justify-center py-5"><Loader2 className="h-4 w-4 animate-spin" /></div> : (membersQuery.data ?? []).length === 0 ? <p className="text-muted-foreground rounded-lg border p-4 text-sm">{t("noMembers")}</p> : (membersQuery.data ?? []).map((member) => (
              <div key={member.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0"><p className="truncate text-sm font-medium">{member.fullName}</p><p className="text-muted-foreground text-xs">{member.membershipNumber} · {member.phone}</p></div>
                <div className="flex items-center gap-2"><Badge variant={member.role === "REPRESENTATIVE" ? "default" : "secondary"}>{t(member.role === "REPRESENTATIVE" ? "representative" : "worker")}</Badge><PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}><Button variant="ghost" size="icon" aria-label={t("removeMember")} disabled={removeMemberMutation.isPending} onClick={() => removeMemberMutation.mutate(member.id)}><X className="h-4 w-4" /></Button></PermissionGate></div>
              </div>
            ))}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setManaging(null)}>{tCommon("close")}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PermissionGate>
  );
}
