// Journal API Service
import { apiFetch } from "./api";
import {
  Journal,
  JournalHead,
  JournalDirection,
  JournalGroupType,
  JournalHeadLevel,
  JournalStatus,
  JournalHeadResponse,
  JournalHeadsListResponse,
  JournalResponse,
  JournalsListResponse,
  PaginationMeta,
  PaymentMode,
  PaymentType,
  JournalCategory,
  PaymentAccount,
  ReferenceInvoice,
} from "../types/journal";

type JournalHeadsPayload = { journalHeads: JournalHead[] } | JournalHead[];
type JournalListPayload = { data: Journal[]; meta: PaginationMeta; summary?: JournalsListResponse["summary"] } | Journal[];

export interface GetJournalsParams {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  status?: JournalStatus;
  journalHeadId?: string;
  fromDate?: string;
  toDate?: string;
  agencyId?: string;
  categoryId?: string;
}

export interface CreateJournalHeadPayload {
  name: string;
  type?: JournalDirection | null;
  groupType?: JournalGroupType | null;
  headType?: JournalHeadLevel;
  parentId?: string | null;
}

export interface UpdateJournalHeadPayload {
  name?: string;
  type?: JournalDirection | null;
  groupType?: JournalGroupType | null;
  headType?: JournalHeadLevel;
  parentId?: string | null;
  isActive?: boolean;
}

export interface CreateJournalPayload {
  branchId: string;
  journalHeadId: string;
  categoryId?: string | null;
  /** Voucher direction: INWARD or OUTWARD (also accepted as `type`). */
  direction?: "INWARD" | "OUTWARD";
  type?: "INWARD" | "OUTWARD";
  amount: number;
  gstPercent?: number | null;
  cgstAmount?: number | null;
  sgstAmount?: number | null;
  igstAmount?: number | null;
  isRcm?: boolean;
  referenceSaleId?: string | null;
  referencePurchaseId?: string | null;
  paymentMode: PaymentMode;
  paymentThrough?: PaymentType;
  paymentAccountId?: string | null;
  remarks?: string;
  journalDate?: string;
  isTdsApplicable?: boolean | null;
  tdsPercent?: number | null;
  tdsAmount?: number | null;
  tdsCategoryId?: string | null;
  isTcsApplicable?: boolean | null;
  tcsPercent?: number | null;
  tcsAmount?: number | null;
  tcsCategoryId?: string | null;
}

export interface UpdateJournalPayload {
  branchId?: string;
  journalHeadId?: string;
  categoryId?: string | null;
  direction?: "INWARD" | "OUTWARD";
  type?: "INWARD" | "OUTWARD";
  amount?: number;
  gstPercent?: number | null;
  cgstAmount?: number | null;
  sgstAmount?: number | null;
  igstAmount?: number | null;
  isRcm?: boolean;
  referenceSaleId?: string | null;
  referencePurchaseId?: string | null;
  paymentMode?: PaymentMode;
  paymentThrough?: PaymentType;
  paymentAccountId?: string | null;
  remarks?: string;
  journalDate?: string;
  isTdsApplicable?: boolean | null;
  tdsPercent?: number | null;
  tdsAmount?: number | null;
  tdsCategoryId?: string | null;
  isTcsApplicable?: boolean | null;
  tcsPercent?: number | null;
  tcsAmount?: number | null;
  tcsCategoryId?: string | null;
}

export const journalHeadApi = {
  async list(params?: { search?: string; type?: JournalDirection; headType?: JournalHeadLevel; isActive?: boolean }): Promise<{ success: boolean; message: string; data?: JournalHeadsListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append("search", params.search);
    if (params?.type) queryParams.append("type", params.type);
    if (params?.headType) queryParams.append("headType", params.headType);
    if (params?.isActive !== undefined) queryParams.append("isActive", String(params.isActive));

    const query = queryParams.toString();
    const url = query ? `/api/journal/heads?${query}` : "/api/journal/heads";
    return apiFetch<JournalHeadsPayload>(url).then((response) => {
      const raw = response.data;
      // Normalize wrapped or flat array responses.
      if (Array.isArray(raw)) {
        return { success: response.success, message: response.message, data: { journalHeads: raw } };
      }
      if (raw && Array.isArray(raw.journalHeads)) {
        return { success: response.success, message: response.message, data: { journalHeads: raw.journalHeads } };
      }
      return { success: response.success, message: response.message, data: undefined };
    });
  },

  async getById(journalHeadId: string): Promise<{ success: boolean; message: string; data?: JournalHeadResponse }> {
    return apiFetch<JournalHeadResponse>(`/api/journal/head/${journalHeadId}`);
  },

  async create(payload: CreateJournalHeadPayload): Promise<{ success: boolean; message: string; data?: JournalHeadResponse }> {
    return apiFetch<JournalHeadResponse>("/api/journal/head/create", {
      method: "POST",
      body: payload,
    });
  },

  async update(journalHeadId: string, payload: UpdateJournalHeadPayload): Promise<{ success: boolean; message: string; data?: JournalHeadResponse }> {
    return apiFetch<JournalHeadResponse>(`/api/journal/head/${journalHeadId}`, {
      method: "PUT",
      body: payload,
    });
  },

  async remove(journalHeadId: string): Promise<{ success: boolean; message: string }> {
    return apiFetch(`/api/journal/head/${journalHeadId}`, {
      method: "DELETE",
    });
  },
};

export interface JournalCategoryPayload {
  name: string;
  isActive?: boolean;
  journalHeadId?: string | null;
  isTdsApplicable?: boolean | null;
  isTcsApplicable?: boolean | null;
  branchId?: string | null;
}

export const journalCategoryApi = {
  async list(params?: { search?: string; isActive?: boolean; journalHeadId?: string }) {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);
    if (params?.isActive !== undefined) query.set("isActive", String(params.isActive));
    if (params?.journalHeadId) query.set("journalHeadId", params.journalHeadId);
    const suffix = query.toString() ? `?${query}` : "";
    return apiFetch<{ categories: JournalCategory[] }>(`/api/journal/categories${suffix}`);
  },
  async listTax(kind: "TDS" | "TCS") {
    return apiFetch<{ categories: JournalCategory[] }>(`/api/journal/tax-categories?kind=${kind}`);
  },
  async listExpense() {
    return apiFetch<{ categories: JournalCategory[] }>("/api/journal/expense-categories");
  },
  async createExpenseLedger(name: string) {
    return apiFetch<{ category: JournalCategory }>("/api/journal/expense-ledgers", {
      method: "POST",
      body: { name },
    });
  },
  async create(payload: JournalCategoryPayload) {
    return apiFetch<{ category: JournalCategory }>("/api/journal/category/create", { method: "POST", body: payload });
  },
  async update(categoryId: string, payload: Partial<JournalCategoryPayload>) {
    return apiFetch<{ category: JournalCategory }>(`/api/journal/category/${categoryId}`, { method: "PUT", body: payload });
  },
  async remove(categoryId: string) {
    return apiFetch<{ category: JournalCategory }>(`/api/journal/category/${categoryId}`, { method: "DELETE" });
  },
};

export const journalApi = {
  async getAll(params?: GetJournalsParams, signal?: AbortSignal): Promise<{ success: boolean; message: string; data?: JournalsListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.status) queryParams.append("status", params.status);
    if (params?.journalHeadId) queryParams.append("journalHeadId", params.journalHeadId);
    if (params?.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params?.categoryId) queryParams.append("categoryId", params.categoryId);
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);

    const query = queryParams.toString();
    const url = query ? `/api/journal/all?${query}` : "/api/journal/all";
    return apiFetch<JournalListPayload>(url, { signal }).then((response) => {
      const raw = response.data;
      // Backend may wrap as { data: [...], meta } (current) or return a flat array (legacy).
      // Normalize so the page always sees the wrapped shape.
      if (Array.isArray(raw)) {
        return {
          success: response.success,
          message: response.message,
          data: { journals: raw, meta: undefined, pagination: undefined },
        };
      }
      if (raw && Array.isArray(raw.data)) {
        return {
          success: response.success,
          message: response.message,
          data: {
            journals: raw.data,
            meta: raw.meta,
            pagination: raw.meta,
            summary: raw.summary,
          },
        };
      }
      return {
        success: response.success,
        message: response.message,
        data: undefined,
      };
    });
  },

  // Sale and purchase invoices for the reference field, newest first
  async referenceInvoices(params: { branchId: string; search?: string }) {
    const query = new URLSearchParams({ branchId: params.branchId });
    if (params.search?.trim()) query.append("search", params.search.trim());
    return apiFetch<{ invoices: ReferenceInvoice[] }>(`/api/journal/reference-invoices?${query.toString()}`);
  },

  // Cash and bank accounts of a branch for the payment account field
  async paymentAccounts(branchId: string) {
    const query = new URLSearchParams({ branchId });
    return apiFetch<{ accounts: PaymentAccount[] }>(`/api/journal/payment-accounts?${query.toString()}`);
  },

  async getById(journalId: string): Promise<{ success: boolean; message: string; data?: JournalResponse }> {
    return apiFetch<JournalResponse>(`/api/journal/${journalId}`);
  },

  async create(payload: CreateJournalPayload): Promise<{ success: boolean; message: string; data?: JournalResponse }> {
    return apiFetch<JournalResponse>("/api/journal/create", {
      method: "POST",
      body: payload,
    });
  },

  async update(journalId: string, payload: UpdateJournalPayload): Promise<{ success: boolean; message: string; data?: JournalResponse }> {
    return apiFetch<JournalResponse>(`/api/journal/${journalId}`, {
      method: "PUT",
      body: payload,
    });
  },

  async approve(journalId: string): Promise<{ success: boolean; message: string; data?: JournalResponse }> {
    return apiFetch<JournalResponse>(`/api/journal/${journalId}/approve`, {
      method: "PATCH",
    });
  },

  async reject(journalId: string, remarks?: string): Promise<{ success: boolean; message: string; data?: JournalResponse }> {
    return apiFetch<JournalResponse>(`/api/journal/${journalId}/reject`, {
      method: "PATCH",
      body: remarks ? { remarks } : {},
    });
  },
};
