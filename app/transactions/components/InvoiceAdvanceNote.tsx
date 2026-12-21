"use client";

import { formatCurrency } from "@/lib/utils";
import type { ApplicableAdvancePreview } from "@/app/types/transaction";

/**
 * Shows the balance left after an approved advance.
 * invoiceTotal stays the full bill. payableByOtherMode is displayed as returned.
 * A zero adjustment does not draw a deduction line.
 */
export function InvoiceAdvanceNote({
  adjustment,
  kind,
  tdsAmount = 0,
  tcsAmount = 0,
}: {
  adjustment?: ApplicableAdvancePreview | null;
  kind: "purchase" | "sale";
  tdsAmount?: number;
  tcsAmount?: number;
}) {
  if (!adjustment?.applyAdvance) return null;

  const invoiceTotal = Number(adjustment.invoiceTotal) || 0;
  const adjustedAmount = Number(adjustment.adjustedAmount) || 0;
  const tds = Number(tdsAmount) || 0;
  const tcs = Number(tcsAmount) || 0;
  const afterAdvance =
    adjustedAmount > 0 ? Number(adjustment.payableByOtherMode) || 0 : invoiceTotal;
  // TDS is withheld from the payment. TCS is collected on top of it.
  const payable = afterAdvance - tds + tcs;
  const balanceLabel = kind === "purchase" ? "Amount payable" : "Amount receivable";

  return (
    <div className="mt-3 space-y-2 border-t border-gray-200 pt-3 text-sm">
      <div className="flex items-center justify-between gap-4">
        <span className="text-gray-600">Invoice total</span>
        <span className="font-semibold tabular-nums text-gray-900">
          {formatCurrency(invoiceTotal)}
        </span>
      </div>
      {adjustedAmount > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-gray-600">Less: advance adjusted</span>
          <span className="font-semibold tabular-nums text-amber-800">
            − {formatCurrency(adjustedAmount)}
          </span>
        </div>
      )}
      {tds > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-gray-600">TDS</span>
          <span className="font-semibold tabular-nums text-rose-700">
            − {formatCurrency(tds)}
          </span>
        </div>
      )}
      {tcs > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-gray-600">TCS</span>
          <span className="font-semibold tabular-nums text-emerald-700">
            + {formatCurrency(tcs)}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="font-medium text-gray-900">{balanceLabel}</span>
        <span className="text-lg font-semibold tabular-nums text-indigo-700">
          {formatCurrency(payable)}
        </span>
      </div>
    </div>
  );
}
