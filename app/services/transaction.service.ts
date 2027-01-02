// Transaction API Service — matches AG-ERP-Backend/src/modules/transaction
import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import type { RevenueTransactionsResponse } from "@/app/types/revenue";
import {
  Transaction,
  TransactionsListResponse,
  TransactionResponse,
  AgencyOutstanding,
  TransactionDirection,
  GetTransactionsParams,
  CreateTransactionPayload,
  CreateAdvancePayload,
  ApplicableAdvancePreview,
  UpdateTransactionPayload,
  OutstandingInvoice,
  FifoPreviewResponse,
} from "@/app/types/transaction";

export interface GetOutstandingParams {
  agencyId?: string;
  branchId?: string;
  direction?: TransactionDirection;
}

export interface GetOutstandingInvoicesParams {
  agencyId?: string;
  branchId?: string;
  direction?: TransactionDirection;
  search?: string;
}

export interface PreviewFifoParams {
  primaryAgencyId?: string;
  thirdPartyAgencyId?: string;
  branchId?: string;
  direction?: TransactionDirection;
  amount?: number;
}

export const transactionApi = {
  async getRevenue(params: { page?: number; limit?: number; branchId?: string; fromDate?: string; toDate?: string; search?: string }, signal?: AbortSignal): Promise<{ success: boolean; message: string; data?: RevenueTransactionsResponse }> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.branchId) query.set("branchId", params.branchId);
    if (params.fromDate) query.set("fromDate", params.fromDate);
    if (params.toDate) query.set("toDate", params.toDate);
    if (params.search?.trim()) query.set("search", params.search.trim());
    return apiFetch<RevenueTransactionsResponse>(`api/transactions/revenue?${query.toString()}`, { signal });
  },

  async exportRevenue(params: { branchId?: string; fromDate?: string; toDate?: string; search?: string }): Promise<{ blob: Blob; filename: string }> {
    const query = new URLSearchParams({ export: "true" });
    if (params.branchId) query.set("branchId", params.branchId);
    if (params.fromDate) query.set("fromDate", params.fromDate);
    if (params.toDate) query.set("toDate", params.toDate);
    if (params.search?.trim()) query.set("search", params.search.trim());
    return fetchBlob(`api/transactions/revenue?${query.toString()}`, "inward_revenue_transactions.xlsx");
  },

  /**
   * GET /api/transactions/all
   * Returns { success, message, data: { data: Transaction[], meta } }
   */
  async getAll(
    params?: GetTransactionsParams
  ): Promise<{
    success: boolean;
    message: string;
    data?: TransactionsListResponse;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params?.status) queryParams.append("status", params.status);
    if (params?.direction) queryParams.append("direction", params.direction);
    if (params?.paymentType) queryParams.append("paymentType", params.paymentType);
    if (params?.settlementType) queryParams.append("settlementType", params.settlementType);
    if (params?.paymentMode) queryParams.append("paymentMode", params.paymentMode);
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);
    if (params?.suspenseAccount !== undefined) {
      queryParams.append("suspenseAccount", String(params.suspenseAccount));
    }

    const query = queryParams.toString();
    const url = query ? `api/transactions/all?${query}` : "api/transactions/all";
    return apiFetch<TransactionsListResponse>(url);
  },

  /**
   * GET /api/transactions/:transactionId
   * Returns { success, message, data: Transaction }
   */
  async getById(
    transactionId: string
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>(`api/transactions/${transactionId}`);
  },

  /**
   * POST /api/transactions/create
   * Returns { success, message, data: Transaction }
   */
  async create(
    payload: CreateTransactionPayload
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>("api/transactions/create", {
      method: "POST",
      body: payload,
    });
  },

  /**
   * POST /api/transactions/advance
   * Advance Payment (OUTWARD + purchaseOrderId) or Advance Receipt
   * (INWARD + salesOrderId). Settlement is LUMPSUM | THIRD_PARTY only.
   */
  async createAdvance(
    payload: CreateAdvancePayload
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>("api/transactions/advance", {
      method: "POST",
      body: payload,
    });
  },

  /**
   * PATCH /api/transactions/update/:transactionId
   * Returns { success, message, data: Transaction }
   */
  async applicableAdvances(params: {
    agencyId: string;
    branchId: string;
    direction: TransactionDirection;
    purchaseOrderId?: string;
    salesOrderId?: string;
    invoiceTotal?: number;
    applyAdvance?: boolean;
  }): Promise<{ success: boolean; message: string; data?: ApplicableAdvancePreview }> {
    const query = new URLSearchParams({
      agencyId: params.agencyId,
      branchId: params.branchId,
      direction: params.direction,
      applyAdvance: params.applyAdvance ? "true" : "false",
    });
    if (params.purchaseOrderId) query.set("purchaseOrderId", params.purchaseOrderId);
    if (params.salesOrderId) query.set("salesOrderId", params.salesOrderId);
    if (params.invoiceTotal != null) query.set("invoiceTotal", String(params.invoiceTotal));
    return apiFetch<ApplicableAdvancePreview>(
      `api/transactions/advances/applicable?${query.toString()}`
    );
  },

  async update(
    transactionId: string,
    payload: UpdateTransactionPayload
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>(
      `api/transactions/update/${transactionId}`,
      { method: "PATCH", body: payload }
    );
  },

  /**
   * PATCH /api/transactions/:transactionId/approve
   * Returns { success, message, data: Transaction }
   */
  async approve(
    transactionId: string
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>(
      `api/transactions/${transactionId}/approve`,
      { method: "PATCH" }
    );
  },

  /**
   * PATCH /api/transactions/:transactionId/reject
   * Body: { remarks: string }
   * Returns { success, message, data: Transaction }
   */
  async reject(
    payload: { transactionId: string; remarks: string }
  ): Promise<{ success: boolean; message: string; data?: TransactionResponse }> {
    return apiFetch<TransactionResponse>(
      `api/transactions/${payload.transactionId}/reject`,
      { method: "PATCH", body: { remarks: payload.remarks } }
    );
  },

  /**
   * GET /api/transactions/outstanding?agencyId=...&branchId=...&direction=...
   * Returns { success, message, data: AgencyOutstanding }
   */
  async getOutstanding(
    params: GetOutstandingParams
  ): Promise<{ success: boolean; message: string; data?: AgencyOutstanding }> {
    const queryParams = new URLSearchParams();
    if (params.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params.branchId) queryParams.append("branchId", params.branchId);
    if (params.direction) queryParams.append("direction", params.direction);
    const query = queryParams.toString();
    const url = query
      ? `api/transactions/outstanding?${query}`
      : "api/transactions/outstanding";
    return apiFetch<AgencyOutstanding>(url);
  },

  /**
   * GET /api/transactions/invoices?agencyId=...&branchId=...&direction=...
   *
   * Returns the outstanding invoices (Sales for INWARD, Purchases for
   * OUTWARD) eligible for an invoice-to-invoice settlement against the
   * given agency + branch. Each row carries `outstandingAmount` — the
   * amount the form must use as the transaction total. The list is
   * already filtered server-side to drop zero-outstanding entries.
   *
   * NOTE: the backend spreads the underlying Prisma row, so the wire
   * shape is "Sale-shaped" or "Purchase-shaped". The slice / form
   * normalises both into `OutstandingInvoice` via the field extractor
   * (see `castInvoice` in transactionsSlice).
   */
  async getOutstandingInvoices(
    params: GetOutstandingInvoicesParams
  ): Promise<{ success: boolean; message: string; data?: OutstandingInvoice[] }> {
    const queryParams = new URLSearchParams();
    if (params.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params.branchId) queryParams.append("branchId", params.branchId);
    if (params.direction) queryParams.append("direction", params.direction);
    if (params.search) queryParams.append("search", params.search);
    const query = queryParams.toString();
    const url = query
      ? `api/transactions/invoices?${query}`
      : "api/transactions/invoices";
    return apiFetch<OutstandingInvoice[]>(url);
  },

  /**
   * POST /api/transactions/preview-fifo
   *
   * Read-only pre-flight for a lumpsum settlement: returns the FIFO
   * allocation the backend will produce on approval, including a
   * `canProceed` flag and a `reason` string when one of the two
   * agencies doesn't have enough outstanding.
   */
  async previewFifoAllocation(
    payload: PreviewFifoParams
  ): Promise<{ success: boolean; message: string; data?: FifoPreviewResponse }> {
    return apiFetch<FifoPreviewResponse>("api/transactions/preview-fifo", {
      method: "POST",
      body: payload,
    });
  },

  // GET /api/transactions/all?export=true
  // Streams the full transactions list as an .xlsx file (no pagination).
  async exportExcel(params?: Omit<GetTransactionsParams, "page" | "limit">): Promise<{ blob: Blob; filename: string }> {
    const queryParams = new URLSearchParams();
    queryParams.append("export", "true");
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);
    if (params?.paymentMode) queryParams.append("paymentMode", params.paymentMode);
    if (params?.search) queryParams.append("search", params.search);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params?.status) queryParams.append("status", params.status);
    if (params?.direction) queryParams.append("direction", params.direction);
    if (params?.paymentType) queryParams.append("paymentType", params.paymentType);
    if (params?.settlementType) queryParams.append("settlementType", params.settlementType);
    if (params?.suspenseAccount !== undefined) {
      queryParams.append("suspenseAccount", String(params.suspenseAccount));
    }

    return fetchBlob(`api/transactions/all?${queryParams.toString()}`, "transactions.xlsx");
  },
};

// Re-export the type so service consumers can import everything from one place.
export type { Transaction };
