"use client";

import { CalendarDays, CheckCircle2, Clock, Percent, Receipt, XCircle } from "lucide-react";
import { KpiCards, compactCurrency, countLabel, useKpis, type KpiTotal } from "@/components/kpi-cards";

interface NoteKpis {
  approved: KpiTotal;
  pending: KpiTotal;
  rejected: KpiTotal;
  thisMonth: KpiTotal;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export function NoteKpiCards({
  noteType,
  filters,
  enabled,
  canApprove,
}: {
  noteType: "DEBIT_NOTE" | "CREDIT_NOTE";
  filters: Record<string, string | undefined>;
  enabled: boolean;
  canApprove: boolean;
}) {
  const { data, failed, retry } = useKpis<NoteKpis>(
    "api/debit-credit-notes/kpis",
    { ...filters, type: noteType },
    { enabled }
  );
  if (!enabled) return null;

  const kind = noteType === "CREDIT_NOTE" ? "Credit" : "Debit";
  const notes = (total?: KpiTotal) => ({
    amount: total?.amount ?? 0,
    hint: countLabel(total?.count ?? 0, "note"),
  });
  const state = { loading: !data, failed, onRetry: retry };
  const gst = data ? data.cgst + data.sgst + data.igst : 0;
  // Imported notes can carry only a total, without taxable value and GST.
  const withoutSplit = data ? data.approved.amount - data.taxable - gst : 0;

  return (
    <KpiCards
      className="mb-6"
      items={[
        { title: `Approved ${kind} Notes`, icon: CheckCircle2, tone: "green", ...notes(data?.approved), ...state },
        {
          title: "Pending Approval",
          icon: Clock,
          tone: "amber",
          href: canApprove ? `/debit-credit-notes/pending?tab=${kind.toLowerCase()}` : undefined,
          ...notes(data?.pending),
          ...state,
        },
        {
          title: "Taxable Value",
          icon: Receipt,
          tone: "blue",
          amount: data?.taxable ?? 0,
          hint: withoutSplit > 1 ? `${compactCurrency(withoutSplit)} has no tax split` : "Approved notes",
          ...state,
        },
        {
          title: "GST Adjusted",
          icon: Percent,
          tone: "violet",
          amount: gst,
          hint: data
            ? `CGST + SGST ${compactCurrency(data.cgst + data.sgst)}, IGST ${compactCurrency(data.igst)}`
            : undefined,
          ...state,
        },
        { title: "This Month", icon: CalendarDays, tone: "gray", ...notes(data?.thisMonth), ...state },
        { title: "Rejected", icon: XCircle, tone: "red", ...notes(data?.rejected), ...state },
      ]}
    />
  );
}
