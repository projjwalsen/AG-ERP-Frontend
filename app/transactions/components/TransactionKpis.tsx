"use client";

import { AlertCircle, ArrowDownToLine, ArrowUpFromLine, BadgeIndianRupee, CalendarDays, Clock, Landmark } from "lucide-react";
import { KpiCards, compactCurrency, countLabel, useKpis, type KpiTotal } from "@/components/kpi-cards";

interface TransactionKpis {
  approved: KpiTotal;
  thisMonth: KpiTotal;
  pending: KpiTotal;
  cash: number;
  bank: number;
  suspense: KpiTotal;
  advance: KpiTotal;
  advanceUnadjusted: number;
}

export function TransactionKpiCards({
  direction,
  filters,
  refreshKey,
  enabled,
  canApprove,
}: {
  direction: "INWARD" | "OUTWARD";
  filters: Record<string, string | undefined>;
  refreshKey: unknown;
  enabled: boolean;
  canApprove: boolean;
}) {
  const { data, failed, retry } = useKpis<TransactionKpis>(
    "api/transactions/kpis",
    { ...filters, direction },
    { enabled, refreshKey }
  );
  if (!enabled) return null;

  const inward = direction === "INWARD";
  const entries = (total?: KpiTotal) => ({
    amount: total?.amount ?? 0,
    hint: countLabel(total?.count ?? 0, "entry", "entries"),
  });
  const state = { loading: !data, failed, onRetry: retry };

  return (
    <KpiCards
      items={[
        {
          title: inward ? "Total Received" : "Total Paid",
          icon: inward ? ArrowDownToLine : ArrowUpFromLine,
          tone: "green",
          ...entries(data?.approved),
          ...state,
        },
        {
          title: inward ? "Received This Month" : "Paid This Month",
          icon: CalendarDays,
          tone: "blue",
          ...entries(data?.thisMonth),
          ...state,
        },
        {
          title: "Pending Approval",
          icon: Clock,
          tone: "amber",
          href: canApprove ? "/transactions/pending" : undefined,
          ...entries(data?.pending),
          ...state,
        },
        {
          title: inward ? "Received in Bank" : "Paid from Bank",
          icon: Landmark,
          tone: "violet",
          amount: data?.bank ?? 0,
          hint: `Cash ${compactCurrency(data?.cash ?? 0)}`,
          ...state,
        },
        {
          title: inward ? "Advance Received" : "Advance Paid",
          icon: BadgeIndianRupee,
          tone: "gray",
          amount: data?.advance.amount ?? 0,
          hint: `Not yet adjusted ${compactCurrency(data?.advanceUnadjusted ?? 0)}`,
          ...state,
        },
        { title: "Suspense", icon: AlertCircle, tone: "red", ...entries(data?.suspense), ...state },
      ]}
    />
  );
}
