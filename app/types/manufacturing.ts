// Manufacturing Types — Blending flow (backend /api/manufacturing/*)

import { ProductUnit, ProductType } from "./product";

export type ProductManufactureStatus = "DRAFT" | "APPROVED" | "REJECTED";
export type ManufactureType = "BLENDING";

/** Prisma Decimal may arrive as string or number depending on endpoint. */
export type DecimalLike = string | number;

export interface ManufactureItemInput {
  productId: string;
  batchId: string;
  quantity: number;
  unit: ProductUnit;
  /** Optional override; otherwise batch/product density is used. */
  density?: number;
}

/** Shared body for POST /preview and POST /manufactures */
export interface CreateManufacturePayload {
  branchId: string;
  outputProductId: string;
  outputQuantity: number;
  outputUnit: ProductUnit;
  overheadCost?: number;
  remarks?: string;
  items: ManufactureItemInput[];
}

export type PreviewRequest = CreateManufacturePayload;

export interface PreviewShortage {
  productId: string;
  productName?: string;
  batchId?: string;
  batchNo?: string;
  requiredQuantity: number;
  availableQuantity: number;
  shortage: number;
  unit: ProductUnit;
}

export interface ManufacturePreview {
  canManufacture: boolean;
  outputQuantity: number;
  outputUnit?: ProductUnit;
  outputDensity?: number;
  /** Raw material cost (Σ purchasePrice × qty) */
  rmCost?: number;
  rawMaterialCost?: number;
  overheadCost?: number;
  totalCost?: number;
  totalManufacturingCost?: number;
  unitCost?: number;
  unitManufacturingCost?: number;
  shortages?: PreviewShortage[];
  /** Legacy key some responses may still use */
  insufficient?: PreviewShortage[];
  items?: Array<{
    productId: string;
    productName?: string;
    batchId: string;
    batchNo?: string;
    quantity: number;
    unit: ProductUnit;
    density?: number;
    purchasePrice?: number;
    unitCost?: number;
    totalCost?: number;
  }>;
}

export interface ProductManufactureItem {
  id?: string;
  manufactureId?: string;
  productId: string;
  batchId: string;
  quantity: DecimalLike;
  unit: ProductUnit;
  density?: DecimalLike | null;
  unitCost?: number;
  totalCost?: number;
  purchasePrice?: number;
  product?: {
    id: string;
    name: string;
    sku?: string;
    density?: number;
  };
  batch?: {
    id: string;
    batchNo: string;
    purchasePrice?: number;
  };
  productName?: string;
  batchNo?: string;
}

export interface ProductManufactureConsumption {
  id: string;
  manufactureId: string;
  productId: string;
  batchId: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
  totalCost: number;
  density?: number | null;
  createdAt?: string;
  productName?: string;
  batchNo?: string;
  product?: { id: string; name: string; sku?: string };
  batch?: { id: string; batchNo: string };
}

export interface ProductManufacture {
  id: string;
  type?: ManufactureType | string;
  outputProductId: string;
  branchId: string;
  outputBatchId: string | null;
  outputBatchNo: string;
  outputQuantity: DecimalLike;
  outputUnit: ProductUnit;
  outputDensity?: DecimalLike | null;
  overheadCost?: number;
  rmCost?: number;
  rawMaterialCost?: number;
  totalManufacturingCost: number;
  unitManufacturingCost: number;
  remarks: string | null;
  status: ProductManufactureStatus;
  voucherId: string | null;
  createdById: string;
  approvedById: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  outputProduct?: {
    id: string;
    name: string;
    sku?: string;
    productType?: ProductType;
    density?: number;
  };
  branch?: {
    id: string;
    name: string;
    code?: string;
  };
  /** Composition lines (draft + approved) */
  items?: ProductManufactureItem[];
  consumptions?: ProductManufactureConsumption[];
  voucher?: {
    id: string;
    voucherNo: string;
    voucherType: string;
    narration?: string;
    totalAmount?: number;
    entries?: Array<{
      id: string;
      entryType: string;
      amount: number;
      ledgerId: string;
      productId?: string;
      narration?: string;
    }>;
  };
}

export interface RejectManufacturePayload {
  remarks?: string;
}

export interface ManufactureResponse {
  manufacture: ProductManufacture;
}

export interface ManufacturesListResponse {
  manufactures: ProductManufacture[];
}

// ----- Helpers (keep in sync with backend blending math) -----

export function toFiniteNumber(value: DecimalLike | null | undefined, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function sumQuantities(items: Array<{ quantity: number }>): number {
  return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

/** Weighted output density = Σ(qtyᵢ × densᵢ) / Σ(qtyᵢ) */
export function calcOutputDensity(
  items: Array<{ quantity: number; density: number }>
): number {
  const qty = sumQuantities(items);
  if (qty <= 0) return 0;
  const weighted = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.density) || 0),
    0
  );
  return weighted / qty;
}

/** RM cost = Σ(purchasePriceᵢ × qtyᵢ) */
export function calcRmCost(
  items: Array<{ quantity: number; purchasePrice: number }>
): number {
  return items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.purchasePrice) || 0),
    0
  );
}

export function calcTotalCost(rmCost: number, overheadCost = 0): number {
  return (Number(rmCost) || 0) + Math.max(0, Number(overheadCost) || 0);
}

export function calcUnitCost(totalCost: number, outputQty: number): number {
  if (!(outputQty > 0)) return 0;
  return totalCost / outputQty;
}

export function quantitiesMatch(a: number, b: number, tolerance = 0.001): boolean {
  return Math.abs((Number(a) || 0) - (Number(b) || 0)) <= tolerance;
}

/** Manufacturing quantities are stored to 3 decimal places. */
export function formatManufactureQty(value: DecimalLike | null | undefined): string {
  return toFiniteNumber(value).toFixed(3);
}

export interface CompositionBatchLine {
  key: string;
  batchId: string;
  batchNo: string;
  quantity: number;
  unit: ProductUnit;
  density: number | null;
  unitCost: number | null;
  totalCost: number | null;
}

export interface CompositionProductGroup {
  key: string;
  productId: string;
  productName: string;
  unit: ProductUnit;
  quantity: number;
  batches: CompositionBatchLine[];
}

/** Group composition rows by product so the view can show a batch-wise breakdown. */
export function groupCompositionByProduct(
  manufacture: ProductManufacture
): CompositionProductGroup[] {
  const sources =
    manufacture.items && manufacture.items.length > 0
      ? manufacture.items
      : manufacture.consumptions || [];

  const groups = new Map<string, CompositionProductGroup>();

  sources.forEach((line, idx) => {
    const productName = line.productName || line.product?.name || line.productId;
    const key = line.productId || productName;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        productId: line.productId,
        productName,
        unit: line.unit,
        quantity: 0,
        batches: [],
      };
      groups.set(key, group);
    }

    const quantity = toFiniteNumber(line.quantity);
    group.quantity += quantity;
    const unitCost = line.unitCost != null ? toFiniteNumber(line.unitCost) : null;
    const totalCost =
      line.totalCost != null
        ? toFiniteNumber(line.totalCost)
        : unitCost != null
          ? unitCost * quantity
          : null;

    group.batches.push({
      key: line.id || `${line.batchId}-${idx}`,
      batchId: line.batchId,
      batchNo: line.batchNo || line.batch?.batchNo || line.batchId,
      quantity,
      unit: line.unit,
      density:
        line.density != null && line.density !== ""
          ? toFiniteNumber(line.density)
          : null,
      unitCost,
      totalCost,
    });
  });

  return Array.from(groups.values());
}

export function previewRmCost(preview: ManufacturePreview | null | undefined): number {
  if (!preview) return 0;
  return toFiniteNumber(preview.rmCost ?? preview.rawMaterialCost);
}

export function previewTotalCost(preview: ManufacturePreview | null | undefined): number {
  if (!preview) return 0;
  return toFiniteNumber(preview.totalCost ?? preview.totalManufacturingCost);
}

export function previewUnitCost(preview: ManufacturePreview | null | undefined): number {
  if (!preview) return 0;
  return toFiniteNumber(preview.unitCost ?? preview.unitManufacturingCost);
}

export function previewShortages(
  preview: ManufacturePreview | null | undefined
): PreviewShortage[] {
  if (!preview) return [];
  return preview.shortages || preview.insufficient || [];
}
