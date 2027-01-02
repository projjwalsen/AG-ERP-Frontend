import { apiFetch } from "./api";
import type { ProductUnit } from "../types/product";
import type { Unit } from "../types/unit";

export interface UnitPayload {
  name: string;
  symbol: string;
  baseUnit: ProductUnit;
  conversionFactor: number;
}

export const unitApi = {
  async getAll(): Promise<{ success: boolean; message: string; data?: { units: Unit[] } }> {
    return apiFetch<{ units: Unit[] }>("api/units");
  },

  async create(payload: UnitPayload): Promise<{ success: boolean; message: string; data?: { unit: Unit } }> {
    return apiFetch<{ unit: Unit }>("api/units/create", { method: "POST", body: payload });
  },

  async update(
    unitId: string,
    payload: Partial<UnitPayload> & { isActive?: boolean }
  ): Promise<{ success: boolean; message: string; data?: { unit: Unit } }> {
    return apiFetch<{ unit: Unit }>(`api/units/update/${unitId}`, { method: "PATCH", body: payload });
  },
};
