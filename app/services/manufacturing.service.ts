// Manufacturing API Service — Blending flow (no recipe endpoints)
import { apiFetch } from "./api";
import {
  CreateManufacturePayload,
  ManufacturePreview,
  ManufactureResponse,
  ManufacturesListResponse,
  PreviewRequest,
  ProductManufactureStatus,
  RejectManufacturePayload,
} from "../types/manufacturing";

export interface ListManufacturesParams {
  status?: ProductManufactureStatus;
  branchId?: string;
}

/**
 * Backend wire shape:
 *  - POST /preview        → data: ManufacturePreview (flat)
 *  - POST /manufactures   → data: { manufacture }
 *  - GET  /manufactures   → data: { manufactures }
 *  - GET  /manufactures/:id → data: { manufacture }
 *  - PATCH /manufactures/:id → data: { manufacture } (replaces composition)
 *  - PATCH .../approve|reject → data: { manufacture }
 */
export const manufacturingApi = {
  // POST /api/manufacturing/preview
  async preview(
    payload: PreviewRequest
  ): Promise<{ success: boolean; message: string; data?: ManufacturePreview }> {
    return apiFetch<ManufacturePreview>("api/manufacturing/preview", {
      method: "POST",
      body: payload,
    });
  },

  // POST /api/manufacturing/manufactures
  async createManufacture(
    payload: CreateManufacturePayload
  ): Promise<{ success: boolean; message: string; data?: ManufactureResponse }> {
    return apiFetch<ManufactureResponse>("api/manufacturing/manufactures", {
      method: "POST",
      body: payload,
    });
  },

  // GET /api/manufacturing/manufactures/:manufactureId
  async getManufacture(
    manufactureId: string
  ): Promise<{ success: boolean; message: string; data?: ManufactureResponse }> {
    return apiFetch<ManufactureResponse>(
      `api/manufacturing/manufactures/${manufactureId}`
    );
  },

  // PATCH /api/manufacturing/manufactures/:manufactureId
  // Body matches create — the full composition, not a diff. No recipeId.
  async updateManufacture(
    manufactureId: string,
    payload: CreateManufacturePayload
  ): Promise<{ success: boolean; message: string; data?: ManufactureResponse }> {
    return apiFetch<ManufactureResponse>(
      `api/manufacturing/manufactures/${manufactureId}`,
      { method: "PATCH", body: payload }
    );
  },

  // GET /api/manufacturing/manufactures?status=...&branchId=...
  async listManufactures(
    params?: ListManufacturesParams
  ): Promise<{ success: boolean; message: string; data?: ManufacturesListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append("status", params.status);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    const query = queryParams.toString();
    const url = query
      ? `api/manufacturing/manufactures?${query}`
      : "api/manufacturing/manufactures";
    return apiFetch<ManufacturesListResponse>(url);
  },

  // PATCH /api/manufacturing/manufactures/:manufactureId/approve
  async approveManufacture(
    manufactureId: string
  ): Promise<{ success: boolean; message: string; data?: ManufactureResponse }> {
    return apiFetch<ManufactureResponse>(
      `api/manufacturing/manufactures/${manufactureId}/approve`,
      { method: "PATCH" }
    );
  },

  // PATCH /api/manufacturing/manufactures/:manufactureId/reject
  async rejectManufacture(
    manufactureId: string,
    payload: RejectManufacturePayload = {}
  ): Promise<{ success: boolean; message: string; data?: ManufactureResponse }> {
    return apiFetch<ManufactureResponse>(
      `api/manufacturing/manufactures/${manufactureId}/reject`,
      { method: "PATCH", body: payload }
    );
  },
};
