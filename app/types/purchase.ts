// Purchase Types - matches backend API contract

import type { ApplicableAdvancePreview } from "./transaction";
import type { RegisterSummary } from "./register-summary";

export type PurchaseStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ProductUnit = "KG" | "LTR" | "MT" | "NOS";

export interface PurchaseItemProduct {
  id: string;
  name: string;
  category?: string;
  description?: string;
  hsnNo?: string;
  applicableGST?: string;
  baseUnit?: string;
  density?: string;
  sellPricePerUnit?: string;
  operationalUnit?: string;
  minimumStockKG?: string;
  isActive: boolean;
}

export interface PurchaseItem {
  id: string;
  purchaseId: string;
  productId?: string | null;
  product?: PurchaseItemProduct | null;
  assetName?: string | null;
  ledgerId?: string | null;
  ledger?: { id: string; name: string } | null;
  batchId: string | null;
  batchNo: string;
  quantity: string | number;
  unit: ProductUnit;
  purchasePrice: string | number;
  taxableAmount?: string | number;
  gstPercent?: string | number;
  gstAmount?: string | number;
  totalAmount?: string | number;
  createdAt: string;
}

export interface PurchaseUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface PurchaseAgency {
  id: string;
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
  isActive: boolean;
}

export interface PurchaseBranch {
  id: string;
  name: string;
  code: string;
  gstin?: string;
  stateCode?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  phnNumber?: string;
  email?: string;
  isActive: boolean;
}

export interface Purchase {
  id: string;
  invoiceNo: string;
  invoiceDate?: string;
  path?: string | null;
  isRcm?: boolean;
  voucherType?: string;
  agencyId: string;
  agency?: PurchaseAgency;
  branchId: string;
  branch?: PurchaseBranch;
  items: PurchaseItem[];
  subtotalAmount?: string | number;
  totalGSTAmount?: string | number;
  totalCGSTAmount?: string | number;
  totalSGSTAmount?: string | number;
  totalIGSTAmount?: string | number;
  grandTotal?: string | number;
  advanceAdjustment?: ApplicableAdvancePreview | null;
  isTdsApplicable?: boolean | null;
  tdsAmount?: string | number | null;
  isTcsApplicable?: boolean | null;
  tcsAmount?: string | number | null;
  status: PurchaseStatus;
  remarks?: string;
  approvedById?: string;
  approvedBy?: PurchaseUser;
  approvedAt?: string;
  rejectedById?: string;
  rejectedBy?: PurchaseUser;
  rejectedAt?: string;
  rejectionRemarks?: string;
  createdById?: string;
  createdBy?: PurchaseUser;
  createdAt: string;
  updatedAt?: string;
  hasAttachment?: boolean;
  attachmentOriginalName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  attachmentUploadedAt?: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface PurchasesListResponse {
  data: Purchase[];
  meta: PaginationMeta;
  summary: RegisterSummary;
}

export interface PurchaseResponse {
  purchase: Purchase;
}
