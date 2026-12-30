import { ProductUnit } from "./product";

export type DistillationStatus =
  | "PROCESSING"
  | "AWAITING_APPROVAL"
  | "TERMINATED"
  | "APPROVED"
  | "REJECTED";

export interface DistillationInputLine {
  id: string;
  productId: string;
  batchId: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
  totalCost: number;
  productName?: string | null;
  batchNo?: string | null;
  product?: { id: string; name: string; sku?: string };
  batch?: { id: string; batchNo: string; purchasePrice?: number };
}

export interface DistillationWastageLine {
  id?: string;
  productId?: string | null;
  batchId?: string | null;
  isNewProduct?: boolean;
  newProductName?: string | null;
  newProductSku?: string | null;
  quantity: number;
  unit: ProductUnit;
  productName?: string | null;
  batchNo?: string | null;
  product?: { id: string; name: string; sku?: string } | null;
}

export interface DistillationOverheadLine {
  id?: string;
  description: string;
  cost: number;
  categoryId?: string | null;
  journalId?: string | null;
}

export interface Distillation {
  id: string;
  branchId: string;
  outputProductName: string;
  processingMinutes: number;
  startedAt: string;
  endsAt: string;
  status: DistillationStatus;
  inputsDeducted?: boolean;
  outputProductId?: string | null;
  outputBatchId?: string | null;
  outputBatchNo?: string | null;
  outputQuantity?: number | null;
  outputUnit: ProductUnit;
  outputDensity?: number | null;
  basePrice?: number | null;
  remarks?: string | null;
  createdById: string;
  createdBy?: { id: string; name: string } | null;
  approvedById?: string | null;
  approvedBy?: { id: string; name: string } | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  branch?: { id: string; name: string; code?: string };
  outputProduct?: {
    id: string;
    name: string;
    sku?: string;
    density?: number;
    sellPricePerUnit?: number;
    baseUnit?: ProductUnit;
  } | null;
  inputs?: DistillationInputLine[];
  wastages?: DistillationWastageLine[];
  overheads?: DistillationOverheadLine[];
}

export interface CreateDistillationPayload {
  branchId: string;
  outputProductName?: string;
  outputProductId?: string;
  processingMinutes: number;
  outputUnit?: ProductUnit;
  remarks?: string;
  items: Array<{
    productId: string;
    batchId: string;
    quantity: number;
    unit: ProductUnit;
  }>;
}

export interface WastagePayloadLine {
  productId?: string;
  isNewProduct?: boolean;
  newProductName?: string;
  newProductSku?: string;
  quantity: number;
  unit?: ProductUnit;
}

export interface ApproveDistillationPayload {
  outputProductName: string;
  outputQuantity: number;
  outputDensity?: number;
  basePrice: number;
  outputUnit?: ProductUnit;
  sku?: string;
  category?: string;
  wastages: WastagePayloadLine[];
  overheads?: Array<{ description?: string; categoryId?: string; cost: number }>;
  remarks?: string;
}

export function remainingMs(endsAt: string | Date, now = Date.now()): number {
  return Math.max(0, new Date(endsAt).getTime() - now);
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
