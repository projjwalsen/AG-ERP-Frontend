import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  CreateSalesOrderPayload,
  GetSalesOrdersParams,
  salesOrderApi,
  RejectSalesOrderPayload,
} from "../services/sales-order.service";
import {
  SalesOrder,
  SalesOrdersListResponse,
  SalesOrdersPaginationMeta,
} from "../types/sales-order";

export interface SalesOrdersState {
  listRequestId?: string;
  salesOrders: SalesOrder[];
  currentSalesOrder: SalesOrder | null;
  isLoading: boolean;
  error: string | null;
  pagination: SalesOrdersPaginationMeta | null;
}

const initialState: SalesOrdersState = {
  salesOrders: [],
  currentSalesOrder: null,
  isLoading: false,
  error: null,
  pagination: null,
};

export const fetchAllSalesOrders = createAsyncThunk<
  SalesOrdersListResponse,
  GetSalesOrdersParams | undefined,
  { rejectValue: string }
>("salesOrders/fetchAll", async (params, { rejectWithValue }) => {
  try {
    const response = await salesOrderApi.getAll(params);
    if (response.success && response.data) return response.data;
    return rejectWithValue(response.message || "Failed to fetch sales orders");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch sales orders";
    return rejectWithValue(message);
  }
});

export const fetchSalesOrderById = createAsyncThunk<
  SalesOrder,
  string,
  { rejectValue: string }
>("salesOrders/fetchById", async (salesOrderId, { rejectWithValue }) => {
  try {
    const response = await salesOrderApi.getById(salesOrderId);
    if (response.success && response.data) return response.data;
    return rejectWithValue(response.message || "Failed to fetch sales order");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch sales order";
    return rejectWithValue(message);
  }
});

export const createSalesOrder = createAsyncThunk<
  SalesOrder,
  CreateSalesOrderPayload,
  { rejectValue: string }
>("salesOrders/create", async (payload, { rejectWithValue }) => {
  try {
    const response = await salesOrderApi.create(payload);
    if (response.success && response.data) return response.data;
    return rejectWithValue(response.message || "Failed to create sales order");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create sales order";
    return rejectWithValue(message);
  }
});

export const approveSalesOrder = createAsyncThunk<
  SalesOrder,
  string,
  { rejectValue: string }
>("salesOrders/approve", async (salesOrderId, { rejectWithValue }) => {
  try {
    const response = await salesOrderApi.approve(salesOrderId);
    if (response.success && response.data) return response.data;
    return rejectWithValue(response.message || "Failed to approve sales order");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to approve sales order";
    return rejectWithValue(message);
  }
});

export const rejectSalesOrder = createAsyncThunk<
  SalesOrder,
  RejectSalesOrderPayload,
  { rejectValue: string }
>("salesOrders/reject", async (payload, { rejectWithValue }) => {
  try {
    const response = await salesOrderApi.reject(payload);
    if (response.success && response.data) return response.data;
    return rejectWithValue(response.message || "Failed to reject sales order");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to reject sales order";
    return rejectWithValue(message);
  }
});

const salesOrdersSlice = createSlice({
  name: "salesOrders",
  initialState,
  reducers: {
    clearSalesOrdersError: (state) => {
      state.error = null;
    },
    clearCurrentSalesOrder: (state) => {
      state.currentSalesOrder = null;
    },
    resetSalesOrdersState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllSalesOrders.pending, (state, action) => {
        state.listRequestId = action.meta.requestId;
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAllSalesOrders.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.isLoading = false;
        state.salesOrders = action.payload.data || [];
        state.pagination = action.payload.meta || null;
      })
      .addCase(fetchAllSalesOrders.rejected, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.isLoading = false;
        state.error = action.payload || "Failed to fetch sales orders";
      })
      .addCase(fetchSalesOrderById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchSalesOrderById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentSalesOrder = action.payload;
      })
      .addCase(fetchSalesOrderById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to fetch sales order";
      })
      .addCase(createSalesOrder.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createSalesOrder.fulfilled, (state, action) => {
        state.isLoading = false;
        state.salesOrders.unshift(action.payload);
      })
      .addCase(createSalesOrder.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to create sales order";
      })
      .addCase(approveSalesOrder.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(approveSalesOrder.fulfilled, (state, action) => {
        state.isLoading = false;
        state.salesOrders = state.salesOrders.filter((so) => so.id !== action.payload.id);
        if (state.pagination) state.pagination.total = Math.max(0, state.pagination.total - 1);
      })
      .addCase(approveSalesOrder.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to approve sales order";
      })
      .addCase(rejectSalesOrder.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(rejectSalesOrder.fulfilled, (state, action) => {
        state.isLoading = false;
        state.salesOrders = state.salesOrders.filter((so) => so.id !== action.payload.id);
        if (state.pagination) state.pagination.total = Math.max(0, state.pagination.total - 1);
      })
      .addCase(rejectSalesOrder.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to reject sales order";
      });
  },
});

export const {
  clearSalesOrdersError,
  clearCurrentSalesOrder,
  resetSalesOrdersState,
} = salesOrdersSlice.actions;
export default salesOrdersSlice.reducer;
