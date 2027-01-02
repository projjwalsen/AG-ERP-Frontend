"use client";

import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, BadgeAlert, Boxes, IndianRupee, Package, PackageX, ShoppingCart, Truck, Users } from "lucide-react";
import { KpiCards, countLabel, useKpis, type KpiTotal } from "@/components/kpi-cards";

interface ProductKpis {
  total: number;
  active: number;
  stockKG: number;
  stockValue: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  missingTax: number;
  missingHsn: number;
  missingGst: number;
}

const number = (value = 0, digits = 0) => value.toLocaleString("en-IN", { maximumFractionDigits: digits });

export function ProductKpiCards({
  filters,
  refreshKey,
}: {
  filters: { search?: string; category?: string; branchId?: string };
  refreshKey: unknown;
}) {
  const { data, failed, retry } = useKpis<ProductKpis>("api/products/kpis", filters, { refreshKey });
  const state = { loading: !data, failed, onRetry: retry };
  return (
    <KpiCards
      items={[
        { title: "Total Products", icon: Package, tone: "blue", value: number(data?.total), hint: `${number(data?.active)} active`, ...state },
        { title: "Stock Value", icon: IndianRupee, tone: "green", amount: data?.stockValue ?? 0, hint: "At purchase price", ...state },
        { title: "Stock in Hand", icon: Boxes, tone: "violet", value: `${number(data?.stockKG)} KG`, hint: countLabel(data?.inStock ?? 0, "product"), ...state },
        { title: "Low Stock", icon: AlertTriangle, tone: "amber", value: number(data?.lowStock), hint: "Below minimum stock", ...state },
        { title: "Out of Stock", icon: PackageX, tone: "red", value: number(data?.outOfStock), hint: "Active products", ...state },
        {
          title: "HSN / GST Missing",
          icon: BadgeAlert,
          tone: "gray",
          value: number(data?.missingTax),
          hint: `HSN ${number(data?.missingHsn)}, GST ${number(data?.missingGst)}`,
          ...state,
        },
      ]}
    />
  );
}

interface AgencyKpis {
  total: number;
  vendors: number;
  clients: number;
  both: number;
  missingGstin: number;
}

interface OutstandingKpis {
  asOn: string;
  debtors: KpiTotal;
  creditors: KpiTotal;
}

export function AgencyKpiCards({
  filters,
  refreshKey,
  canViewOutstanding,
}: {
  filters: { search?: string; type?: string; branchId?: string };
  refreshKey: unknown;
  canViewOutstanding: boolean;
}) {
  const { data, failed, retry } = useKpis<AgencyKpis>("api/agencies/kpis", filters, { refreshKey });
  // The Outstanding report has no search or type filter, so only the branch applies.
  const outstanding = useKpis<OutstandingKpis>(
    "api/agencies/outstanding-kpis",
    { branchId: filters.branchId },
    { enabled: canViewOutstanding }
  );
  const state = { loading: !data, failed, onRetry: retry };
  const outstandingState = { loading: !outstanding.data, failed: outstanding.failed, onRetry: outstanding.retry };
  const asOn = outstanding.data
    ? new Date(`${outstanding.data.asOn}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "";
  const both = `${number(data?.both)} are both`;

  return (
    <KpiCards
      className={canViewOutstanding ? undefined : "xl:grid-cols-4"}
      items={[
        { title: "Total Agencies", icon: Users, tone: "blue", value: number(data?.total), hint: "Active", ...state },
        { title: "Customers", icon: ShoppingCart, tone: "green", value: number(data?.clients), hint: both, ...state },
        { title: "Vendors", icon: Truck, tone: "violet", value: number(data?.vendors), hint: both, ...state },
        ...(canViewOutstanding
          ? [
              {
                title: "Receivable",
                icon: ArrowDownToLine,
                tone: "green" as const,
                amount: outstanding.data?.debtors.amount ?? 0,
                hint: `Sundry Debtors, ${asOn}`,
                href: "/reports/outstanding",
                ...outstandingState,
              },
              {
                title: "Payable",
                icon: ArrowUpFromLine,
                tone: "red" as const,
                amount: outstanding.data?.creditors.amount ?? 0,
                hint: `Sundry Creditors, ${asOn}`,
                href: "/reports/outstanding",
                ...outstandingState,
              },
            ]
          : []),
        { title: "GSTIN Missing", icon: BadgeAlert, tone: "amber", value: number(data?.missingGstin), hint: "Needed for GST returns", ...state },
      ]}
    />
  );
}
