import { apiFetch } from "./api";
import {
  ApproveDistillationPayload,
  CreateDistillationPayload,
  Distillation,
  WastagePayloadLine,
} from "../types/distillation";

export const distillationApi = {
  async create(
    payload: CreateDistillationPayload
  ): Promise<{ success: boolean; message: string; data?: { distillation: Distillation } }> {
    return apiFetch("api/manufacturing/distillations", {
      method: "POST",
      body: payload,
    });
  },

  async list(params?: {
    branchId?: string;
  }): Promise<{ success: boolean; message: string; data?: { distillations: Distillation[] } }> {
    const queryParams = new URLSearchParams();
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    const query = queryParams.toString();
    const url = query
      ? `api/manufacturing/distillations?${query}`
      : "api/manufacturing/distillations";
    return apiFetch(url);
  },

  async getById(
    id: string
  ): Promise<{ success: boolean; message: string; data?: { distillation: Distillation } }> {
    return apiFetch(`api/manufacturing/distillations/${id}`);
  },

  async terminate(
    id: string,
    payload: { wastages: WastagePayloadLine[]; remarks?: string }
  ): Promise<{ success: boolean; message: string; data?: { distillation: Distillation } }> {
    return apiFetch(`api/manufacturing/distillations/${id}/terminate`, {
      method: "POST",
      body: payload,
    });
  },

  async reject(
    id: string,
    payload: { wastages: WastagePayloadLine[]; remarks?: string }
  ): Promise<{ success: boolean; message: string; data?: { distillation: Distillation } }> {
    return apiFetch(`api/manufacturing/distillations/${id}/reject`, {
      method: "POST",
      body: payload,
    });
  },

  async approve(
    id: string,
    payload: ApproveDistillationPayload
  ): Promise<{ success: boolean; message: string; data?: { distillation: Distillation } }> {
    return apiFetch(`api/manufacturing/distillations/${id}/approve`, {
      method: "POST",
      body: payload,
    });
  },
};
