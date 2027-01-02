// Journal Types - matches backend API contract

export type JournalHeadType = "INWARD" | "OUTWARD" | "BOTH";
export type JournalDirection = JournalHeadType;
export type JournalHeadLevel = "PARENT" | "SUBHEAD";
export type JournalGroupType = "ASSET" | "LIABILITY" | "EXPENSES" | "INCOME";

export type JournalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type PaymentMode = "ONLINE" | "OFFLINE";

export type PaymentType =
  | "CASH"
  | "NEFT"
  | "RTGS"
  | "UPI"
  | "CHEQUE"
  | "DD"
  | "BANK_DEPOSIT";

export interface LedgerSummary {
  id: string;
  code?: string;
  name?: string;
  category?: string;
  nature?: string;
}

export interface UserSummary {
  id: string;
  name: string;
  email?: string;
}

export interface BranchSummary {
  id: string;
  code?: string;
  name: string;
}

export interface VoucherSummary {
  id: string;
  voucherNo: string;
  voucherType: string;
}

export interface JournalHead {
  id: string;
  name: string;
  /** Legacy direction (optional). */
  type?: JournalDirection | null;
  /** Primary group classification. */
  groupType?: JournalGroupType | null;
  headType?: JournalHeadLevel;
  parentId?: string | null;
  parent?: Pick<JournalHead, "id" | "name" | "parentId"> | null;
  isActive?: boolean;
  ledger?: LedgerSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

export function getJournalHeadPath(head: JournalHead, heads: JournalHead[]): string {
  const names = [head.name];
  const visited = new Set([head.id]);
  let parentId = head.parentId ?? head.parent?.id ?? null;

  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = heads.find((candidate) => candidate.id === parentId);
    if (!parent) break;
    names.unshift(parent.name);
    parentId = parent.parentId ?? parent.parent?.id ?? null;
  }

  return names.join(" / ");
}

/** A sale or purchase invoice a journal refers to. */
export interface ReferenceInvoice {
  id: string;
  type: "SALE" | "PURCHASE";
  invoiceNo: string;
  invoiceDate?: string | null;
  agencyName?: string;
  /** The agency and the branch are in the same GST state. */
  isSameState?: boolean;
}

/** A cash or bank account a journal can be paid from or received into. */
export interface PaymentAccount {
  id: string;
  name: string;
  kind: "CASH" | "BANK";
  group: string;
}

export interface Journal {
  id: string;
  branchId: string;
  journalHeadId: string;
  amount: number;
  gstPercent?: number | string | null;
  cgstAmount?: number | string | null;
  sgstAmount?: number | string | null;
  igstAmount?: number | string | null;
  /** Reverse charge: the GST is not paid to the party. */
  isRcm?: boolean;
  referenceSale?: { id: string; invoiceNo: string } | null;
  referencePurchase?: { id: string; invoiceNo: string } | null;
  /** Set on automatic reverse-charge entries, for example "INPUT RCM CGST". */
  rcmAccount?: string | null;
  /** The journal an automatic entry belongs to. Empty when it belongs to an invoice. */
  rcmSourceJournalId?: string | null;
  /** Voucher money direction (INWARD / OUTWARD). */
  direction?: "INWARD" | "OUTWARD" | null;
  isTdsApplicable?: boolean | null;
  tdsPercent?: number | null;
  tdsAmount?: number | null;
  tdsCategoryId?: string | null;
  tdsCategory?: Pick<JournalCategory, "id" | "name"> | null;
  isTcsApplicable?: boolean | null;
  tcsPercent?: number | null;
  tcsAmount?: number | null;
  tcsCategoryId?: string | null;
  tcsCategory?: Pick<JournalCategory, "id" | "name"> | null;
  paymentMode: PaymentMode;
  paymentThrough?: PaymentType;
  /** Bank or cash account chosen on the form. Empty on older journals. */
  paymentLedgerId?: string | null;
  paymentLedger?: { id: string; name: string } | null;
  remarks?: string | null;
  journalDate: string;
  status: JournalStatus;
  branch?: BranchSummary;
  journalHead?: JournalHead;
  categoryId?: string | null;
  category?: JournalCategory | null;
  voucher?: VoucherSummary | null;
  createdBy?: UserSummary;
  approvedBy?: UserSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface JournalsListResponse {
  journals: Journal[];
  meta?: PaginationMeta;
  pagination?: PaginationMeta;
  summary?: JournalSummary;
}

export interface JournalSummary {
  totalJournals: number;
  totalAmount: number;
  totalDebitAmount: number;
  totalCreditAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  amountIncludingGST: number;
}

export interface JournalHeadsListResponse {
  journalHeads: JournalHead[];
}

export interface JournalResponse {
  journal: Journal;
}

export interface JournalHeadResponse {
  journalHead: JournalHead;
}

export interface JournalCategory {
  id: string;
  name: string;
  isActive?: boolean;
  isTdsApplicable?: boolean | null;
  isTcsApplicable?: boolean | null;
  journalHeadId?: string | null;
  journalHead?: JournalHead | null;
  branchId?: string | null;
  branch?: BranchSummary | null;
}
