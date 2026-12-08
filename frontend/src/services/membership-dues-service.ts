import { api, type ApiResponse } from "@/lib/api-client";

export type MembershipAttentionItem = {
  id: string;
  fullName: string;
  membershipNumber: string;
  phone: string;
  branchName: string;
  tier: string;
  status: string;
  expiresAt?: string;
  category: "EXPIRED" | "EXPIRING" | "NO_PAYMENT";
};

export type MembershipDuesOverview = {
  totalMembers: number;
  activeMembers: number;
  expiredMembers: number;
  expiringSoon: number;
  noPaymentHistory: number;
  collectedThisMonth: number;
  collectedTotal: number;
  attention: MembershipAttentionItem[];
};

export const membershipDuesService = {
  async overview(): Promise<MembershipDuesOverview> {
    const { data } = await api.get<ApiResponse<MembershipDuesOverview>>("/membership-dues/overview");
    return data.data;
  },
};
