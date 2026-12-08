"use client";

import { useTranslations } from "next-intl";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/dashboard/page-header";
import { PermissionGate } from "@/components/auth/permission-gate";
import { Link } from "@/lib/i18n-navigation";
import { PERMISSIONS } from "@/lib/rbac";
import { api, type ApiResponse, ApiError } from "@/lib/api-client";
import { useState } from "react";

export default function SettingsPage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [orgForm, setOrgForm] = useState<Record<string, string> | null>(null);

  const { data: orgSettings, isLoading: orgLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Record<string, string>>>("/settings");
      return data.data;
    },
  });

  const formValues = orgForm ?? orgSettings ?? {};

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, string>) => {
      await api.put("/settings", payload);
    },
    onSuccess: () => {
      toast.success(t("settings.save"));
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (err: ApiError) => toast.error(err.message),
  });

  const { data: branches } = useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data } = await api.get<{ id: string; name: string }[]>("/branches");
      return data;
    },
  });

  return (
    <PermissionGate permission={PERMISSIONS.SETTINGS_MANAGE}>
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("subtitle")} />
        <Tabs defaultValue="organisation">
          <TabsList>
            <TabsTrigger value="organisation">{t("tabs.organisation")}</TabsTrigger>
            <TabsTrigger value="branches">{t("tabs.branches")}</TabsTrigger>
            <TabsTrigger value="security">{t("tabs.security")}</TabsTrigger>
            <TabsTrigger value="integrations">{t("tabs.integrations")}</TabsTrigger>
          </TabsList>
          <TabsContent value="organisation">
            <Card>
              <CardHeader>
                <CardTitle>{t("organisation.title")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {orgLoading ? (
                  <div className="col-span-2 flex items-center justify-center py-8"><Loader2 className="h-4 w-4 animate-spin" /></div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="org-name">{t("organisation.name")}</Label>
                      <Input id="org-name" value={formValues.name || ""} onChange={(e) => setOrgForm(p => ({ ...(p ?? orgSettings ?? {}), name: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="org-name-ne">{t("organisation.nameNepali")}</Label>
                      <Input id="org-name-ne" className="font-devanagari" value={formValues.nameNepali || ""} onChange={(e) => setOrgForm(p => ({ ...(p ?? orgSettings ?? {}), nameNepali: e.target.value }))} />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="org-tagline">{t("organisation.tagline")}</Label>
                      <Input id="org-tagline" value={formValues.tagline || ""} onChange={(e) => setOrgForm(p => ({ ...(p ?? orgSettings ?? {}), tagline: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="org-email">{t("organisation.email")}</Label>
                      <Input id="org-email" type="email" value={formValues.email || ""} onChange={(e) => setOrgForm(p => ({ ...(p ?? orgSettings ?? {}), email: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="org-phone">{t("organisation.phone")}</Label>
                      <Input id="org-phone" value={formValues.phone || ""} onChange={(e) => setOrgForm(p => ({ ...(p ?? orgSettings ?? {}), phone: e.target.value }))} />
                    </div>
                    <div className="sm:col-span-2">
                      <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate(formValues)}>
                        {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {tCommon("save")}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="branches">
            <Card>
              <CardHeader>
                <CardTitle>{t("branches.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {branches ? `${branches.length} शाखा` : t("branches.description")}
                </p>
                <Button className="mt-4" asChild>
                  <Link href="/dashboard/branches">{t("branches.manage")}</Link>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="security">
            <Card>
              <CardHeader>
                <CardTitle>{t("security.title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <SettingRow title={t("security.twoFactor")} description={t("security.twoFactorDesc")} action={<Button variant="outline">{t("security.enforce")}</Button>} />
                <Separator />
                <SettingRow title={t("security.sessionTimeout")} description={t("security.sessionTimeoutDesc")} action={<Button variant="outline">{t("security.configure")}</Button>} />
                <Separator />
                <SettingRow title={t("security.auditLog")} description={t("security.auditLogDesc")} action={<Button variant="outline">{t("security.adjust")}</Button>} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="integrations">
            <Card>
              <CardHeader>
                <CardTitle>{t("integrations.title")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {[
                  { name: "eSewa", enabled: true },
                  { name: "Khalti", enabled: true },
                  { name: "Sentry", enabled: false },
                  { name: "Better Stack", enabled: false },
                  { name: "Cloudflare R2", enabled: true },
                  { name: "Twilio SMS", enabled: false },
                ].map((i) => (
                  <div key={i.name} className="flex items-center justify-between rounded-md border p-4">
                    <div>
                      <p className="font-medium">{i.name}</p>
                      <p className="text-xs text-muted-foreground">{i.enabled ? t("integrations.connected") : t("integrations.notConfigured")}</p>
                    </div>
                    <Button variant={i.enabled ? "outline" : "default"} size="sm">
                      {i.enabled ? t("integrations.manage") : t("integrations.connect")}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </PermissionGate>
  );
}

function SettingRow({ title, description, action }: { title: string; description: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
