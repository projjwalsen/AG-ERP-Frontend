"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { OrderAdvanceSummary } from "@/app/types/transaction";
import { settlementTypeLabel } from "@/app/types/transaction";

interface AdvanceSummaryCardProps {
  summary: OrderAdvanceSummary;
  /** Purchase vs Sale wording */
  kind: "purchase" | "sale";
  helperText?: string;
}

export function AdvanceSummaryCard({
  summary,
  kind,
  helperText,
}: AdvanceSummaryCardProps) {
  const advancesLabel =
    kind === "purchase" ? "Advances paid" : "Advances received";
  const defaultHelper =
    kind === "purchase"
      ? "Advance payments already made against this PO will reduce remaining outstanding when this purchase is approved."
      : "Advance receipts already made against this SO will reduce remaining outstanding when this sale is approved.";

  return (
    <Card className="border-amber-200 bg-amber-50/60 shadow-sm">
      <CardContent className="space-y-3 p-4">
        <div>
          <p className="text-sm font-semibold text-amber-900">Advance Summary</p>
          <p className="text-xs text-amber-800 mt-0.5">
            {helperText || defaultHelper}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Order total" value={summary.orderTotal} />
          <Metric label={advancesLabel} value={summary.advancesTotal} />
          <Metric label="Applied to invoices" value={summary.appliedTotal} />
          <Metric
            label="Remaining after advance"
            value={summary.remainingAfterAdvance}
            emphasize
          />
        </div>
        {summary.advances?.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-amber-200 bg-white">
            <table className="w-full text-xs">
              <thead className="bg-amber-50/80">
                <tr className="border-b border-amber-100">
                  <th className="px-3 py-2 text-left font-semibold text-amber-900">
                    Txn No
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-amber-900">
                    Settlement
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-amber-900">
                    Amount
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-amber-900">
                    Applied
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-50">
                {summary.advances.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-mono">{row.transactionNo}</td>
                    <td className="px-3 py-2">
                      {settlementTypeLabel(row.settlementType)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(Number(row.amount || 0))}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(Number(row.appliedAmount || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(!summary.advances || summary.advances.length === 0) && (
          <p className="text-xs text-amber-800 italic">
            No advances recorded against this order yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({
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
      <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-semibold tabular-nums ${
          emphasize ? "text-amber-900" : "text-gray-900"
        }`}
      >
        {formatCurrency(Number(value || 0))}
      </p>
    </div>
  );
}
