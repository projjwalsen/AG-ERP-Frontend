// Sales Types - matches backend API contract
import type { RegisterSummary } from "./register-summary";

import type { ApplicableAdvancePreview } from "./transaction";

export type SalesStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ProductUnit = "KG" | "LTR" | "MT";

export interface SalesItemProduct {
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

export interface SalesItemBatch {
  id: string;
  branchId: string;
  productId: string;
  batchNo: string;
  purchasePrice?: string;
  availableQtyKG?: string;
  availableQtyLTR?: string;
  isActive: boolean;
}

export interface SalesItem {
  id: string;
  saleId: string;
  productId?: string | null;
  product?: SalesItemProduct | null;
  assetName?: string | null;
  ledgerId?: string | null;
  ledger?: { id: string; name: string } | null;
  batchId?: string | null;
  batch?: SalesItemBatch | null;
  quantity: string;
  unit: ProductUnit | "NOS";
  sellingPrice?: string;
  gstPercent?: string | number;
  gstAmount?: string | number;
  taxableAmount?: string | number;
  createdAt: string;
  totalAmount: number;
}

export interface SalesUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface SalesAgency {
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

export interface SalesBranch {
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

export interface Sales {
  id: string;
  invoiceNo: string;
  agencyId: string;
  agency?: SalesAgency;
  branchId: string;
  branch?: SalesBranch;
  items: SalesItem[];
  subTotalAmount?: string | number;
  subtotalAmount?: string | number;
  totalGSTAmount?: string | number;
  grandTotal?: string | number;
  status: SalesStatus;
  isRcm?: boolean;
  totalCGSTAmount?: string | number;
  totalSGSTAmount?: string | number;
  totalIGSTAmount?: string | number;
  advanceAdjustment?: ApplicableAdvancePreview | null;
  isTdsApplicable?: boolean | null;
  tdsAmount?: string | number | null;
  isTcsApplicable?: boolean | null;
  tcsAmount?: string | number | null;
  remarks?: string;
  approvedById?: string;
  approvedBy?: SalesUser;
  approvedAt?: string;
  rejectedById?: string;
  rejectedBy?: SalesUser;
  rejectedAt?: string;
  rejectionRemarks?: string;
  createdById?: string;
  createdBy?: SalesUser;
  createdAt: string;
  updatedAt?: string;
  hasAttachment?: boolean;
  attachmentOriginalName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  attachmentUploadedAt?: string | null;
  invoiceDate?: string;
  otherReference?: string;
  roundOffAmount?: string;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  qrCodeImage?: string;
  modeOfPayment?: string;
  referenceNo?: string;
  referenceDate?: string;
  transport?: Array<{
    deliveryNote?: string;
    buyerOrderNo?: string;
    buyerOrderDate?: string;
    termsOfDelivery?: string;
    despatchDocNo?: string;
    despatchDocDate?: string;
    despatchThrough?: string;
    destination?: string;
    vehicleOrFlightNo?: string;
    billOfLadingNo?: string;
  }>;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface SalesListResponse {
  data: Sales[];
  meta: PaginationMeta;
  summary: RegisterSummary;
}

export interface SalesResponse {
  sale: Sales;
}
