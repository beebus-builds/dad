import { api, type ApiResponse, type Paginated } from "@/lib/api-client";
import type { Workplace, WorkplaceBranchOption, WorkplaceCandidate, WorkplaceMember } from "@/types";

export type WorkplaceInput = {
  name: string;
  industry?: string;
  registrationNumber?: string;
  branchId: string;
  address?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  notes?: string;
};

export const workplaceService = {
  async list(params: { page?: number; pageSize?: number; search?: string; status?: string } = {}) {
    const { data } = await api.get<Paginated<Workplace>>("/workplaces", { params });
    return data;
  },
  async branches(): Promise<WorkplaceBranchOption[]> {
    const { data } = await api.get<ApiResponse<WorkplaceBranchOption[]>>("/workplaces/branches");
    return data.data;
  },
  async create(payload: WorkplaceInput): Promise<Workplace> {
    const { data } = await api.post<ApiResponse<Workplace>>("/workplaces", payload);
    return data.data;
  },
  async update(id: string, payload: Partial<WorkplaceInput & { status: "ACTIVE" | "INACTIVE" }>): Promise<Workplace> {
    const { data } = await api.patch<ApiResponse<Workplace>>(`/workplaces/${id}`, payload);
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/workplaces/${id}`);
  },
  async members(id: string): Promise<WorkplaceMember[]> {
    const { data } = await api.get<ApiResponse<WorkplaceMember[]>>(`/workplaces/${id}/members`);
    return data.data;
  },
  async candidates(id: string, search: string): Promise<WorkplaceCandidate[]> {
    const { data } = await api.get<ApiResponse<WorkplaceCandidate[]>>(`/workplaces/${id}/candidates`, { params: { search } });
    return data.data;
  },
  async assign(id: string, memberId: string, payload: { role: "WORKER" | "REPRESENTATIVE" }): Promise<void> {
    await api.post(`/workplaces/${id}/members/${memberId}`, payload);
  },
  async removeMember(id: string, memberId: string): Promise<void> {
    await api.delete(`/workplaces/${id}/members/${memberId}`);
  },
};
