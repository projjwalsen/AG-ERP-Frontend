import type { Unit } from "@/app/types/unit";
import { ORDER_UNITS, type OrderUnit } from "@/lib/asset-order";

export interface OrderUnitOption {
  value: string;
  label: string;
  description?: string;
  /** Unit the order is stored in, and the unit its price is for. */
  stockUnit: OrderUnit;
  /** How many stock units make one of this unit. */
  factor: number;
}

const BUILT_IN: OrderUnitOption[] = ORDER_UNITS.map((unit) => ({
  ...unit,
  stockUnit: unit.value,
  factor: 1,
}));

/** KG, LTR and NOS, followed by the active units added in Unit Master. */
export function orderUnitOptions(units: Unit[]): OrderUnitOption[] {
  const added = units
    .filter((unit) => unit.isActive && !unit.isSystem && Number(unit.conversionFactor) > 0)
    .map((unit): OrderUnitOption => {
      // Orders are stored in KG, LTR or NOS, so tonnes go in as KG.
      const tonnes = unit.baseUnit === "MT";
      const stockUnit: OrderUnit = unit.baseUnit === "MT" ? "KG" : unit.baseUnit;
      const factor = Number(unit.conversionFactor) * (tonnes ? 1000 : 1);
      return {
        value: unit.symbol,
        label: unit.symbol,
        description: `${unit.name}: ${factor} ${stockUnit}`,
        stockUnit,
        factor,
      };
    });
  return [...BUILT_IN, ...added];
}

/** What a line entered in any unit is stored as. Quantities keep three decimals. */
export function toStockQuantity(quantity: number, unit: string, options: OrderUnitOption[]) {
  const option = options.find((entry) => entry.value === unit);
  if (!option) return { quantity: 0, unit: "KG" as OrderUnit, converted: false };
  return {
    quantity: Math.round((Number(quantity) || 0) * option.factor * 1000) / 1000,
    unit: option.stockUnit,
    converted: option.value !== option.stockUnit,
  };
}
