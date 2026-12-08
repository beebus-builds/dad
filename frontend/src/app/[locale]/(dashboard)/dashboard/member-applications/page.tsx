"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock3, Loader2, RefreshCw, X, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { PermissionGate } from "@/components/auth/permission-gate";
import { PERMISSIONS } from "@/lib/rbac";
import { memberApplicationsService, type MemberApplication } from "@/services/member-applications-service";
import { ApiError } from "@/lib/api-client";
import { Link } from "@/lib/i18n-navigation";
import { branchService } from "@/services/branches-service";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const FILTERS = [
  { value: "", label: "सबै आवेदन" },
  { value: "PENDING", label: "विचाराधीन" },
  { value: "APPROVED", label: "स्वीकृत" },
  { value: "REJECTED", label: "अस्वीकृत" },
];

const statusLabel: Record<MemberApplication["status"], string> = {
  PENDING: "विचाराधीन",
  APPROVED: "स्वीकृत",
  REJECTED: "अस्वीकृत",
};

export default function MemberApplicationsPage() {
  const [status, setStatus] = useState("");
  const [branchAssignments, setBranchAssignments] = useState<Record<string, string>>({});
  const { data: branches = [] } = useQuery({ queryKey: ["application-approval-branches"], queryFn: () => branchService.list() });
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["member-applications", status],
    queryFn: () => memberApplicationsService.list({ page: 1, pageSize: 50, status: status || undefined }),
  });
  const review = useMutation<
    { membershipNumber?: string },
    ApiError,
    { id: string; action: "APPROVE" | "REJECTED" | "PENDING"; branchId?: string }
  >({
    mutationFn: async (variables) => {
      if (variables.action === "APPROVE") {
        const member = await memberApplicationsService.approve(variables.id, variables.branchId);
        return { membershipNumber: member.membershipNumber };
      }
      await memberApplicationsService.review(variables.id, variables.action);
      return {};
    },
    onSuccess: (result, variables) => {
      toast.success(variables.action === "APPROVE" ? `सदस्य सिर्जना भयो: ${result.membershipNumber ?? ""}` : variables.action === "REJECTED" ? "आवेदन अस्वीकृत गरियो" : "आवेदन पुनः खोलियो");
      queryClient.invalidateQueries({ queryKey: ["member-applications"] });
      queryClient.invalidateQueries({ queryKey: ["members"] });
      queryClient.invalidateQueries({ queryKey: ["membership-dues"] });
    },
    onError: (error: ApiError) => toast.error(error.message || "आवेदन अद्यावधिक गर्न सकिएन"),
  });

  const applications = data?.data ?? [];

  return (
    <PermissionGate permission={PERMISSIONS.MEMBERS_READ}>
      <div className="space-y-6">
        <PageHeader
          title="सदस्यता आवेदन"
          description="नयाँ सदस्यता आवेदनहरू समीक्षा गर्नुहोस् र निर्णयको स्थिति अद्यावधिक गर्नुहोस्।"
          actions={<Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className="mr-2 h-4 w-4" />रिफ्रेस</Button>}
        />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <Button key={filter.value} size="sm" variant={status === filter.value ? "default" : "outline"} onClick={() => setStatus(filter.value)}>
              {filter.label}
            </Button>
          ))}
        </div>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />आवेदनहरू लोड हुँदैछन्…</div>
        ) : isError ? (
          <Card><CardContent className="py-10 text-center text-sm text-destructive">आवेदनहरू लोड गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।</CardContent></Card>
        ) : applications.length === 0 ? (
          <Card><CardContent className="py-14 text-center"><Clock3 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">कुनै आवेदन भेटिएन</p><p className="mt-1 text-sm text-muted-foreground">छनोट गरिएको स्थितिमा आवेदन छैन।</p></CardContent></Card>
        ) : (
          <div className="grid gap-4">
            {applications.map((application) => (
              <Card key={application.id}>
                <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{application.fullName}</h2>
                      <Badge variant={application.status === "APPROVED" ? "success" : application.status === "REJECTED" ? "destructive" : "secondary"}>{statusLabel[application.status]}</Badge>
                    </div>
                    <div className="grid gap-x-8 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
                      <p>फोन: {application.phone}</p>
                      {application.email && <p>इमेल: {application.email}</p>}
                      {application.address && <p>ठेगाना: {application.address}</p>}
                      {application.occupation && <p>पेशा: {application.occupation}</p>}
                      {application.employer && <p>रोजगारदाता: {application.employer}</p>}
                      <p>आवेदन मिति: {new Date(application.createdAt).toLocaleDateString("ne-NP")}</p>
                      {application.memberId && <p className="font-medium text-success">सदस्य रेकर्ड सिर्जना भइसकेको छ</p>}
                    </div>
                    {application.notes && <p className="rounded-lg bg-muted p-3 text-sm">{application.notes}</p>}
                  </div>
                  <PermissionGate permission={PERMISSIONS.MEMBERS_WRITE} fallback={null}>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {(application.status === "PENDING" || (application.status === "APPROVED" && !application.memberId)) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {!application.branchId && (
                            <Select value={branchAssignments[application.id] ?? ""} onValueChange={(value) => setBranchAssignments((current) => ({ ...current, [application.id]: value }))}>
                              <SelectTrigger className="w-48"><SelectValue placeholder="शाखा छान्नुहोस्" /></SelectTrigger>
                              <SelectContent>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent>
                            </Select>
                          )}
                          <Button size="sm" disabled={review.isPending || (!application.branchId && !branchAssignments[application.id])} onClick={() => review.mutate({ id: application.id, action: "APPROVE", branchId: application.branchId ?? branchAssignments[application.id] })}><UserRoundCheck className="mr-1 h-4 w-4" />सदस्य बनाउनुहोस्</Button>
                        </div>
                      )}
                      {application.status === "PENDING" && <Button size="sm" variant="destructive" disabled={review.isPending} onClick={() => review.mutate({ id: application.id, action: "REJECTED" })}><X className="mr-1 h-4 w-4" />अस्वीकृत</Button>}
                      {application.memberId && <Button size="sm" variant="outline" asChild><Link href={`/dashboard/members/${application.memberId}`}>सदस्य प्रोफाइल</Link></Button>}
                      {application.status === "REJECTED" && <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: application.id, action: "PENDING" })}>पुनः खोल्नुहोस्</Button>}
                    </div>
                  </PermissionGate>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {data?.pagination && data.pagination.total > applications.length && (
          <p className="text-center text-xs text-muted-foreground">पहिलो {applications.length} मध्ये कुल {data.pagination.total} आवेदन।</p>
        )}
      </div>
    </PermissionGate>
  );
}
