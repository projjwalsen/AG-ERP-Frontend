import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { dashboardApi } from "../services/dashboard.service";
import { logout, resetAuth } from "./authSlice";
import {
  DashboardKPI,
  DashboardKPIParams,
  DashboardFilterOptions,
} from "../types/dashboard";

export interface DashboardState {
  currentRequestId: string | null;
  filterOptions: DashboardFilterOptions | null;
  kpi: DashboardKPI | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: DashboardState = {
  currentRequestId: null,
  filterOptions: null,
  kpi: null,
  isLoading: false,
  error: null,
};

// GET /api/dashboard/kpi
export const fetchDashboardKPI = createAsyncThunk<
  DashboardKPI,
  DashboardKPIParams | undefined,
  { rejectValue: string }
>("dashboard/fetchKPI", async (params, { rejectWithValue, signal }) => {
  try {
    const response = await dashboardApi.getKPI(params, signal);
    if (response.success && response.data) {
      if (!response.data.filters || !response.data.filterOptions || !response.data.metricScopes || !response.data.registerFilters || !response.data.monthlyTrends) {
        return rejectWithValue("Dashboard filter metadata is unavailable. Please retry after updating the backend.");
      }
      return response.data;
    }
    return rejectWithValue(response.message || "Failed to fetch dashboard KPIs");
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch dashboard KPIs";
    return rejectWithValue(message);
  }
});

const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {
    clearDashboardError: (state) => {
      state.error = null;
    },
    resetDashboardState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(logout.fulfilled, () => initialState)
      .addCase(resetAuth, () => initialState)
      .addCase(fetchDashboardKPI.pending, (state, action) => {
        state.currentRequestId = action.meta.requestId;
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchDashboardKPI.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.isLoading = false;
        state.kpi = action.payload;
        state.filterOptions = action.payload.filterOptions;
      })
      .addCase(fetchDashboardKPI.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.isLoading = false;
        state.error = action.meta.aborted ? null : action.payload || "Failed to fetch dashboard KPIs";
      });
  },
});

export const { clearDashboardError, resetDashboardState } = dashboardSlice.actions;
export default dashboardSlice.reducer;
