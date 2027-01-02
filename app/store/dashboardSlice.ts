import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import { dashboardApi } from "../services/dashboard.service";
import { logout, resetAuth } from "./authSlice";
import {
  DASHBOARD_SECTIONS,
  DashboardKPIParams,
  DashboardFilterOptions,
  DashboardPartialKPI,
  DashboardSection,
} from "../types/dashboard";

export interface DashboardState {
  currentRequestId: string | null;
  /** Identifies the latest load; results from any earlier load are ignored. */
  loadId: string | null;
  /** The filters `kpi` belongs to. */
  params: DashboardKPIParams | null;
  filterOptions: DashboardFilterOptions | null;
  /** Fills in section by section while a load is running. */
  kpi: DashboardPartialKPI | null;
  sectionErrors: Partial<Record<DashboardSection, string>>;
  isLoading: boolean;
  /** Set only when no section could be loaded. */
  error: string | null;
}

const initialState: DashboardState = {
  currentRequestId: null,
  loadId: null,
  params: null,
  filterOptions: null,
  kpi: null,
  sectionErrors: {},
  isLoading: false,
  error: null,
};

/** Returns the section's data, or throws with a message that can be shown to the user. */
async function requestSection(section: DashboardSection, params: DashboardKPIParams, signal?: AbortSignal) {
  const response = await dashboardApi.getSection(section, params, signal);
  if (!response.success || !response.data) {
    throw new Error(response.message || "Failed to fetch dashboard KPIs");
  }
  if (!response.data.filters || !response.data.metricScopes || !response.data.registerFilters) {
    throw new Error("Dashboard filter metadata is unavailable. Please retry after updating the backend.");
  }
  return response.data;
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Failed to fetch dashboard KPIs";

// Requests every section at once and stores each one as soon as it arrives.
export const fetchDashboardKPI = createAsyncThunk<
  void,
  DashboardKPIParams,
  { rejectValue: string }
>("dashboard/fetchKPI", async (params, { dispatch, rejectWithValue, requestId, signal }) => {
  const errors = await Promise.all(DASHBOARD_SECTIONS.map(async (section) => {
    try {
      dispatch(sectionLoaded({ loadId: requestId, section, data: await requestSection(section, params, signal) }));
      return null;
    } catch (error: unknown) {
      const message = errorMessage(error);
      if (!signal.aborted) dispatch(sectionFailed({ loadId: requestId, section, message }));
      return message;
    }
  }));
  const [firstError] = errors;
  if (firstError && errors.every(Boolean)) return rejectWithValue(firstError);
});

/** Reloads one failed section without disturbing the cards that are already shown. */
export const retryDashboardSection = createAsyncThunk<
  void,
  DashboardSection,
  { state: { dashboard: DashboardState } }
>("dashboard/retrySection", async (section, { dispatch, getState }) => {
  const { loadId, params } = getState().dashboard;
  if (!loadId || !params) return;
  dispatch(sectionRetrying(section));
  try {
    dispatch(sectionLoaded({ loadId, section, data: await requestSection(section, params) }));
  } catch (error: unknown) {
    dispatch(sectionFailed({ loadId, section, message: errorMessage(error) }));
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
    sectionLoaded: (state, action: PayloadAction<{ loadId: string; section: DashboardSection; data: DashboardPartialKPI }>) => {
      const { loadId, section, data } = action.payload;
      if (state.loadId !== loadId) return;
      delete state.sectionErrors[section];
      state.kpi = {
        ...state.kpi,
        ...data,
        summary: { ...state.kpi?.summary, ...data.summary },
        monthlyTrends: { ...state.kpi?.monthlyTrends, ...data.monthlyTrends },
        dailyTrends: { ...state.kpi?.dailyTrends, ...data.dailyTrends },
      };
      if (data.filterOptions) state.filterOptions = data.filterOptions;
    },
    sectionFailed: (state, action: PayloadAction<{ loadId: string; section: DashboardSection; message: string }>) => {
      const { loadId, section, message } = action.payload;
      if (state.loadId === loadId) state.sectionErrors[section] = message;
    },
    sectionRetrying: (state, action: PayloadAction<DashboardSection>) => {
      delete state.sectionErrors[action.payload];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(logout.fulfilled, () => initialState)
      .addCase(resetAuth, () => initialState)
      .addCase(fetchDashboardKPI.pending, (state, action) => {
        state.currentRequestId = action.meta.requestId;
        state.loadId = action.meta.requestId;
        state.params = action.meta.arg;
        // Drop the previous figures; its range stays visible until the new one is resolved.
        state.kpi = state.kpi && { filters: state.kpi.filters };
        state.sectionErrors = {};
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchDashboardKPI.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.isLoading = false;
      })
      .addCase(fetchDashboardKPI.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.isLoading = false;
        state.error = action.meta.aborted ? null : action.payload || "Failed to fetch dashboard KPIs";
      });
  },
});

export const { clearDashboardError, resetDashboardState, sectionLoaded, sectionFailed } = dashboardSlice.actions;
const { sectionRetrying } = dashboardSlice.actions;
export default dashboardSlice.reducer;
