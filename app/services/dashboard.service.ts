// Dashboard API Service — matches AG-ERP-Backend/src/modules/dashboard
import { apiFetch } from "./api";
import { dashboardQuery } from "@/lib/dashboard-filters";
import {
  DashboardKPI,
  DashboardKPIParams,
  DashboardPartialKPI,
  DashboardSection,
} from "@/app/types/dashboard";

export const dashboardApi = {
  /**
   * GET /api/dashboard/kpi
   * Returns { success, message, data: DashboardKPI }
   *
   * Optional query params:
   *   - branchId  string (only honored when actor has ALL branch access)
   *   - startDate calendar date string (inclusive)
   *   - period    explicit preset, resolved by the backend in Asia/Kolkata
   *   - endDate   calendar date string (inclusive); All covers all history
   */
  async getKPI(
    params?: DashboardKPIParams,
    signal?: AbortSignal
  ): Promise<{ success: boolean; message: string; data?: DashboardKPI }> {
    const query = dashboardQuery(params);
    const url = query ? `api/dashboard/kpi?${query}` : "api/dashboard/kpi";
    return apiFetch<DashboardKPI>(url, { signal });
  },

  /** GET /api/dashboard/kpi?section=… — one section, so each card can load on its own. */
  async getSection(
    section: DashboardSection,
    params?: DashboardKPIParams,
    signal?: AbortSignal
  ): Promise<{ success: boolean; message: string; data?: DashboardPartialKPI }> {
    const query = new URLSearchParams(dashboardQuery(params));
    query.set("section", section);
    return apiFetch<DashboardPartialKPI>(`api/dashboard/kpi?${query}`, { signal });
  },
};
