import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { RegisterSummary } from "@/app/types/register-summary";

export function RegisterSummaryCards({ kind, summary, loading }: {
  kind: "purchase" | "sale";
  summary: RegisterSummary | null;
  loading: boolean;
}) {
  if (loading) return <div aria-label="Loading register totals" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-24 rounded-lg" />)}
  </div>;
  if (!summary) return null;

  const label = kind === "purchase" ? "Purchases" : "Sales";
  const cards = [
    { title: "Total Invoices", value: summary.totalInvoices.toLocaleString("en-IN"), color: "text-slate-900" },
    { title: `Total ${label} (Without GST)`, value: formatCurrency(summary.subtotalAmount), color: "text-slate-900" },
    { title: `GST on ${label}`, value: formatCurrency(summary.gstAmount), color: "text-blue-700" },
    { title: "Grand Total (Including GST)", value: formatCurrency(summary.grandTotal), color: "text-emerald-700" },
  ];

  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={`${label} register totals`}>
    {cards.map((card) => <Card key={card.title} className="border-gray-200 shadow-sm">
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{card.title}</p>
        <p className={`mt-1 break-all text-xl font-bold ${card.color}`}>{card.value}</p>
       {/* {card.title.startsWith("Grand Total") && summary.adjustmentAmount !== 0 && <p className="mt-1 text-[11px] text-gray-500">Other adjustments: {formatCurrency(summary.adjustmentAmount)}</p>} */}
      </CardContent>
    </Card>)}
  </div>;
}
