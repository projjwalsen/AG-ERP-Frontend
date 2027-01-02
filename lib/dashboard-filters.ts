import type { BranchMonthlyRevenue, DashboardAppliedFilters, DashboardBranchOption, DashboardKPIParams, DashboardPeriod, DashboardRegisterFilters } from "@/app/types/dashboard";
import { dateRangeError, displayDate, isCalendarDate } from "./form-validation";

export const DASHBOARD_PERIODS: { id: DashboardPeriod; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "LAST_FINANCIAL_YEAR", label: "Last FYear" },
  { id: "LAST_3_MONTHS", label: "Last 3 Months" },
  { id: "LAST_QUARTER", label: "Last Quarter (3 months)" },
  { id: "LAST_MONTH", label: "Last Month" },
  { id: "TODAY", label: "Today" },
  { id: "CUSTOM", label: "Custom" },
];

export function customDashboardRangeError(start?: string, end?: string): string {
  if (!start || !end) return "Select both dates and apply the range.";
  return dateRangeError(start, end);
}

/** Informational fields for presets; these bounds never become preset API parameters. */
export function dashboardDisplayRange(period: DashboardPeriod, resolved?: DashboardAppliedFilters) {
  if (period === "ALL") {
    return { startDate: resolved?.period === "ALL" ? resolved.startDate ?? "" : "", endDate: resolved?.period === "ALL" ? resolved.endDate ?? "" : "" };
  }
  if (period !== "CUSTOM" && resolved?.period === period) {
    return { startDate: resolved.startDate ?? "", endDate: resolved.endDate ?? "" };
  }
  return { startDate: "", endDate: "" };
}

export function allowedDashboardBranch(id: string, branches: DashboardBranchOption[], all: boolean): boolean {
  return (all && id === "") || (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) && branches.some((branch) => branch.id === id));
}

/** Presets are resolved by the backend in IST; no browser date arithmetic. */
export function dashboardQuery(params: DashboardKPIParams = {}): string {
  const query = new URLSearchParams();
  if (params.period) {
    if (!DASHBOARD_PERIODS.some((period) => period.id === params.period)) throw new Error("Select a valid dashboard period.");
    query.set("period", params.period);
  }
  if (params.branchId) query.set("branchId", params.branchId);
  if (!params.period || params.period === "CUSTOM") {
    const error = params.period === "CUSTOM"
      ? customDashboardRangeError(params.startDate, params.endDate)
      : dateRangeError(params.startDate, params.endDate);
    if (error) throw new Error(error);
    if (params.startDate) query.set("startDate", params.startDate);
    if (params.endDate) query.set("endDate", params.endDate);
  }
  return query.toString();
}

export function dashboardRangeCaption(filters: DashboardAppliedFilters): string {
  if (!filters.startDate && !filters.endDate) return "All history";
  return `${filters.startDate ? displayDate(filters.startDate) : "Beginning"} – ${filters.endDate ? displayDate(filters.endDate) : "Present"} (IST, inclusive)`;
}

export function dashboardRegisterHref(filters: DashboardRegisterFilters, tab: "purchase" | "sales"): string {
  const query = new URLSearchParams({ tab, status: filters.status });
  if (filters.branchId) query.set("branchId", filters.branchId);
  if (filters.fromDate) query.set("fromDate", filters.fromDate);
  if (filters.toDate) query.set("toDate", filters.toDate);
  return `/purchase-sales?${query.toString()}`;
}

export function dashboardRevenueHref(filters: DashboardAppliedFilters): string {
  const query = new URLSearchParams({ period: filters.period });
  if (filters.branchId) query.set("branchId", filters.branchId);
  if (filters.startDate) query.set("fromDate", filters.startDate);
  if (filters.endDate) query.set("toDate", filters.endDate);
  return `/dashboard/revenue?${query.toString()}`;
}

export function dashboardOutstandingHref(filters: DashboardAppliedFilters, type: "AR" | "AP"): string {
  const query = new URLSearchParams({ type, period: filters.period });
  if (filters.branchId) query.set("branchId", filters.branchId);
  if (filters.startDate) query.set("startDate", filters.startDate);
  if (filters.endDate) query.set("endDate", filters.endDate);
  return `/reports/outstanding?${query.toString()}`;
}

export function dashboardTransactionDate(value: string): string {
  if (!value || !isCalendarDate(value.split("T")[0]) || !Number.isFinite(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

export function dashboardRevenuePoints(branches: BranchMonthlyRevenue[], selectedBranch = "all") {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const totals = new Map<string, { month: string; year: number; monthIndex: number; revenue: number }>();
  for (const branch of branches) {
    if (selectedBranch !== "all" && branch.branchId !== selectedBranch) continue;
    for (const point of branch.monthlyRevenue) {
      const key = `${point.year}-${point.month}`;
      const current = totals.get(key);
      totals.set(key, { month: `${point.month} ${point.year}`, year: point.year, monthIndex: monthNames.indexOf(point.month), revenue: (current?.revenue ?? 0) + point.revenue });
    }
  }
  return [...totals.values()].sort((a, b) => a.year - b.year || a.monthIndex - b.monthIndex)
    .map(({ month, revenue }) => ({ month, revenue }));
}
