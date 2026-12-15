// Branch API Service
import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import { Branch, BranchesListResponse, BranchResponse, PaginationMeta } from "../types/branch";

export interface GetBranchesParams {
  page?: number;
  limit?: number;
  search?: string;
}

// Raw API response types
interface RawListResponse {
  success: boolean;
  message: string;
  data?: Branch[];
}

export const branchApi = {
  async getAll(params?: GetBranchesParams): Promise<{ success: boolean; message: string; data?: BranchesListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);

    const query = queryParams.toString();
    const url = query ? `/api/branches/all?${query}` : "/api/branches/all";
    return apiFetch<{ branches: Branch[]; meta: PaginationMeta }>(url).then((response) => ({
      success: response.success,
      message: response.message,
      data: response.data ? {
        branches: response.data.branches,
        meta: response.data.meta,
        pagination: response.data.meta,
      } : undefined,
    }));
  },

  // Backend may return either:
  //   data: Branch[]
  //   data: { branches: Branch[] }
  // Normalize to { branches: Branch[] } so every caller can rely on one shape.
  async getActive(): Promise<{ success: boolean; message: string; data?: { branches: Branch[] } }> {
    const response = await apiFetch<Branch[] | { branches?: Branch[] }>(
      `/api/branches/selection`
    );
    const raw = response.data;
    const branches = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.branches)
        ? raw.branches
        : [];
    return {
      success: response.success,
      message: response.message,
      data: response.success ? { branches } : undefined,
    };
  },

  async getById(branchId: string): Promise<{ success: boolean; message: string; data?: BranchResponse }> {
    return apiFetch<BranchResponse>(`/api/branches/${branchId}`);
  },

  async create(payload: CreateBranchPayload): Promise<{ success: boolean; message: string; data?: BranchResponse }> {
    return apiFetch<BranchResponse>("/api/branches/create", {
      method: "POST",
      body: payload,
    });
  },

  async update(branchId: string, payload: UpdateBranchPayload): Promise<{ success: boolean; message: string; data?: BranchResponse }> {
    return apiFetch<BranchResponse>(`/api/branches/update/${branchId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async updateStatus(branchId: string, isActive: boolean): Promise<{ success: boolean; message: string }> {
    return apiFetch(`/api/branches/update-status/${branchId}`, {
      method: "PATCH",
      body: { isActive },
    });
  },

  // GET /api/branches/all?export=true
  // Streams the full branches list as an .xlsx file (no pagination).
  async exportExcel(params?: Omit<GetBranchesParams, "page" | "limit">): Promise<{ blob: Blob; filename: string }> {
    const queryParams = new URLSearchParams();
    queryParams.append("export", "true");
    if (params?.search) queryParams.append("search", params.search);

    return fetchBlob(`api/branches/all?${queryParams.toString()}`, "branches.xlsx");
  },
};

export interface CreateBranchPayload {
  name: string;
  code: string;
  gstin: string;
  stateCode: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pinCode: string;
  phnNumber?: string;
  email?: string;
}

export interface UpdateBranchPayload {
  name?: string;
  code?: string;
  gstin?: string;
  stateCode?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  phnNumber?: string;
  email?: string;
}