import { api, type ApiResponse, type Paginated } from "@/lib/api-client";

export type MemberApplication = {
  id: string;
  fullName: string;
  email?: string;
  phone: string;
  address?: string;
  branchId?: string;
  occupation?: string;
  employer?: string;
  notes?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  memberId?: string;
  createdAt: string;
  updatedAt: string;
};

export const memberApplicationsService = {
  async list(params: { page?: number; pageSize?: number; status?: string } = {}) {
    const { data } = await api.get<Paginated<MemberApplication>>("/member-applications", { params });
    return data;
  },
  async approve(id: string, branchId?: string) {
    const { data } = await api.post<ApiResponse<{ id: string; membershipNumber: string; fullName: string }>>(
      `/member-applications/${id}/approve`,
      branchId ? { branchId } : {},
    );
    return data.data;
  },
  async review(id: string, status: Exclude<MemberApplication["status"], "APPROVED">) {
    const { data } = await api.patch<ApiResponse<MemberApplication>>(
      `/member-applications/${id}/review`,
      { status },
    );
    return data.data;
  },
};
