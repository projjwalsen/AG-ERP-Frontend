import type { AvailableBatch } from "@/app/types/inventory";
import type { ProductUnit } from "@/app/types/product";

export interface SaleBatchAllocation {
  batchId: string;
  batchNo: string;
  availableQtyKG: number;
  availableQtyLTR: number;
  quantity: number;
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Up to three decimals, without trailing zeros. */
export const formatQuantity = (value: number) => String(round3(Number(value) || 0));

/** Stock of a batch in the unit being sold. Counted items (NOS) are kept in the KG column. */
export function availableInUnit(
  batch: Pick<SaleBatchAllocation, "availableQtyKG" | "availableQtyLTR">,
  unit: ProductUnit
): number {
  if (unit === "LTR") return batch.availableQtyLTR;
  // Rounded down, so a full-batch sale never asks for more than the batch holds.
  if (unit === "MT") return Math.floor(batch.availableQtyKG) / 1000;
  return batch.availableQtyKG;
}

export const allocatedQuantity = (batches: SaleBatchAllocation[]) =>
  round3(batches.reduce((sum, batch) => sum + (Number(batch.quantity) || 0), 0));

/**
 * One row per batch in stock, with the wanted quantity filled from the oldest
 * batch onwards. What the stock cannot cover is left out for the form to report.
 */
export function allocateBatches(
  stock: AvailableBatch[],
  unit: ProductUnit,
  wanted = 0
): SaleBatchAllocation[] {
  let remaining = round3(wanted);
  return [...stock]
    .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""))
    .map((batch) => ({
      batchId: String(batch.id),
      batchNo: String(batch.batchNo ?? batch.id),
      availableQtyKG: Number(batch.availableQtyKG) || 0,
      availableQtyLTR: Number(batch.availableQtyLTR) || 0,
    }))
    .filter((batch) => batch.availableQtyKG > 0 || batch.availableQtyLTR > 0)
    .map((batch) => {
      const quantity = round3(Math.max(0, Math.min(remaining, availableInUnit(batch, unit))));
      remaining = round3(remaining - quantity);
      return { ...batch, quantity };
    });
}
