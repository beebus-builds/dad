import { api, type ApiResponse } from "@/lib/api-client";

export type MembershipPayment = {
  id: string;
  receiptNumber: string;
  memberId: string;
  amount: number;
  currency: string;
  method: string;
  reference?: string;
  status: string;
  paidAt: string;
  validFrom?: string;
  validUntil?: string;
  notes?: string;
  createdAt: string;
};

export type CreateMembershipPayment = {
  amount: number;
  currency: string;
  method: string;
  reference?: string;
  paidAt?: string;
  validFrom?: string;
  validUntil?: string;
  notes?: string;
};

export const membershipPaymentService = {
  async list(memberId: string): Promise<MembershipPayment[]> {
    const { data } = await api.get<ApiResponse<MembershipPayment[]>>(`/members/${memberId}/payments`);
    return data.data;
  },
  async create(memberId: string, payload: CreateMembershipPayment): Promise<MembershipPayment> {
    const { data } = await api.post<ApiResponse<MembershipPayment>>(`/members/${memberId}/payments`, payload);
    return data.data;
  },
};
