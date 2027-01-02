"use client";

import { BadgeIndianRupee, CheckCircle2, ClipboardList, Clock, FileClock, FileText } from "lucide-react";
import { KpiCards, countLabel, useKpis, type KpiTotal } from "@/components/kpi-cards";

interface OrderKpis {
  total: KpiTotal;
  pending: KpiTotal;
  approved: KpiTotal;
  toBill: KpiTotal;
  billed: KpiTotal;
  advance: KpiTotal;
}

/** Totals above the purchase order and sales order lists. */
export function OrderKpiCards({
  kind,
  filters,
  enabled,
  canApprove,
}: {
  kind: "purchase" | "sales";
  filters: { search?: string; fromDate?: string; toDate?: string };
  enabled: boolean;
  canApprove: boolean;
}) {
  const purchase = kind === "purchase";
  const { data, failed, retry } = useKpis<OrderKpis>(
    purchase ? "api/purchase-orders/kpis" : "api/sales-orders/kpis",
    filters,
    { enabled }
  );
  if (!enabled) return null;

  const orders = (total?: KpiTotal) => ({
    amount: total?.amount ?? 0,
    hint: countLabel(total?.count ?? 0, "order"),
  });
  const state = { loading: !data, failed, onRetry: retry };

  return (
    <KpiCards
      className="mb-6"
      items={[
        { title: "Total Order Value", icon: ClipboardList, tone: "blue", ...orders(data?.total), ...state },
        {
          title: "Pending Approval",
          icon: Clock,
          tone: "amber",
          href: canApprove ? (purchase ? "/purchase-order/pending" : "/sales-order/pending") : undefined,
          ...orders(data?.pending),
          ...state,
        },
        { title: "Approved Orders", icon: CheckCircle2, tone: "green", ...orders(data?.approved), ...state },
        {
          title: purchase ? "Purchase Invoiced" : "Sales Invoiced",
          icon: FileText,
          tone: "violet",
          amount: data?.billed.amount ?? 0,
          hint: countLabel(data?.billed.count ?? 0, "invoice"),
          ...state,
        },
        { title: "Yet to Invoice", icon: FileClock, tone: "red", ...orders(data?.toBill), ...state },
        {
          title: purchase ? "Advance Paid" : "Advance Received",
          icon: BadgeIndianRupee,
          tone: "gray",
          amount: data?.advance.amount ?? 0,
          hint: countLabel(data?.advance.count ?? 0, "entry", "entries"),
          ...state,
        },
      ]}
    />
  );
}
