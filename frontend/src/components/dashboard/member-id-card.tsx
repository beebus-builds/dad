"use client";

import { useLocale } from "next-intl";
import { CalendarDays, MapPin, Printer, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/utils";
import type { Member } from "@/types";

type Props = {
  member: Member;
};

export function MemberIdCard({ member }: Props) {
  const locale = useLocale();
  const nepali = locale === "ne";
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(nepali ? "ne-NP" : "en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));

  const labels = nepali
    ? {
        print: "सदस्यता कार्ड प्रिन्ट गर्नुहोस्",
        organisation: "श्रम जगरण",
        subtitle: "ट्रेड युनियन सदस्य परिचयपत्र",
        member: "सदस्य",
        number: "सदस्यता नं.",
        branch: "शाखा",
        joined: "सदस्य बनेको मिति",
        validUntil: "मान्य रहने मिति",
        noExpiry: "स्थायी सदस्यता",
        active: "सक्रिय",
        inactive: "निष्क्रिय",
        expired: "म्याद सकिएको",
        suspended: "निलम्बित",
        standard: "साधारण",
        lifetime: "आजीवन",
        honorary: "मानार्थ",
      }
    : {
        print: "Print membership card",
        organisation: "Shram Jagaran",
        subtitle: "TRADE UNION MEMBERSHIP CARD",
        member: "MEMBER",
        number: "MEMBERSHIP NO.",
        branch: "BRANCH",
        joined: "MEMBER SINCE",
        validUntil: "VALID UNTIL",
        noExpiry: "Lifetime membership",
        active: "ACTIVE",
        inactive: "INACTIVE",
        expired: "EXPIRED",
        suspended: "SUSPENDED",
        standard: "Standard",
        lifetime: "Lifetime",
        honorary: "Honorary",
      };

  const statusLabel = {
    ACTIVE: labels.active,
    INACTIVE: labels.inactive,
    EXPIRED: labels.expired,
    SUSPENDED: labels.suspended,
  }[member.status];

  const tierLabel = {
    STANDARD: labels.standard,
    LIFETIME: labels.lifetime,
    HONORARY: labels.honorary,
  }[member.tier];

  return (
    <section className="member-id-card space-y-3" aria-label={labels.subtitle}>
      <div className="member-id-card__actions flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          {labels.print}
        </Button>
      </div>

      <div className="relative mx-auto min-h-[245px] w-full max-w-2xl overflow-hidden rounded-2xl sm:aspect-[1.586] sm:min-h-0 border border-slate-700 bg-[#101d36] p-5 text-white shadow-xl sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[28px] border-white/[0.045]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-12 h-64 w-64 rounded-full border-[32px] border-rose-500/[0.12]" />

        <div className="relative flex h-full flex-col justify-between">
          <header className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/image/Logo.jpeg" alt="" className="h-full w-full object-contain" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-bold tracking-wide">{labels.organisation}</p>
                <p className="text-[9px] font-semibold tracking-[0.18em] text-blue-200 sm:text-[10px]">
                  {labels.subtitle}
                </p>
              </div>
            </div>
            <ShieldCheck className="h-7 w-7 shrink-0 text-emerald-300" aria-hidden="true" />
          </header>

          <div className="relative flex min-h-0 items-center gap-4 py-3 sm:gap-6">
            <Avatar className="h-16 w-16 shrink-0 rounded-xl border-2 border-white/25 sm:h-20 sm:w-20">
              {member.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
              <AvatarFallback className="rounded-xl bg-white/15 text-lg font-bold text-white">
                {getInitials(member.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-[9px] font-semibold tracking-[0.2em] text-blue-200">
                {labels.member}
              </p>
              <h2 className="truncate text-lg font-bold leading-tight sm:text-2xl">
                {member.fullName}
              </h2>
              {member.fullNameNepali && (
                <p className="mt-0.5 truncate text-xs text-blue-100/80 sm:text-sm">
                  {member.fullNameNepali}
                </p>
              )}
              <p className="mt-2 inline-flex rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-semibold tracking-wider">
                {tierLabel}
              </p>
            </div>
          </div>

          <footer className="relative grid grid-cols-2 gap-x-5 gap-y-2 border-t border-white/15 pt-3 text-[10px] sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[8px] font-semibold tracking-wider text-blue-200">{labels.number}</p>
              <p className="mt-0.5 truncate font-mono text-xs font-bold">{member.membershipNumber}</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[8px] font-semibold tracking-wider text-blue-200">{labels.branch}</p>
              <p className="mt-0.5 truncate text-xs font-semibold">{member.branchName || member.branchId}</p>
            </div>
            <div>
              <p className="text-[8px] font-semibold tracking-wider text-blue-200">{labels.joined}</p>
              <p className="mt-0.5 text-xs font-semibold">{formatDate(member.joinedAt)}</p>
            </div>
            <div>
              <p className="text-[8px] font-semibold tracking-wider text-blue-200">{labels.validUntil}</p>
              <p className="mt-0.5 text-xs font-semibold">
                {member.expiresAt ? formatDate(member.expiresAt) : labels.noExpiry}
              </p>
            </div>
          </footer>
          <div className="absolute right-0 top-[4.3rem] hidden items-center gap-1.5 text-[8px] font-bold tracking-wider text-emerald-200 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            {statusLabel}
          </div>
        </div>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <MapPin className="h-3.5 w-3.5" />
        {member.branchName || member.branchId}
        <span aria-hidden="true">·</span>
        <CalendarDays className="h-3.5 w-3.5" />
        {statusLabel}
      </p>
    </section>
  );
}
