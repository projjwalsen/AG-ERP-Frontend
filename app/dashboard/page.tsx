"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";


import {
  CreditCard, Package, Users, AlertCircle,
  ArrowDownLeft, ArrowUpRight as ArrowUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PageHeader } from "@/components/layout";
import { formatCurrency, cn } from "@/lib/utils";
import { Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { DashboardFilters, type DashboardFilterValue } from "@/components/dashboard/DashboardFilters";
import { DashboardTrendCard } from "@/components/dashboard/DashboardTrendCard";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardMatches, dashboardRangeCaption, dashboardRegisterHref, dashboardRevenueHref, dashboardTransactionDate } from "@/lib/dashboard-filters";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { fetchDashboardKPI } from "@/app/store/dashboardSlice";
import {
  RecentKpiTransaction,
} from "@/app/types/dashboard";

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

function isReadyNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function StatsCard({ title, value, icon: Icon, color, scope, href, caption }: {
  title: string; value: React.ReactNode; icon: React.ElementType; color: string; scope?: "PERIOD" | "CURRENT"; href?: string; caption?: string;
}) {
  const content = (
    <motion.div variants={itemVariants} className="min-w-0">
      <Card className="min-h-[112px] hover:shadow-md transition-shadow">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
                {scope === "CURRENT" && <Badge variant="outline" className="text-[10px]">Current</Badge>}
              </div>
              <p className="mt-1 break-all text-xl font-bold text-gray-900">{value}</p>
              {caption && <p className="mt-1 text-xs text-gray-500">{caption}</p>}
            </div>
            <div className={cn("ml-2 shrink-0 p-2.5 rounded-xl", color === "green" && "bg-emerald-50 text-emerald-600", color === "blue" && "bg-blue-50 text-blue-600", color === "purple" && "bg-purple-50 text-purple-600", color === "amber" && "bg-amber-50 text-amber-600", color === "red" && "bg-red-50 text-red-600")}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
  return href ? <Link href={href} prefetch={false} aria-label={`View ${title.toLowerCase()} register`} className="block min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">{content}</Link> : content;
}

function TransactionRow({ transaction }: { transaction: RecentKpiTransaction }) {
  const isInward = transaction.direction === "INWARD";
  const icon = isInward ? ArrowDownLeft : ArrowUp;
  const color = isInward ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600";

  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn("p-2 rounded-lg shrink-0", color)}>
          {React.createElement(icon, { className: "h-4 w-4" })}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{transaction.agency || "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"}</p>
          <p className="text-xs text-gray-500 truncate">
            {transaction.branch} Ãƒâ€šÃ‚Â· {transaction.transactionNo}
          </p>
          <time dateTime={transaction.transactionDate} title="Financial transaction date (IST)" className="text-[11px] text-gray-500">
            {dashboardTransactionDate(transaction.transactionDate)}
          </time>
        </div>
      </div>
      <div className="text-right shrink-0 ml-3">
        <p className="text-sm font-semibold text-gray-900">{formatCurrency(transaction.amount)}</p>
        <div className="flex items-center justify-end gap-1.5 mt-0.5">
          <Badge variant={isInward ? "success" : "info"} className="text-[10px]">
            {transaction.direction}
          </Badge>
          {transaction.paymentMode && (
            <span className="text-[10px] text-gray-500">{transaction.paymentMode}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  return <DashboardContent key={userId || "session"} />;
}

function DashboardContent() {
  const dispatch = useAppDispatch();
  const { kpi: loadedKpi, filterOptions, isLoading, error } = useAppSelector((state) => state.dashboard);
  const userName = useAppSelector((state) => state.auth.user?.name?.trim());
  const [filters, setFilters] = React.useState<DashboardFilterValue>({ period: "ALL" });
  const [retry, setRetry] = React.useState(0);
  const kpi = loadedKpi && !isLoading && !error && dashboardMatches(loadedKpi.filters, filters) ? loadedKpi : null;

  React.useEffect(() => {
    const request = dispatch(fetchDashboardKPI(filters));
    request.unwrap().then((data) => {
      if (!data.filterOptions.allowAllBranches && data.filters.branchId) {
        const assigned = data.filters.branchId;
        setFilters((current) => current.branchId === assigned ? current : { ...current, branchId: assigned });
      }
    }).catch(() => { /* The slice owns the error and retry state. */ });
    return () => { request.abort(); };
  }, [dispatch, filters, retry]);

  // Stock distribution donut data ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â counts from API.
  const stockDistributionData = React.useMemo(() => {
    if (!kpi || !kpi.stockDistribution || ![
      kpi.stockDistribution.healthy,
      kpi.stockDistribution.low,
      kpi.stockDistribution.critical,
    ].every(isReadyNumber)) return [];
    const { healthy, low, critical } = kpi.stockDistribution;
    const total = healthy + low + critical;
    if (total <= 0) {
      return [
        { name: "Healthy Stock", value: 0, color: "#10B981", count: healthy },
        { name: "Low Stock", value: 0, color: "#F59E0B", count: low },
        { name: "Critical", value: 0, color: "#EF4444", count: critical },
      ];
    }
    return [
      { name: "Healthy Stock", value: Math.round((healthy / total) * 100), color: "#10B981", count: healthy },
      { name: "Low Stock", value: Math.round((low / total) * 100), color: "#F59E0B", count: low },
      { name: "Critical", value: Math.round((critical / total) * 100), color: "#EF4444", count: critical },
    ];
  }, [kpi]);

  const summary = kpi?.summary;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="min-w-0 max-w-full space-y-5 p-3 sm:p-6">
      <motion.div variants={itemVariants} className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 shrink-0"><PageHeader
          title="Dashboard"
          description={
            userName ? (
              <>
                Welcome back,{" "}
                <span className="font-semibold text-emerald-700">{userName}</span>
                . Here&apos;s your overview.
              </>
            ) : (
              "Welcome back. Here's your overview."
            )
          }
        /></div>
        <DashboardFilters value={filters} resolvedFilters={loadedKpi?.filters} onChange={setFilters} branches={filterOptions?.branches ?? []}
          allowAllBranches={filterOptions?.allowAllBranches ?? false} periods={filterOptions?.periods}
          optionsReady={Boolean(filterOptions)} loading={isLoading} />
      </motion.div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className="text-xs text-gray-500" data-dashboard-applied-range>
          Applied range: {loadedKpi?.filters ? dashboardRangeCaption(loadedKpi.filters) : "No dashboard range loaded yet"}
        </p>
        <div aria-label="Active users count" className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-sm">
          <Users className="h-4 w-4 text-blue-600" aria-hidden="true" />
          <span className="text-xs font-medium text-gray-600">Users</span>
          {isReadyNumber(summary?.users) ? <span className="text-sm font-bold tabular-nums text-gray-900">{summary.users}</span> : <Skeleton className="h-5 w-8 rounded" />}
        </div>
      </div>

      {error ? <Card className="border-red-200 bg-red-50"><CardContent className="space-y-3 p-4">
        <p role="alert" className="text-sm text-red-700">{error}</p>
        <Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
      </CardContent></Card> : <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {kpi && isReadyNumber(summary?.revenue) && Array.isArray(kpi.monthlyTrends?.revenue) ? <DashboardTrendCard title="Revenue" points={kpi.monthlyTrends.revenue} total={summary.revenue} color="#2563eb" gradient="#3b82f6" href={dashboardRevenueHref(kpi.filters)} /> : <Skeleton role="status" aria-label="Loading revenue card" className="h-[270px] rounded-lg" />}
        {kpi && isReadyNumber(summary?.purchases) && Array.isArray(kpi.monthlyTrends?.purchases) ? <DashboardTrendCard title="Purchases" points={kpi.monthlyTrends.purchases} total={summary.purchases} color="#d97706" gradient="#f59e0b" href={dashboardRegisterHref(kpi.registerFilters, "purchase")} /> : <Skeleton role="status" aria-label="Loading purchases card" className="h-[270px] rounded-lg" />}
        {kpi && isReadyNumber(summary?.sales) && Array.isArray(kpi.monthlyTrends?.sales) ? <DashboardTrendCard title="Sales" points={kpi.monthlyTrends.sales} total={summary.sales} color="#7c3aed" gradient="#8b5cf6" href={dashboardRegisterHref(kpi.registerFilters, "sales")} /> : <Skeleton role="status" aria-label="Loading sales card" className="h-[270px] rounded-lg" />}
      </div>

      {/* Current snapshot cards */}
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpi && isReadyNumber(summary?.inventoryValues) ? <StatsCard
          scope={kpi.metricScopes.inventoryValues}
          title="Inventory Value"
          value={formatCurrency(summary?.inventoryValues ?? 0)}
          icon={Package}
          color="amber"
          href="/inventory-management"
        /> : <Skeleton role="status" aria-label="Loading inventory value card" className="h-28 rounded-lg" />}
        {kpi && isReadyNumber(summary?.outstanding?.receivable) ? <StatsCard
          scope={kpi.metricScopes.outstanding}
          title="Account Receivable"
          value={formatCurrency(summary?.outstanding?.receivable ?? 0)}
          icon={AlertCircle}
          color="red"
          href="/reports/outstanding"
        /> : <Skeleton role="status" aria-label="Loading account receivable card" className="h-28 rounded-lg" />}
        {kpi && isReadyNumber(summary?.outstanding?.payable) ? <StatsCard
          scope={kpi.metricScopes.outstanding}
          title="Account Payable"
          value={formatCurrency(summary?.outstanding?.payable ?? 0)}
          icon={CreditCard}
          color="blue"
          href="/reports/outstanding?type=AP"
        /> : <Skeleton role="status" aria-label="Loading account payable card" className="h-28 rounded-lg" />}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Stock Availability Donut Chart */}
        {kpi && stockDistributionData.length > 0 ? <Link href="/inventory-management" prefetch={false} aria-label="View inventory stock availability" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
        <Card className="h-full border-0 shadow-sm transition-shadow hover:shadow-md">
          <CardHeader className="border-b border-gray-100 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-purple-50 rounded-lg">
                  <Package className="h-4 w-4 text-purple-600" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><CardTitle className="text-sm font-semibold text-gray-900">Stock Availability</CardTitle>{kpi.metricScopes.stockDistribution === "CURRENT" && <Badge variant="outline" className="text-[10px]">Current</Badge>}</div>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="flex items-center">
              <div className="mx-auto h-36 w-full max-w-[480px]">
                {isLoading && stockDistributionData.every((d) => d.value === 0) ? (
                  <div className="h-full flex items-center justify-center text-sm text-gray-400">
                    LoadingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stockDistributionData}
                        cx="50%"
                        cy="50%"
                        innerRadius={42}
                        outerRadius={62}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {stockDistributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload as { name: string; value: number; count: number };
                            return (
                              <div className="bg-gray-900 border border-gray-700 rounded-lg shadow-xl px-3 py-2">
                                <p className="text-xs text-gray-400">{data.name}</p>
                                <p className="text-sm font-semibold text-white">{data.value}%</p>
                                <p className="text-[11px] text-gray-300">{data.count} item(s)</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            {/* Legend below chart */}
            <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1">
              {stockDistributionData.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-xs text-gray-600">{item.name}</span>
                  <span className="text-xs font-semibold text-gray-900">
                    {item.count} ({item.value}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        </Link> : <Skeleton role="status" aria-label="Loading stock availability card" className="h-[290px] rounded-lg" />}
      </div>

      {/* Recent Transactions */}
      {Array.isArray(kpi?.recentTransactions) ? <motion.div variants={itemVariants}>
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-4 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 rounded-lg">
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                </div>
                <CardTitle className="text-sm font-semibold text-gray-900">Recent Transactions</CardTitle>
              </div>
              <Link href="/transactions" prefetch={false}>
                <Button variant="ghost" size="sm" className="text-emerald-600 text-xs h-7 hover:text-emerald-700 hover:bg-emerald-50">View All</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-72">
              {isLoading && (!kpi || kpi.recentTransactions.length === 0) ? (
                <div className="h-full flex items-center justify-center text-sm text-gray-400 py-8">
                  Loading transactionsÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦
                </div>
              ) : !kpi || kpi.recentTransactions.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-gray-400 py-8">
                  No recent transactions
                </div>
              ) : (
                kpi.recentTransactions.map((t, idx) => (
                  <TransactionRow key={`${t.transactionNo}-${idx}`} transaction={t} />
                ))
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </motion.div> : <Skeleton role="status" aria-label="Loading recent transactions card" className="h-[390px] rounded-lg" />}

      </>}
    </motion.div>
  );
}
