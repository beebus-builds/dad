"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { AlertCircle, CalendarClock, CheckCircle2, CreditCard, Loader2, Users } from "lucide-react";
import { Link } from "@/lib/i18n-navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { PermissionGate } from "@/components/auth/permission-gate";
import { PERMISSIONS } from "@/lib/rbac";
import { useLocaleFormat } from "@/lib/use-locale-format";
import { membershipDuesService, type MembershipAttentionItem } from "@/services/membership-dues-service";
import { ApiError } from "@/lib/api-client";

export default function MembershipDuesPage() {
  const t = useTranslations("membershipDues");
  const { currency, date, number } = useLocaleFormat();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["membership-dues-overview"],
    queryFn: membershipDuesService.overview,
  });

  return (
    <PermissionGate permission={PERMISSIONS.MEMBERS_READ}>
      <div className="space-y-6">
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          actions={<Button asChild variant="outline" size="sm"><Link href="/dashboard/members">{t("viewMembers")}</Link></Button>}
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("loading")}</div>
        ) : isError ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{(error as ApiError).message || t("error")}</div>
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Metric title={t("totalMembers")} value={number(data.totalMembers)} detail={t("subtitle")} icon={Users} />
              <Metric title={t("activeMembers")} value={number(data.activeMembers)} detail={t("activeMembers")} icon={CheckCircle2} />
              <Metric title={t("expiredMembers")} value={number(data.expiredMembers)} detail={t("expiredMembers")} icon={AlertCircle} />
              <Metric title={t("expiringSoon")} value={number(data.expiringSoon)} detail={t("expiringSoon")} icon={CalendarClock} />
              <Metric title={t("noPaymentHistory")} value={number(data.noPaymentHistory)} detail={t("noPaymentHistory")} icon={CreditCard} />
              <Metric title={t("collectedThisMonth")} value={currency(data.collectedThisMonth, "NPR")} detail={`All-time collection: ${currency(data.collectedTotal, "NPR")}`} icon={CreditCard} />
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle>{t("attention")}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
                </div>
                <Badge variant="outline">{number(data.attention.length)} shown</Badge>
              </CardHeader>
              <CardContent>
                {data.attention.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">{t("noAttention")}</div>
                ) : (
                  <div className="divide-y">
                    {data.attention.map((member) => <AttentionRow key={member.id} member={member} date={date} t={t} />)}
                  </div>
                )}
              </CardContent>
            </Card>
            <p className="text-xs text-muted-foreground">
              “No payment history” means no completed payment record exists. It does not confirm that a member owes money; configure membership fee rules before treating it as an unpaid balance.
            </p>
          </>
        ) : null}
      </div>
    </PermissionGate>
  );
}

function Metric({ title, value, detail, icon: Icon }: { title: string; value: string; detail: string; icon: typeof Users }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-5">
        <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function AttentionRow({ member, date, t }: { member: MembershipAttentionItem; date: (value: string) => string; t: (key: string) => string }) {
  const variant = member.category === "EXPIRED" ? "destructive" : member.category === "EXPIRING" ? "warning" : "secondary";
  const label = member.category === "EXPIRED" ? t("expired") : member.category === "EXPIRING" ? t("expiring") : t("noPayment");
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <Link href={`/dashboard/members/${member.id}`} className="font-medium hover:underline">{member.fullName}</Link>
        <p className="text-xs text-muted-foreground">#{member.membershipNumber} · {member.branchName || "—"} · {member.phone}</p>
        {member.expiresAt && <p className="mt-1 text-xs text-muted-foreground">Expires {date(member.expiresAt)}</p>}
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={variant}>{label}</Badge>
        <Button asChild size="sm" variant="outline"><Link href={`/dashboard/members/${member.id}`}>{t("openMember")}</Link></Button>
      </div>
    </div>
  );
}
