import type { PaymentMode, SettlementType } from "./transaction";

export interface RevenuePaymentBreakdown {
  paymentThrough: string;
  transactionCount: number;
  amount: number;
}

export interface RevenueTransaction {
  id: string;
  transactionNo: string;
  transactionDate: string;
  direction: "INWARD";
  status: "APPROVED";
  amount: number | string;
  paymentThrough?: string | null;
  paymentMode: PaymentMode;
  transactionRefNo?: string | null;
  referenceNo?: string | null;
  advanceRefNo?: string | null;
  settlementType?: SettlementType | null;
  branch?: { id: string; name: string } | null;
  agency?: { id: string; name: string } | null;
  thirdPartyAgency?: { id: string; name: string } | null;
  sale?: { id: string; invoiceNo?: string | null } | null;
  purchase?: { id: string; invoiceNo?: string | null } | null;
  remarks?: string | null;
  allocations?: Array<{
    id: string;
    sale?: { id: string; invoiceNo?: string | null } | null;
    purchase?: { id: string; invoiceNo?: string | null } | null;
  }>;
}

export interface RevenueTransactionsResponse {
  data: RevenueTransaction[];
  summary: {
    totalTransactions: number;
    totalAmount: number;
    paymentBreakdown: RevenuePaymentBreakdown[];
  };
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}
