import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import {
  PurchaseOrder,
  PurchaseOrderResponse,
  PurchaseOrdersListResponse,
  PurchaseOrderStatus,
} from "../types/purchase-order";
import type { ProductUnit } from "../types/product";
import type { OrderAdvanceSummary } from "../types/transaction";

export interface GetPurchaseOrdersParams {
  page?: number;
  limit?: number;
  status?: PurchaseOrderStatus;
  /** Only orders that have no invoice yet. */
  uninvoiced?: boolean;
  agencyId?: string;
  branchId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}

export interface CreatePurchaseOrderInventoryItem {
  productId: string;
  quantity: number;
  unit: ProductUnit;
  purchasePrice: number;
  gstPercent?: number;
}

export interface CreatePurchaseOrderAssetItem {
  assetName: string;
  quantity: number;
  unit?: "KG" | "LTR" | "NOS";
  purchasePrice: number;
  gstPercent?: number;
  subGroupId: string;
}

export interface CreatePurchaseOrderPayload {
  agencyId: string;
  branchId: string;
  remarks?: string;
  orderType?: "INVENTORY" | "ASSET";
  items: Array<CreatePurchaseOrderInventoryItem | CreatePurchaseOrderAssetItem>;
}

export interface RejectPurchaseOrderPayload {
  purchaseOrderId: string;
  remarks: string;
}

export interface PurchaseOrderInvoiceEntryItem {
  purchaseOrderItemId: string;
  productId?: string | null;
  productName: string;
  assetName?: string | null;
  ledgerId?: string | null;
  hsnNo?: string | null;
  gstPercent: number;
  orderedQuantity: number;
  quantity: number;
  unit: ProductUnit;
  purchasePrice: number;
  batchNo?: string | null;
}

export interface PurchaseOrderInvoiceEntry {
  purchaseOrderId: string;
  poNo: string;
  poDate: string;
  remarks?: string | null;
  agency: {
    id: string;
    name: string;
    stateCode?: string | null;
  };
  branch: {
    id: string;
    name: string;
    code?: string | null;
    gstin?: string | null;
    stateCode?: string | null;
  };
  items: PurchaseOrderInvoiceEntryItem[];
  advanceSummary?: OrderAdvanceSummary;
  orderType?: "INVENTORY" | "ASSET";
  subtotalAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  grandTotal?: number;
}

function unwrapPurchaseOrder(data?: PurchaseOrder | PurchaseOrderResponse) {
  if (!data) return undefined;
  return "purchaseOrder" in data ? data.purchaseOrder : data;
}

export const purchaseOrderApi = {
  async getAll(
    params?: GetPurchaseOrdersParams
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrdersListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.status) queryParams.append("status", params.status);
    if (params?.uninvoiced) queryParams.append("uninvoiced", "true");
    if (params?.agencyId) queryParams.append("agencyId", params.agencyId);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.search) queryParams.append("search", params.search);
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);

    const query = queryParams.toString();
    const url = query ? `api/purchase-orders/list?${query}` : "api/purchase-orders/list";
    return apiFetch<PurchaseOrdersListResponse>(url);
  },

  /** Every approved order that still needs an invoice. The API returns at most 100 a page. */
  async getInvoiceable(): Promise<PurchaseOrder[]> {
    const orders: PurchaseOrder[] = [];
    for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
      const response = await purchaseOrderApi.getAll({ status: "APPROVED", uninvoiced: true, page, limit: 100 });
      if (!response.success || !response.data) {
        throw new Error(response.message || "Failed to load orders");
      }
      orders.push(...(response.data.data || []));
      totalPages = response.data.meta?.totalPages ?? 1;
    }
    return orders;
  },

  async getById(
    purchaseOrderId: string
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrder }> {
    const response = await apiFetch<PurchaseOrderResponse>(
      `api/purchase-orders/${purchaseOrderId}`
    );
    return {
      ...response,
      data: unwrapPurchaseOrder(response.data),
    };
  },

  async getInvoiceEntry(
    purchaseOrderId: string
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrderInvoiceEntry }> {
    return apiFetch<PurchaseOrderInvoiceEntry>(
      `api/purchase-orders/${purchaseOrderId}/invoice-entry`
    );
  },

  async create(
    payload: CreatePurchaseOrderPayload
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrder }> {
    const response = await apiFetch<PurchaseOrderResponse>("api/purchase-orders/create", {
      method: "POST",
      body: payload,
    });
    return {
      ...response,
      data: unwrapPurchaseOrder(response.data),
    };
  },

  async approve(
    purchaseOrderId: string
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrder }> {
    const response = await apiFetch<PurchaseOrderResponse>(
      `api/purchase-orders/${purchaseOrderId}/approve`,
      { method: "PATCH" }
    );
    return {
      ...response,
      data: unwrapPurchaseOrder(response.data),
    };
  },

  async reject(
    payload: RejectPurchaseOrderPayload
  ): Promise<{ success: boolean; message: string; data?: PurchaseOrder }> {
    const response = await apiFetch<PurchaseOrderResponse>(
      `api/purchase-orders/${payload.purchaseOrderId}/reject`,
      {
        method: "PATCH",
        body: { remarks: payload.remarks },
      }
    );
    return {
      ...response,
      data: unwrapPurchaseOrder(response.data),
    };
  },

  async previewPdf(purchaseOrderId: string, poNo?: string): Promise<{ blob: Blob; filename: string }> {
    return fetchBlob(
      `api/purchase-orders/${purchaseOrderId}/pdf`,
      `Purchase-Order-${poNo || purchaseOrderId}.pdf`
    );
  },

  async downloadPdf(purchaseOrderId: string, poNo?: string): Promise<{ blob: Blob; filename: string }> {
    return fetchBlob(
      `api/purchase-orders/${purchaseOrderId}/pdf?download=true`,
      `Purchase-Order-${poNo || purchaseOrderId}.pdf`
    );
  },
};
