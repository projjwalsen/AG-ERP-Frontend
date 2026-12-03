// Agency API Service
import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import { Agency, AgenciesListResponse, AgencyResponse, PaginationMeta } from "../types/agency";

export interface GetAgenciesParams {
  page?: number;
  limit?: number;
  search?: string;
  type?: "VENDOR" | "CLIENT" | "BOTH";
  branch?: string;
}

export interface CreateAgencyPayload {
  name: string;
  type: "VENDOR" | "CLIENT" | "BOTH";
  gstin?: string;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pinCode?: string;
  panNo?: string;
  branches?: { branchId: string; openingBalance?: number }[];
}

export interface UpdateAgencyPayload {
  name?: string;
  type?: "VENDOR" | "CLIENT" | "BOTH";
  gstin?: string;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pinCode?: string;
  panNo?: string;
  branches?: { branchId: string; openingBalance?: number }[];
}

export const agencyApi = {
  async getAll(params?: GetAgenciesParams): Promise<{ success: boolean; message: string; data?: AgenciesListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);
    if (params?.type) queryParams.append("type", params.type);
    if (params?.branch) queryParams.append("branch", params.branch);

    const query = queryParams.toString();
    const url = query ? `/api/agencies/all?${query}` : "/api/agencies/all";
    return apiFetch<{ agencies: Agency[]; meta: PaginationMeta }>(url).then((response) => ({
      success: response.success,
      message: response.message,
      data: response.data ? {
        agencies: response.data.agencies,
        meta: response.data.meta,
        pagination: response.data.meta, // Alias for compatibility
      } : undefined,
    }));
  },

  async getById(agencyId: string): Promise<{ success: boolean; message: string; data?: AgencyResponse }> {
    return apiFetch<AgencyResponse>(`/api/agencies/${agencyId}`);
  },

  async create(payload: CreateAgencyPayload): Promise<{ success: boolean; message: string; data?: AgencyResponse }> {
    return apiFetch<AgencyResponse>("/api/agencies/create", {
      method: "POST",
      body: payload,
    });
  },

  async update(agencyId: string, payload: UpdateAgencyPayload): Promise<{ success: boolean; message: string; data?: AgencyResponse }> {
    return apiFetch<AgencyResponse>(`/api/agencies/update/${agencyId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async updateStatus(agencyId: string, isActive: boolean): Promise<{ success: boolean; message: string }> {
    return apiFetch(`/api/agencies/update-status/${agencyId}`, {
      method: "PATCH",
      body: { isActive },
    });
  },

  // GET /api/agencies/all?export=true
  // Streams the full agencies list as an .xlsx file (no pagination).
  // Returns the Blob and the filename parsed from Content-Disposition
  // (defaults to "agencies.xlsx"). Use `downloadFile(...)` from `@/lib/download`
  // to save it.
  async exportExcel(params?: Omit<GetAgenciesParams, "page" | "limit">): Promise<{ blob: Blob; filename: string }> {
    const queryParams = new URLSearchParams();
    queryParams.append("export", "true");
    if (params?.search) queryParams.append("search", params.search);
    if (params?.type) queryParams.append("type", params.type);
    if (params?.branch) queryParams.append("branch", params.branch);

    return fetchBlob(`api/agencies/all?${queryParams.toString()}`, "agencies.xlsx");
  },
};