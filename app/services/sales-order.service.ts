import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import {
  SalesOrder,
  SalesOrderResponse,
  SalesOrdersListResponse,
  SalesOrderStatus,
} from "../types/sales-order";
import type { ProductUnit } from "../types/product";
import type { OrderAdvanceSummary } from "../types/transaction";

export interface GetSalesOrdersParams {
  page?: number;
  limit?: number;
  status?: SalesOrderStatus;
  /** Only orders that have no invoice yet. */
  uninvoiced?: boolean;
  agencyId?: string;
  branchId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}

export interface CreateSalesOrderInventoryItem {
  productId: string;
  quantity: number;
  unit: ProductUnit;
  sellingPrice: number;
  gstPercent?: number;
}

export interface CreateSalesOrderAssetItem {
  assetName: string;
  unit?: "KG" | "LTR" | "NOS";
  quantity: number;
  sellingPrice: number;
  gstPercent?: number;
  subGroupId: string;
}

export interface CreateSalesOrderPayload {
  agencyId: string;
  branchId: string;
  remarks?: string;
  orderType?: "INVENTORY" | "ASSET";
  items: Array<CreateSalesOrderInventoryItem | CreateSalesOrderAssetItem>;
}

export interface RejectSalesOrderPayload {
  salesOrderId: string;
  remarks: string;
}

export interface SalesOrderInvoiceEntryItem {
  salesOrderItemId: string;
  productId?: string | null;
  productName: string;
  assetName?: string | null;
  ledgerId?: string | null;
  hsnNo?: string | null;
  gstPercent: number;
  orderedQuantity: number;
  quantity: number;
  unit: ProductUnit;
  sellingPrice: number;
  batchId?: string | null;
}

export interface SalesOrderInvoiceEntry {
  salesOrderId: string;
  soNo: string;
  soDate: string;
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
  items: SalesOrderInvoiceEntryItem[];
  advanceSummary?: OrderAdvanceSummary;
  orderType?: "INVENTORY" | "ASSET";
  subtotalAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  grandTotal?: number;
}

function unwrapSalesOrder(data?: SalesOrder | SalesOrderResponse) {
  if (!data) return undefined;
  return "salesOrder" in data ? data.salesOrder : data;
}

export const salesOrderApi = {
  async getAll(
    params?: GetSalesOrdersParams
  ): Promise<{ success: boolean; message: string; data?: SalesOrdersListResponse }> {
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
    const url = query ? `api/sales-orders/list?${query}` : "api/sales-orders/list";
    return apiFetch<SalesOrdersListResponse>(url);
  },

  /** Every approved order that still needs an invoice. The API returns at most 100 a page. */
  async getInvoiceable(): Promise<SalesOrder[]> {
    const orders: SalesOrder[] = [];
    for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
      const response = await salesOrderApi.getAll({ status: "APPROVED", uninvoiced: true, page, limit: 100 });
      if (!response.success || !response.data) {
        throw new Error(response.message || "Failed to load orders");
      }
      orders.push(...(response.data.data || []));
      totalPages = response.data.meta?.totalPages ?? 1;
    }
    return orders;
  },

  async getById(
    salesOrderId: string
  ): Promise<{ success: boolean; message: string; data?: SalesOrder }> {
    const response = await apiFetch<SalesOrderResponse>(`api/sales-orders/${salesOrderId}`);
    return {
      ...response,
      data: unwrapSalesOrder(response.data),
    };
  },

  async getInvoiceEntry(
    salesOrderId: string
  ): Promise<{ success: boolean; message: string; data?: SalesOrderInvoiceEntry }> {
    return apiFetch<SalesOrderInvoiceEntry>(
      `api/sales-orders/${salesOrderId}/invoice-entry`
    );
  },

  async create(
    payload: CreateSalesOrderPayload
  ): Promise<{ success: boolean; message: string; data?: SalesOrder }> {
    const response = await apiFetch<SalesOrderResponse>("api/sales-orders/create", {
      method: "POST",
      body: payload,
    });
    return {
      ...response,
      data: unwrapSalesOrder(response.data),
    };
  },

  async approve(
    salesOrderId: string
  ): Promise<{ success: boolean; message: string; data?: SalesOrder }> {
    const response = await apiFetch<SalesOrderResponse>(
      `api/sales-orders/${salesOrderId}/approve`,
      { method: "PATCH" }
    );
    return {
      ...response,
      data: unwrapSalesOrder(response.data),
    };
  },

  async reject(
    payload: RejectSalesOrderPayload
  ): Promise<{ success: boolean; message: string; data?: SalesOrder }> {
    const response = await apiFetch<SalesOrderResponse>(
      `api/sales-orders/${payload.salesOrderId}/reject`,
      {
        method: "PATCH",
        body: { remarks: payload.remarks },
      }
    );
    return {
      ...response,
      data: unwrapSalesOrder(response.data),
    };
  },

  async previewPdf(salesOrderId: string, soNo?: string): Promise<{ blob: Blob; filename: string }> {
    return fetchBlob(
      `api/sales-orders/${salesOrderId}/pdf`,
      `Sales-Order-${soNo || salesOrderId}.pdf`
    );
  },

  async downloadPdf(salesOrderId: string, soNo?: string): Promise<{ blob: Blob; filename: string }> {
    return fetchBlob(
      `api/sales-orders/${salesOrderId}/pdf?download=true`,
      `Sales-Order-${soNo || salesOrderId}.pdf`
    );
  },
};
