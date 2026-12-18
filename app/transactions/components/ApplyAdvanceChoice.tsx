"use client";

import * as React from "react";
import { formatCurrency } from "@/lib/utils";
import type { ApplicableAdvancePreview } from "@/app/types/transaction";

interface ApplyAdvanceChoiceProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  preview: ApplicableAdvancePreview | null;
  loading?: boolean;
  kind: "purchase" | "sale";
}

export function ApplyAdvanceChoice({
  enabled,
  onChange,
  preview,
  loading,
  kind,
}: ApplyAdvanceChoiceProps) {
  const noun = kind === "purchase" ? "advance payment" : "advance receipt";

  return (
    <div className="space-y-3 md:col-span-2">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={enabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>
          <span className="block text-sm font-semibold text-gray-900">
            Apply {noun}
          </span>
          <span className="mt-1 block text-xs text-gray-500">
            {enabled
              ? "Approved advance is adjusted when this invoice is approved. Any balance stays on the payment mode already on this form."
              : kind === "purchase"
                ? "Advance is not adjusted. This invoice is settled with the existing payment modes."
                : "The receipt is not adjusted. Collection uses the payment mode already on this form."}
          </span>
        </span>
      </label>

      {enabled && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
          {loading ? (
            <p className="text-sm text-amber-900">Loading approved advances...</p>
          ) : !preview ? (
            <p className="text-sm text-amber-900">
              Select the agency and branch to look up approved advances.
            </p>
          ) : preview.advances.length === 0 ? (
            <p className="text-sm text-amber-900">
              No approved {noun} is available for this agency.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Amount label="Approved advance" value={preview.availableAmount} />
                <Amount label="Adjusted now" value={preview.adjustedAmount} emphasize />
                <Amount label="Payable by other mode" value={preview.payableByOtherMode} />
              </div>
              <div className="overflow-x-auto rounded-md border border-amber-200 bg-white">
                <table className="w-full text-xs">
                  <thead className="bg-amber-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-amber-900">Reference</th>
                      <th className="px-3 py-2 text-right font-semibold text-amber-900">Unapplied amount</th>
                      <th className="px-3 py-2 text-right font-semibold text-amber-900">Amount adjusted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.advances.map((row) => (
                      <tr key={row.id} className="border-t border-amber-100">
                        <td className="px-3 py-2 font-mono">
                          {row.advanceRefNo || row.transactionNo}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(row.unappliedAmount)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(row.applyAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Amount({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: number;
  emphasize?: boolean;
}) {
  return (
    <div className="rounded-md border border-amber-200 bg-white px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">{label}</p>
      <p className={`mt-1 text-sm font-semibold tabular-nums ${emphasize ? "text-amber-900" : "text-gray-900"}`}>
        {formatCurrency(Number(value || 0))}
      </p>
    </div>
  );
}
