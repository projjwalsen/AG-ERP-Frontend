// Agency API Service
import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import { Agency, AgencyAddress, AgenciesListResponse, AgencyResponse, PaginationMeta } from "../types/agency";

export interface GetAgenciesParams {
  page?: number;
  limit?: number;
  search?: string;
  type?: "VENDOR" | "CLIENT" | "BOTH";
  branch?: string;
  branchId?: string;
}

export interface CreateAgencyPayload {
  name: string;
  type: "VENDOR" | "CLIENT" | "BOTH";
  gstin?: string | null;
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
  isTdsApplicable?: boolean | null;
  isTcsApplicable?: boolean | null;
  creditPeriodEnabled?: boolean;
  creditPeriodDays?: number | null;
  creditLimitEnabled?: boolean;
  creditLimit?: number | null;
  branches?: { branchId: string; openingBalance?: number }[];
  /** The full list of extra addresses. Leave out to keep the stored ones. */
  addresses?: AgencyAddress[];
}

export interface UpdateAgencyPayload {
  name?: string;
  type?: "VENDOR" | "CLIENT" | "BOTH";
  gstin?: string | null;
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
  isTdsApplicable?: boolean | null;
  isTcsApplicable?: boolean | null;
  creditPeriodEnabled?: boolean;
  creditPeriodDays?: number | null;
  creditLimitEnabled?: boolean;
  creditLimit?: number | null;
  branches?: { branchId: string; openingBalance?: number }[];
  /** The full list of extra addresses. Leave out to keep the stored ones. */
  addresses?: AgencyAddress[];
}

export const agencyApi = {
  async getAll(params?: GetAgenciesParams): Promise<{ success: boolean; message: string; data?: AgenciesListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);
    if (params?.type) queryParams.append("type", params.type);
    if (params?.branch) queryParams.append("branch", params.branch);
    if (params?.branchId) queryParams.append("branchId", params.branchId);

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

  // Fetch every page for the given filters and return one combined list.
  // getAll() alone returns a single page (100 rows by default), so callers
  // that filter the result — e.g. VENDOR/BOTH for a dropdown — would
  // silently lose records that fall on later pages.
  async getAllPages(params?: GetAgenciesParams): Promise<{ success: boolean; message: string; data?: AgenciesListResponse }> {
    const limit = params?.limit ?? 200;
    const first = await agencyApi.getAll({ ...params, page: 1, limit });
    if (!first.success || !first.data) return first;

    const agencies = [...(first.data.agencies || [])];
    const totalPages = first.data.meta?.totalPages ?? 1;
    for (let page = 2; page <= totalPages; page += 1) {
      const res = await agencyApi.getAll({ ...params, page, limit });
      if (res.success && res.data?.agencies) agencies.push(...res.data.agencies);
    }

    return {
      success: true,
      message: first.message,
      data: { agencies, meta: first.data.meta, pagination: first.data.meta },
    };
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
    if (params?.branchId) queryParams.append("branchId", params.branchId);

    return fetchBlob(`api/agencies/all?${queryParams.toString()}`, "agencies.xlsx");
  },
};