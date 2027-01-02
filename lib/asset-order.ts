import type { LedgerGroupMaster } from "@/app/types/ledger";

export type OrderLineType = "INVENTORY" | "ASSET";

export interface SubGroupOption {
  id: string;
  label: string;
}

export type OrderUnit = "KG" | "LTR" | "NOS";

export const ORDER_UNITS: { value: OrderUnit; label: OrderUnit }[] = [
  { value: "KG", label: "KG" },
  { value: "LTR", label: "LTR" },
  { value: "NOS", label: "NOS" },
];

export interface AssetOrderLine {
  id: string;
  assetName: string;
  quantity: number;
  /** KG, LTR, NOS or the symbol of a unit from Unit Master. */
  unit: string;
  price: number;
  gstPercent: string;
  subGroupId: string;
}

export function emptyAssetLine(id: string): AssetOrderLine {
  return {
    id,
    assetName: "",
    quantity: 0,
    unit: "NOS",
    price: 0,
    gstPercent: "",
    subGroupId: "",
  };
}

export function isAssetOrder(orderType?: string | null) {
  return orderType === "ASSET";
}

export function orderTypeLabel(orderType?: string | null) {
  return isAssetOrder(orderType) ? "Asset" : "Inventory";
}

/** Child groups only. A group with no parent is rejected by the backend. */
export function childGroupOptions(groups: LedgerGroupMaster[]): SubGroupOption[] {
  const byId = new Map(groups.map((group) => [group.id, group]));
  return groups
    .filter((group) => Boolean(group.parentId))
    .map((group) => {
      const parent = group.parent || (group.parentId ? byId.get(group.parentId) : undefined);
      const parentName = parent?.name?.trim();
      return {
        id: group.id,
        label: parentName ? `${parentName} / ${group.name}` : group.name,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function subgroupPath(item: {
  ledgerGroup?: { name?: string | null } | null;
  ledgerSubGroup?: { name?: string | null } | null;
}) {
  const parent = item.ledgerGroup?.name?.trim();
  const child = item.ledgerSubGroup?.name?.trim();
  if (parent && child) return `${parent} / ${child}`;
  return child || parent || "-";
}

export function lineGstAmount(quantity: number, price: number, gstPercent: number) {
  const taxable = Number(quantity || 0) * Number(price || 0);
  const gst = (taxable * Number(gstPercent || 0)) / 100;
  return { taxable, gst, total: taxable + gst };
}

export function parseGstPercent(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Product master GST, including Decimal values that arrive as strings. */
export function readApplicableGst(value: unknown): number {
  if (value == null || value === "") return 0;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
