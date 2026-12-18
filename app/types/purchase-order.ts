import type { ProductUnit } from "./product";
import type { OrderAdvanceSummary } from "./transaction";
import type { PurchaseAgency, PurchaseBranch, PurchaseUser } from "./purchase";

export type PurchaseOrderStatus = "PENDING" | "APPROVED" | "REJECTED";
export type OrderLineType = "INVENTORY" | "ASSET";

export interface PurchaseOrderItemProduct {
  id: string;
  name: string;
  category?: string;
  description?: string;
  hsnNo?: string;
  applicableGST?: string | number;
  baseUnit?: ProductUnit;
  density?: string | number;
  isActive?: boolean;
}

export interface PurchaseOrderLedgerRef {
  id: string;
  name: string;
  category?: string;
}

export interface PurchaseOrderGroupRef {
  id: string;
  name: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  productId?: string | null;
  product?: PurchaseOrderItemProduct | null;
  assetName?: string | null;
  ledgerId?: string | null;
  ledger?: PurchaseOrderLedgerRef | null;
  ledgerGroup?: PurchaseOrderGroupRef | null;
  ledgerSubGroup?: PurchaseOrderGroupRef | null;
  ledgerCategory?: string | null;
  quantity: string | number;
  unit: ProductUnit;
  purchasePrice: string | number;
  gstPercent?: string | number;
  totalAmount?: string | number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PurchaseOrderLinkedPurchase {
  id: string;
  invoiceNo: string;
  invoiceDate?: string;
  grandTotal?: string | number;
  status: string;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  poDate: string;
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
  orderType?: OrderLineType | null;
  status: PurchaseOrderStatus;
  createdById?: string;
  createdBy?: PurchaseUser;
  approvedById?: string | null;
  approvedBy?: PurchaseUser | null;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  rejectionRemarks?: string | null;
  items: PurchaseOrderItem[];
  advanceSummary?: OrderAdvanceSummary;
  purchases?: PurchaseOrderLinkedPurchase[];
  createdAt: string;
  updatedAt?: string;
}

export interface PurchaseOrdersPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface PurchaseOrdersListResponse {
  data: PurchaseOrder[];
  meta: PurchaseOrdersPaginationMeta;
}

export interface PurchaseOrderResponse {
  purchaseOrder: PurchaseOrder;
}
