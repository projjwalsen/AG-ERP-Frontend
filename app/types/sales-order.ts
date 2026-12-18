import type { ProductUnit } from "./product";
import type { PurchaseAgency, PurchaseBranch, PurchaseUser } from "./purchase";

export type SalesOrderStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface SalesOrderItemProduct {
  id: string;
  name: string;
  sku?: string;
  category?: string;
  description?: string;
  hsnNo?: string;
  applicableGST?: string | number;
  baseUnit?: ProductUnit;
  density?: string | number;
  isActive?: boolean;
}

export interface SalesOrderItem {
  id: string;
  salesOrderId: string;
  productId: string;
  product?: SalesOrderItemProduct;
  quantity: string | number;
  unit: ProductUnit;
  sellingPrice: string | number;
  gstPercent?: string | number;
  totalAmount?: string | number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SalesOrderLinkedSale {
  id: string;
  invoiceNo: string;
  invoiceDate?: string;
  grandTotal?: string | number;
  status: string;
}

export interface SalesOrder {
  id: string;
  soNo: string;
  soDate: string;
  agencyId: string;
  agency?: PurchaseAgency;
  branchId: string;
  branch?: PurchaseBranch;
  subtotalAmount?: string | number;
  cgstAmount?: string | number;
  sgstAmount?: string | number;
  igstAmount?: string | number;
  grandTotal?: string | number;
  remarks?: string | null;
  status: SalesOrderStatus;
  createdById?: string;
  createdBy?: PurchaseUser;
  approvedById?: string | null;
  approvedBy?: PurchaseUser | null;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  rejectionRemarks?: string | null;
  items: SalesOrderItem[];
  sales?: SalesOrderLinkedSale[];
  createdAt: string;
  updatedAt?: string;
}

export interface SalesOrdersPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface SalesOrdersListResponse {
  data: SalesOrder[];
  meta: SalesOrdersPaginationMeta;
}

export interface SalesOrderResponse {
  salesOrder: SalesOrder;
}
