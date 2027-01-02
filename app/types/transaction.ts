// Transaction Types — matches backend contract (AG-ERP-Backend/src/modules/transaction)
//
// All endpoints sit behind authMiddleware and live under /api/transactions.
// Response envelope: { success, message, data }. The list endpoint returns
// { data: Transaction[], meta: PaginationMeta }; single/create/update/approve/
// reject all return { data: Transaction } with no wrapper.

import type { User } from "./api";

export type TransactionDirection = "INWARD" | "OUTWARD";
export type TransactionStatus = "PENDING" | "APPROVED" | "REJECTED";
export type TransactionPaymentType = "NORMAL" | "THIRD_PARTY";
/**
 * Settlement type the backend expects on create/update.
 *
 *   - INVOICE_TO_INVOICE  → apply against one specific invoice
 *                           (sale for INWARD, purchase for OUTWARD).
 *   - LUMPSUM             → Direct / lumpsum against the primary agency
 *                           only. NO third party.
 *   - THIRD_PARTY         → primary agency + required thirdPartyAgencyId
 *                           (must differ). No invoice picker.
 *
 * There is NO SettlementType.ADVANCE — advances use
 * POST /api/transactions/advance and are identified by purchaseOrderId /
 * salesOrderId on the row.
 */
export type SettlementType = "INVOICE_TO_INVOICE" | "LUMPSUM" | "THIRD_PARTY";

/** Settlement types allowed on the Advance create endpoint. */
export type AdvanceSettlementType = "LUMPSUM" | "THIRD_PARTY";

export const SETTLEMENT_TYPE_OPTIONS: {
  value: SettlementType;
  label: string;
  description: string;
}[] = [
  {
    value: "INVOICE_TO_INVOICE",
    label: "Invoice to Invoice",
    description:
      "Settle the payment against a single invoice. The amount must match the invoice's outstanding.",
  },
  {
    value: "LUMPSUM",
    label: "Direct (Lumpsum)",
    description:
      "Direct settlement against the primary agency only. Third party is not allowed.",
  },
  {
    value: "THIRD_PARTY",
    label: "Third Party",
    description:
      "Settlement involving a third-party agency. Primary and third party must differ.",
  },
];

export const ADVANCE_SETTLEMENT_TYPE_OPTIONS: {
  value: AdvanceSettlementType;
  label: string;
  description: string;
}[] = [
  {
    value: "LUMPSUM",
    label: "Direct (Lumpsum)",
    description: "Advance against the primary agency only. No third party.",
  },
  {
    value: "THIRD_PARTY",
    label: "Third Party",
    description: "Advance with a required third-party agency (must differ).",
  },
];

export function settlementTypeLabel(type?: SettlementType | string | null): string {
  switch (type) {
    case "LUMPSUM":
      return "Direct";
    case "THIRD_PARTY":
      return "Third Party";
    case "INVOICE_TO_INVOICE":
      return "Invoice to Invoice";
    default:
      return type ? String(type) : "-";
  }
}
/**
 * Legacy ONLINE / OFFLINE bucket kept only for display in read paths where
 * the server hasn't migrated to `paymentThrough` yet. New payloads should
 * send `paymentThrough` instead.
 */
export type PaymentMode = "ONLINE" | "OFFLINE";

/**
 * New payment-instrument enum the backend expects on create/update.
 * Rules:
 *   - NEFT | RTGS | UPI        → transactionRefNo  is required
 *   - CHEQUE | DD              → referenceNo       is required
 *   - CASH                     → neither is required
 *   - 3rd Party agency         → no paymentThrough at all (treated as CASH)
 *
 * Bank methods (everything except Cash) require a bank account. The
 * amount is posted to that account in the trial balance.
 */
export type PaymentThrough =
  | "CASH"
  | "CHEQUE"
  | "DD"
  | "NEFT"
  | "RTGS"
  | "UPI"
  | "BANK_DEPOSIT";

export const PAYMENT_THROUGH_OPTIONS: { value: PaymentThrough; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "DD", label: "DD (Demand Draft)" },
  { value: "NEFT", label: "NEFT" },
  { value: "RTGS", label: "RTGS" },
  { value: "UPI", label: "UPI" },
  { value: "BANK_DEPOSIT", label: "Bank Deposit" },
];

/** Cash and bank deposit are collected in person, so the mode is offline. */
export function forcesOfflinePaymentMode(paymentThrough?: string | null) {
  return paymentThrough === "CASH" || paymentThrough === "BANK_DEPOSIT";
}

export function paymentModeForThrough(
  paymentThrough: string | null | undefined,
  paymentMode: PaymentMode
): PaymentMode {
  return forcesOfflinePaymentMode(paymentThrough) ? "OFFLINE" : paymentMode;
}

/** Online, RTGS, cheque, and every other non-cash instrument. */
export function requiresBankAccount(pt?: string | null): boolean {
  return Boolean(pt && pt !== "CASH");
}

/** Which reference field is required for a given payment-through value. */
export function requiredReferenceField(
  pt: PaymentThrough
): "transactionRefNo" | "referenceNo" | null {
  if (pt === "NEFT" || pt === "RTGS" || pt === "UPI" || pt === "BANK_DEPOSIT") {
    return "transactionRefNo";
  }
  if (pt === "CHEQUE" || pt === "DD") return "referenceNo";
  return null; // CASH — neither
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  city?: string;
  state?: string;
}

export interface Agency {
  id: string;
  name: string;
  branches?: { branchId: string }[];
  type: "CLIENT" | "VENDOR" | "BOTH";
  gstin?: string | null;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface Transaction {
  id: string;
  transactionNo: string;
  status: TransactionStatus;
  branchId: string;
  direction: TransactionDirection;
  suspenseAccount: boolean;
  agencyId: string | null;
  paymentType: TransactionPaymentType;
  thirdPartyAgencyId: string | null;
  /**
   * Settlement type carried by the new flow. Older rows predating the
   * migration were stored with `paymentType: "THIRD_PARTY"` instead —
   * the form synthesises a settlement type from `paymentType` for those
   * (THIRD_PARTY → LUMPSUM) when reading back.
   */
  settlementType?: SettlementType | null;
  /**
   * For invoice-to-invoice settlements, the resolved invoice id. The
   * server enforces INWARD → `saleId` and OUTWARD → `purchaseId`, but
   * carries both columns on the row regardless.
   */
  saleId?: string | null;
  purchaseId?: string | null;
  /**
   * Present on Advance Payment rows (POST /api/transactions/advance,
   * direction OUTWARD). Never sent on normal /create.
   */
  purchaseOrderId?: string | null;
  /**
   * Present on Advance Receipt rows (direction INWARD). Never sent on
   * normal /create.
   */
  salesOrderId?: string | null;
  purchaseOrder?: { id: string; poNo?: string; poDate?: string } | null;
  salesOrder?: { id: string; soNo?: string; soDate?: string } | null;
  amount: number;
  paymentMode: PaymentMode;
  /**
   * New field — instrument-level payment (CASH / CHEQUE / DD / NEFT /
   * RTGS / UPI / BANK_DEPOSIT). May be absent on rows that predate the
   * migration; consumers should fall back to `paymentMode` (ONLINE /
   * OFFLINE) for display.
   */
  paymentThrough?: PaymentThrough | null;
  bankAccountId?: string | null;
  bankAccount?: {
    id: string;
    bankName: string;
    accountNumber: string;
    ifscCode?: string;
  } | null;
  /**
   * Bank UTR/IMPS for NEFT / RTGS / UPI. Populated by the create form
   * only when `paymentThrough` is in that set.
   */
  transactionRefNo: string | null;
  /**
   * Cheque or DD instrument number. Populated by the create form only
   * when `paymentThrough` is CHEQUE or DD. This is not the advance
   * reference (see `advanceRefNo`).
   */
  referenceNo?: string | null;
  /**
   * Server-generated advance reference (ADV-P-… for payment, ADV-R-…
   * for receipt). Returned by POST /api/transactions/advance. Never
   * sent on create, and never stored in `referenceNo`.
   */
  advanceRefNo?: string | null;
  remarks: string | null;
  createdById: string;
  approvedById?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  // Joined relations (optional — server may omit)
  branch?: Branch;
  agency?: Agency | null;
  thirdPartyAgency?: Agency | null;
  createdBy?: User;
  approvedBy?: User;
}

export interface TransactionsListResponse {
  data: Transaction[];
  meta: PaginationMeta;
}

export interface TransactionResponse {
  data: Transaction;
}

export interface AgencyOutstanding {
  direction?: TransactionDirection;
  /**
   * What the agency owes us (DUE Amount) — sales-side outstanding.
   * Sourced from the backend's `amountDue` field.
   */
  amountDue: number;
  /**
   * What we owe the agency (Amount Receivable) — purchase-side outstanding.
   * Sourced from the backend's `amountReceivable` field.
   */
  amountReceivable: number;
  /**
   * Optional net outstanding (amountDue - amountReceivable). Surfaced by
   * older backend versions; the form falls back to 0 when missing.
   */
  netOutstanding?: number;
  /**
   * Legacy fields — kept optional so existing code that referenced
   * them doesn't immediately break, but the canonical source is now
   * `amountDue` / `amountReceivable`. Remove once all consumers are
   * migrated.
   * @deprecated use amountDue instead
   */
  salesOutstanding?: number;
  /**
   * @deprecated use amountReceivable instead
   */
  purchaseOutstanding?: number;
  /**
   * Optional pending (Amount Receivable) bucket — surfaced by the backend
   * for the new transaction form. When absent, the form falls back to
   * `amountReceivable`.
   */
  pendingAmount?: number;
  /**
   * Optional explicit due/outstanding bucket — the form labels this as
   * "DUE Amount" in the agency card. Falls back to `amountDue` when not
   * provided.
   */
  dueAmount?: number;
}

// =================== PAYLOADS ===================

export interface GetTransactionsParams {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  agencyId?: string;
  status?: TransactionStatus;
  direction?: TransactionDirection;
  paymentType?: TransactionPaymentType;
  settlementType?: SettlementType;
  suspenseAccount?: boolean;
  paymentMode?: PaymentMode;
  fromDate?: string;
  toDate?: string;
}

export interface CreateTransactionPayload {
  branchId: string;
  direction: TransactionDirection;
  /**
   * New field. Drives which validations the backend runs at create time.
   * Required for non-suspense transactions.
   */
  settlementType: SettlementType;
  suspense: boolean;
  agencyId?: string;
  /**
   * Required when settlementType === 'THIRD_PARTY'. Must not be sent for
   * LUMPSUM (Direct) or INVOICE_TO_INVOICE.
   */
  thirdPartyAgencyId?: string;
  /**
   * Required when settlementType === 'INVOICE_TO_INVOICE' and
   * direction === 'INWARD'. Populated via /api/transactions/invoices.
   * Mutually exclusive with purchaseId.
   */
  saleId?: string;
  /**
   * Required when settlementType === 'INVOICE_TO_INVOICE' and
   * direction === 'OUTWARD'. Mutually exclusive with saleId.
   */
  purchaseId?: string;
  paymentThrough: PaymentThrough;
  /**
   * Channel-level dropdown (ONLINE / OFFLINE). Sent alongside
   * paymentThrough; not used for validation.
   */
  paymentMode: PaymentMode;
  amount: number;
  /**
   * Bank UTR / IMPS / UPI reference — populated for NEFT / RTGS / UPI
   * (and labelled "Transaction No" in the UI).
   */
  transactionRefNo?: string;
  /**
   * Cheque / DD instrument number — populated for CHEQUE / DD
   * (and labelled "Reference No" in the UI).
   */
  referenceNo?: string;
  /**
   * Bank account the receipt or payment posts against. Required when
   * Payment Through is online, RTGS, cheque, or any other bank method.
   */
  bankAccountId?: string;
  remarks?: string;
}

export interface UpdateTransactionPayload {
  branchId?: string;
  direction?: TransactionDirection;
  settlementType?: SettlementType;
  suspense?: boolean;
  agencyId?: string;
  /** Pass null to clear when switching away from THIRD_PARTY. */
  thirdPartyAgencyId?: string | null;
  saleId?: string;
  purchaseId?: string;
  amount?: number;
  paymentThrough?: PaymentThrough;
  paymentMode?: PaymentMode;
  bankAccountId?: string | null;
  transactionRefNo?: string;
  referenceNo?: string;
  remarks?: string;
}

export interface OutstandingInvoice {
  id: string;
  invoiceNo: string | null;
  invoiceDate?: string | Date | null;
  invoiceType: "SALE" | "PURCHASE";
  grandTotal: number;
  allocatedAmount: number;
  outstandingAmount: number;
  fullySettled: boolean;
  partiallySettled: boolean;
  agencyId: string;
  branchId: string;
}

export interface FifoInvoicePreview {
  invoiceId: string;
  invoiceNo: string | null;
  invoiceType: "SALE" | "PURCHASE";
  invoiceDate: string | Date;
  fifoOrder: number;
  totalAmount: number;
  outstandingAmount: number;
  payingAmount: number;
  remainingOutstanding: number;
  settlementStatus: "FULLY_SETTLED" | "PARTIALLY_SETTLED";
}

export interface FifoAgencyPreview {
  agency: { id: string; name: string };
  requestedAmount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  canProceed: boolean;
  invoices: FifoInvoicePreview[];
}

export interface FifoPreviewResponse {
  settlementType: "LUMPSUM" | "THIRD_PARTY";
  direction: TransactionDirection;
  requestedAmount: number;
  canProceed: boolean;
  reason: string | null;
  primaryAgency: FifoAgencyPreview;
  thirdPartyAgency: FifoAgencyPreview;
}

/** Shared advance summary returned on PO/SO invoice-entry payloads. */
export interface OrderAdvanceSummaryItem {
  id: string;
  transactionNo: string;
  amount: number;
  settlementType: SettlementType | string;
  direction: TransactionDirection;
  transactionDate?: string | null;
  appliedAmount?: number;
}

export interface OrderAdvanceSummary {
  orderTotal: number;
  advancesTotal: number;
  appliedTotal: number;
  unappliedAdvances: number;
  remainingAfterAdvance: number;
  advances: OrderAdvanceSummaryItem[];
}

export interface ApplicableAdvanceLine {
  id: string;
  transactionNo: string;
  advanceRefNo?: string | null;
  amount: number;
  unappliedAmount: number;
  applyAmount: number;
  purchaseOrderId?: string | null;
  salesOrderId?: string | null;
  transactionDate?: string | null;
}

export interface ApplicableAdvancePreview {
  applyAdvance: boolean;
  invoiceTotal: number;
  availableAmount: number;
  adjustedAmount: number;
  payableByOtherMode: number;
  advances: ApplicableAdvanceLine[];
}

/**
 * Body for POST /api/transactions/advance.
 * The server assigns `advanceRefNo` and `remarks`. Do not send either.
 * `referenceNo` is only the cheque or DD number.
 * Advance Payment may omit `purchaseOrderId`. Advance Receipt requires
 * `salesOrderId`.
 */
export interface CreateAdvancePayload {
  branchId: string;
  direction: TransactionDirection;
  settlementType: AdvanceSettlementType;
  agencyId: string;
  thirdPartyAgencyId?: string;
  purchaseOrderId?: string | null;
  salesOrderId?: string;
  amount: number;
  paymentMode?: PaymentMode;
  paymentThrough: PaymentThrough | string;
  bankAccountId?: string;
  transactionRefNo?: string;
  referenceNo?: string;
  transactionDate?: string;
}

export function isAdvanceTransaction(txn: {
  purchaseOrderId?: string | null;
  salesOrderId?: string | null;
  purchaseOrder?: unknown;
  salesOrder?: unknown;
  advanceRefNo?: string | null;
  transactionNo?: string;
}): boolean {
  if (txn.advanceRefNo) return true;
  if (txn.purchaseOrderId || txn.salesOrderId) return true;
  if (txn.purchaseOrder || txn.salesOrder) return true;
  const no = txn.transactionNo?.toUpperCase() ?? "";
  return no.startsWith("APAY-") || no.startsWith("ARCPT-");
}
export interface RejectTransactionPayload {
  transactionId: string;
  remarks: string;
}

// =================== UI HELPERS ===================

export const statusColors: Record<TransactionStatus, { bg: string; text: string }> = {
  PENDING: { bg: "bg-amber-100", text: "text-amber-700" },
  APPROVED: { bg: "bg-emerald-100", text: "text-emerald-700" },
  REJECTED: { bg: "bg-red-100", text: "text-red-700" },
};

export const statusLabels: Record<TransactionStatus, string> = {
  PENDING: "Pending Authentication",
  APPROVED: "Authenticated",
  REJECTED: "Rejected",
};
