// Dashboard Types — matches backend contract
// (AG-ERP-Backend/src/modules/dashboard/kpi.service.ts)
//
// GET /api/dashboard/kpi
// Response envelope: { success, message, data: DashboardKPI }.

export interface DashboardSummary {
  revenue: number;
  purchases: number;
  sales: number;
  inventoryValues: number;
  outstanding: { receivable: number; payable: number };
  users: number;
}

export interface BranchMonthlyRevenuePoint {
  month: string;
  year: number;
  revenue: number;
}

export interface BranchMonthlyRevenue {
  branchId: string;
  branchName: string;
  monthlyRevenue: BranchMonthlyRevenuePoint[];
}

export interface DashboardMonthlyTrendPoint {
  month: string;
  amount: number;
}

export interface DashboardDailyTrendPoint {
  date: string;
  amount: number;
}

export interface DashboardMonthlyTrends {
  purchases: DashboardMonthlyTrendPoint[];
  sales: DashboardMonthlyTrendPoint[];
  revenue: DashboardMonthlyTrendPoint[];
}

export interface DashboardDailyTrends {
  purchases: DashboardDailyTrendPoint[];
  sales: DashboardDailyTrendPoint[];
  revenue: DashboardDailyTrendPoint[];
}

export interface StockDistribution {
  healthy: number;
  low: number;
  critical: number;
}

export interface RecentKpiTransaction {
  transactionNo: string;
  agency?: string;
  branch: string;
  amount: number;
  direction: "INWARD" | "OUTWARD";
  paymentMode: string | null;
  createdAt: string;
  transactionDate: string;
}

export type DashboardPeriod = "ALL" | "LAST_FINANCIAL_YEAR" | "LAST_3_MONTHS" | "LAST_QUARTER" | "LAST_MONTH" | "TODAY" | "CUSTOM";

export interface DashboardBranchOption { id: string; name: string; code?: string }
export interface DashboardAppliedFilters {
  period: DashboardPeriod;
  branchId: string | null;
  startDate: string | null;
  endDate: string | null;
  timeZone: "Asia/Kolkata";
}
export interface DashboardFilterOptions {
  periods: { id: DashboardPeriod; label: string }[];
  branches: { id: string; name: string; code: string }[];
  allowAllBranches: boolean;
}
export interface DashboardRegisterFilters {
  branchId: string | null;
  fromDate: string | null;
  toDate: string | null;
  status: "APPROVED";
  dateField: "invoiceDate";
}

export interface DashboardKPI {
  filters: DashboardAppliedFilters;
  filterOptions: DashboardFilterOptions;
  metricScopes: Record<string, "PERIOD" | "CURRENT">;
  registerFilters: DashboardRegisterFilters;
  summary: DashboardSummary;
  trendGranularity: "DAY" | "MONTH";
  monthlyTrends: DashboardMonthlyTrends;
  dailyTrends: DashboardDailyTrends;
  branchMonthlyRevenue: BranchMonthlyRevenue[];
  stockDistribution: StockDistribution;
  recentTransactions: RecentKpiTransaction[];
}

/** Parts of the dashboard the backend can return on their own, requested in page order. */
export const DASHBOARD_SECTIONS = [
  "filterOptions", "revenue", "purchases", "sales", "users",
  "inventoryValues", "outstanding", "stockDistribution", "recentTransactions",
] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];

/** The dashboard while its sections are still arriving. */
export type DashboardPartialKPI = Pick<DashboardKPI, "filters"> &
  Partial<Omit<DashboardKPI, "filters" | "summary" | "monthlyTrends" | "dailyTrends">> & {
    summary?: Partial<DashboardSummary>;
    monthlyTrends?: Partial<DashboardMonthlyTrends>;
    dailyTrends?: Partial<DashboardDailyTrends>;
  };

export interface DashboardKPIResponse {
  data: DashboardKPI;
}

export interface DashboardKPIParams {
  period?: DashboardPeriod;
  branchId?: string;
  startDate?: string;
  endDate?: string;
}
