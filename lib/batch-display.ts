const NEGATIVE_STOCK_PREFIX = "NEGATIVE-STOCK-";

export function saleBatchDisplay(value?: string | null): string {
  if (!value) return "-";
  if (value.startsWith(NEGATIVE_STOCK_PREFIX) && value.length > NEGATIVE_STOCK_PREFIX.length + 2) {
    return `${value.slice(0, NEGATIVE_STOCK_PREFIX.length + 2)}..`;
  }
  return value;
}
