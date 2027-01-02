import type { ProductUnit } from "./product";

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  /** Unit the stock is kept in. */
  baseUnit: ProductUnit;
  /** How many baseUnit make one of this unit. The API sends a decimal string. */
  conversionFactor: number | string;
  /** KG, LTR, MT and NOS cannot be changed. */
  isSystem: boolean;
  isActive: boolean;
}
