// Purchase API Service - matches backend API contract
import { apiFetch, API_BASE_URL } from "./api";
import { Purchase, PurchasesListResponse } from "../types/purchase";

export type InvoiceAttachmentMeta = {
  hasAttachment: boolean;
  attachmentOriginalName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  attachmentUploadedAt?: string | null;
};

export interface GetPurchasesParams {
  page?: number;
  limit?: number;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  voucherType?: "PURCHASE" | "RCM_PURCHASE";
  branchId?: string;
  path?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}

/**
 * Mirrors POST /api/purchases/create. All string fields are sent through
 * verbatim — empty strings / undefined fields are removed at the slice
 * boundary so the wire payload matches the curl contract:
 *
 * {
 *   agencyId, branchId, invoiceNo,
 *   invoiceDate?, supplierInvoiceDate?, otherReference?,
 *   roundOffAmount?, remarks?,
 *   transport?: { purchaseOrderNo, purchaseOrderDate, receiptNoteNo,
 *                 receiptNoteDate, lrNo, dispatchThrough, destination,
 *                 vehicleOrFlightNo, portOfLoading, portOfDischarge,
 *                 countryTo, billOfEntryNo, billOfEntryDate, portCode },
 *   items: [{ productId, batchNo, quantity, unit, purchasePrice }]
 * }
 */
export interface PurchaseTransportDetails {
  purchaseOrderNo?: string;
  purchaseOrderDate?: string;
  receiptNoteNo?: string;
  receiptNoteDate?: string;
  lrNo?: string;
  lrDate?: string;
  dispatchThrough?: string;
  destination?: string;
  vehicleOrFlightNo?: string;
  portOfLoading?: string;
  portOfDischarge?: string;
  countryTo?: string;
  billOfEntryNo?: string;
  billOfEntryDate?: string;
  portCode?: string;
}

export interface CreatePurchasePayload {
  purchaseOrderId?: string;
  agencyId: string;
  branchId: string;
  invoiceNo: string;
  invoiceDate?: string;
  supplierInvoiceDate?: string;
  voucherType?: "PURCHASE" | "RCM_PURCHASE";
  isRcm?: boolean;
  otherReference?: string;
  roundOffAmount?: number;
  remarks?: string;
  path?: string;
  isTdsApplicable?: boolean | null;
  tdsPercent?: number | null;
  tdsAmount?: number | null;
  tdsCategoryId?: string | null;
  isTcsApplicable?: boolean | null;
  tcsPercent?: number | null;
  tcsAmount?: number | null;
  tcsCategoryId?: string | null;
  applyAdvance?: boolean;
  transport?: PurchaseTransportDetails;
  items?: {
    productId?: string;
    batchNo?: string;
    purchaseOrderItemId?: string;
    assetName?: string;
    quantity: number;
    unit: "KG" | "LTR" | "MT" | "NOS";
    purchasePrice: number;
    taxableAmount?: number;
    gstPercent?: number;
  }[];
}

export interface ApprovePurchasePayload {
  purchaseId: string;
}

export interface RejectPurchasePayload {
  purchaseId: string;
  remarks: string;
}

export const purchaseApi = {
  // GET /api/purchases/get-all
  async getAll(params?: GetPurchasesParams): Promise<{ success: boolean; message: string; data?: PurchasesListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.status) queryParams.append("status", params.status);
    if (params?.voucherType) queryParams.append("voucherType", params.voucherType);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.search?.trim()) queryParams.append("search", params.search.trim());
    if (params?.path?.trim()) queryParams.append("path", params.path.trim());
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);

    const query = queryParams.toString();
    const url = query ? `api/purchases/get-all?${query}` : "api/purchases/get-all";
    return apiFetch<PurchasesListResponse>(url);
  },

  // GET /api/purchases/:purchaseId
  async getById(purchaseId: string): Promise<{ success: boolean; message: string; data?: Purchase }> {
    return apiFetch<Purchase>(`api/purchases/${purchaseId}`);
  },

  // POST /api/purchases/create
  async create(payload: CreatePurchasePayload): Promise<{ success: boolean; message: string; data?: Purchase }> {
    return apiFetch<Purchase>("api/purchases/create", {
      method: "POST",
      body: payload,
    });
  },

  // PATCH /api/purchases/:purchaseId/approve
  async approve(purchaseId: string): Promise<{ success: boolean; message: string; data?: Purchase }> {
    return apiFetch<Purchase>(`api/purchases/${purchaseId}/approve`, {
      method: "PATCH",
    });
  },

  // PATCH /api/purchases/:purchaseId/reject
  async reject(payload: RejectPurchasePayload): Promise<{ success: boolean; message: string; data?: Purchase }> {
    return apiFetch<Purchase>(`api/purchases/${payload.purchaseId}/reject`, {
      method: "PATCH",
      body: { remarks: payload.remarks },
    });
  },

  // POST /api/purchases/:purchaseId/attachment
  async uploadAttachment(
    purchaseId: string,
    file: File
  ): Promise<{ success: boolean; message: string; data?: InvoiceAttachmentMeta }> {
    const form = new FormData();
    form.append("file", file);

    const response = await fetch(`${API_BASE_URL}/api/purchases/${purchaseId}/attachment`, {
      method: "POST",
      credentials: "include",
      body: form,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        message: `HTTP error! status: ${response.status}`,
      }));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  },

  // GET /api/purchases/:purchaseId/attachment (inline view)
  async viewAttachment(purchaseId: string): Promise<{ blob: Blob; filename: string }> {
    const response = await fetch(`${API_BASE_URL}/api/purchases/${purchaseId}/attachment`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        message: `HTTP error! status: ${response.status}`,
      }));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : `purchase-${purchaseId}-attachment`;
    return { blob, filename };
  },
};
