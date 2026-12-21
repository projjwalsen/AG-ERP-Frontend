"use client";

import { Layers } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  ProductManufacture,
  formatManufactureQty,
  groupCompositionByProduct,
  toFiniteNumber,
} from "@/app/types/manufacturing";

export function OutputProductTable({
  manufacture,
}: {
  manufacture: ProductManufacture;
}) {
  const product = manufacture.outputProduct;
  const totalCost = Number(manufacture.totalManufacturingCost) || 0;
  const unitCost = Number(manufacture.unitManufacturingCost) || 0;

  return (
    <div>
      <p className="text-sm font-medium text-gray-900 mb-2">Output product</p>
      <div className="border border-gray-200 rounded-md overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="text-left px-3 py-2 font-medium">Product</th>
              <th className="text-left px-3 py-2 font-medium">SKU</th>
              <th className="text-left px-3 py-2 font-medium">Batch</th>
              <th className="text-right px-3 py-2 font-medium">Qty</th>
              <th className="text-left px-3 py-2 font-medium">Unit</th>
              <th className="text-right px-3 py-2 font-medium">Density</th>
              <th className="text-right px-3 py-2 font-medium">Unit cost</th>
              <th className="text-right px-3 py-2 font-medium">Total cost</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-gray-100">
              <td className="px-3 py-2 font-medium text-gray-900">
                {product?.name || "—"}
              </td>
              <td className="px-3 py-2 font-mono text-gray-700">
                {product?.sku || "—"}
              </td>
              <td className="px-3 py-2 font-mono text-gray-700">
                {manufacture.outputBatchNo || "—"}
              </td>
              <td className="px-3 py-2 text-right font-mono text-gray-900">
                {formatManufactureQty(manufacture.outputQuantity)}
              </td>
              <td className="px-3 py-2 text-gray-700">{manufacture.outputUnit}</td>
              <td className="px-3 py-2 text-right font-mono text-gray-700">
                {manufacture.outputDensity != null
                  ? toFiniteNumber(manufacture.outputDensity).toFixed(4)
                  : "—"}
              </td>
              <td className="px-3 py-2 text-right font-mono text-gray-700">
                {formatCurrency(unitCost)}
              </td>
              <td className="px-3 py-2 text-right font-mono text-gray-900">
                {formatCurrency(totalCost)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CompositionBreakdown({
  manufacture,
}: {
  manufacture: ProductManufacture;
}) {
  const groups = groupCompositionByProduct(manufacture);
  if (groups.length === 0) return null;

  return (
    <div>
      <p className="text-sm font-medium text-gray-900 mb-2 flex items-center gap-2">
        <Layers className="h-4 w-4 text-blue-500" />
        Batch-wise breakdown
      </p>
      <div className="space-y-3">
        {groups.map((group) => (
          <div
            key={group.key}
            className="border border-gray-200 rounded-md overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 bg-gray-50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {group.productName}
                </p>
                <p className="text-[11px] text-gray-500">
                  {group.batches.length} batch
                  {group.batches.length === 1 ? "" : "es"}
                </p>
              </div>
              <p className="shrink-0 text-sm font-mono font-medium text-gray-900">
                {formatManufactureQty(group.quantity)} {group.unit}
              </p>
            </div>
            <table className="w-full text-xs">
              <thead className="text-gray-500">
                <tr>
                  <th className="text-left px-3 py-1.5 font-medium">Batch</th>
                  <th className="text-right px-3 py-1.5 font-medium">Qty</th>
                  <th className="text-right px-3 py-1.5 font-medium">Density</th>
                  <th className="text-right px-3 py-1.5 font-medium">Unit cost</th>
                  <th className="text-right px-3 py-1.5 font-medium">Line cost</th>
                </tr>
              </thead>
              <tbody>
                {group.batches.map((batch) => (
                  <tr key={batch.key} className="border-t border-gray-100">
                    <td className="px-3 py-1.5 font-mono text-gray-700">
                      {batch.batchNo}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-gray-900">
                      {formatManufactureQty(batch.quantity)} {batch.unit}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-gray-700">
                      {batch.density != null ? batch.density.toFixed(4) : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-gray-700">
                      {batch.unitCost != null ? formatCurrency(batch.unitCost) : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-gray-900">
                      {batch.totalCost != null ? formatCurrency(batch.totalCost) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
