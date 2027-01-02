"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardApi } from "@/app/services/dashboard.service";
import { transactionApi } from "@/app/services/transaction.service";
import type { DashboardKPI, DashboardPeriod } from "@/app/types/dashboard";
import type { RevenueTransactionsResponse } from "@/app/types/revenue";
import { downloadBlob } from "@/lib/download";
import { dateRangeError } from "@/lib/form-validation";
import { dashboardRangeCaption } from "@/lib/dashboard-filters";
import { formatCurrency } from "@/lib/utils";

const PAGE_SIZE = 25;
const PERIODS: DashboardPeriod[] = ["ALL", "LAST_3_MONTHS", "LAST_FINANCIAL_YEAR", "CUSTOM"];
type Applied = { period: DashboardPeriod; branchId: string; fromDate: string; toDate: string; search: string; page: number };

function initialFilters(params: URLSearchParams): Applied {
  const rawPeriod = params.get("period") as DashboardPeriod | null;
  const period = rawPeriod && PERIODS.includes(rawPeriod) ? rawPeriod : (params.has("fromDate") || params.has("toDate") ? "CUSTOM" : "ALL");
  return { period, branchId: params.get("branchId") ?? "", fromDate: params.get("fromDate") ?? "", toDate: params.get("toDate") ?? "", search: params.get("search") ?? "", page: Math.max(1, Number(params.get("page")) || 1) };
}

function RevenuePageContent() {
  const params = useSearchParams();
  const router = useRouter();
  const [filters, setFilters] = React.useState<Applied>(() => initialFilters(new URLSearchParams(params.toString())));
  const [searchText, setSearchText] = React.useState(filters.search);
  const [draftPeriod, setDraftPeriod] = React.useState(filters.period);
  const [draftBranch, setDraftBranch] = React.useState(filters.branchId);
  const [draftFrom, setDraftFrom] = React.useState(filters.fromDate);
  const [draftTo, setDraftTo] = React.useState(filters.toDate);
  const [dateError, setDateError] = React.useState("");
  const [kpi, setKpi] = React.useState<DashboardKPI | null>(null);
  const [metaError, setMetaError] = React.useState("");
  const [result, setResult] = React.useState<RevenueTransactionsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [retry, setRetry] = React.useState(0);
  const [exporting, setExporting] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [metaRetry, setMetaRetry] = React.useState(0);
  const requestId = React.useRef(0);
  const initialized = React.useRef(false);
  const initialQuery = React.useRef(params.toString());

  React.useEffect(() => {
    let active = true;
    dashboardApi.getKPI({ period: "ALL" }).then((response) => {
      if (!active || !response.data) return;
      setKpi(response.data);
      setMetaError("");
      if (!initialized.current) {
        const current = initialFilters(new URLSearchParams(initialQuery.current));
        const branch = response.data.filterOptions.allowAllBranches
          ? (response.data.filterOptions.branches.some((item) => item.id === current.branchId) ? current.branchId : "")
          : (response.data.filters.branchId ?? "");
        setDraftBranch(branch);
        if (current.period !== "CUSTOM") {
          dashboardApi.getKPI({ period: current.period, branchId: branch || undefined }).then((resolved) => {
            if (!active) return;
            initialized.current = true;
            setFilters((value) => ({ ...value, ...current, branchId: branch,
              fromDate: resolved.data?.filters.startDate ?? current.fromDate,
              toDate: resolved.data?.filters.endDate ?? current.toDate }));
          }).catch((reason: unknown) => {
            if (active) setMetaError(reason instanceof Error ? reason.message : "Could not resolve the selected date period.");
          });
        } else {
          initialized.current = true;
          setFilters((value) => ({ ...value, ...current, branchId: branch }));
        }
      }
    }).catch((reason: unknown) => { if (active) setMetaError(reason instanceof Error ? reason.message : "Could not load dashboard filters."); });
    return () => { active = false; };
  }, [metaRetry]);

  React.useEffect(() => {
    const id = setTimeout(() => setFilters((value) => value.search === searchText.trim() ? value : { ...value, search: searchText.trim(), page: 1 }), 300);
    return () => clearTimeout(id);
  }, [searchText]);

  React.useEffect(() => {
    if (!kpi || !initialized.current) return;
    const query = new URLSearchParams({ period: filters.period });
    if (filters.branchId) query.set("branchId", filters.branchId);
    if (filters.fromDate) query.set("fromDate", filters.fromDate);
    if (filters.toDate) query.set("toDate", filters.toDate);
    if (filters.search) query.set("search", filters.search);
    if (filters.page > 1) query.set("page", String(filters.page));
    router.replace(`/dashboard/revenue?${query.toString()}`, { scroll: false });
  }, [filters, kpi, router]);

  React.useEffect(() => {
    if (!kpi || !initialized.current) return;
    const current = ++requestId.current;
    const controller = new AbortController();
    setLoading(true); setError(""); setResult(null);
    transactionApi.getRevenue({ page: filters.page, limit: PAGE_SIZE, branchId: filters.branchId || undefined,
      fromDate: filters.fromDate || undefined,
      toDate: filters.toDate || undefined, search: filters.search || undefined }, controller.signal)
      .then((response) => { if (current === requestId.current) { setResult(response.data ?? null); setError(response.data ? "" : response.message || "Could not load revenue transactions."); } })
      .catch((reason: unknown) => { if (current === requestId.current && !(reason instanceof DOMException && reason.name === "AbortError")) setError(reason instanceof Error ? reason.message : "Could not load revenue transactions."); })
      .finally(() => { if (current === requestId.current) setLoading(false); });
    return () => controller.abort();
  }, [filters, kpi, retry]);

  const selectedBranch = kpi?.filterOptions.branches.find((branch) => branch.id === filters.branchId);
  const selectedRange = filters.period === "ALL" ? kpi?.filters : { period: filters.period, branchId: filters.branchId || null, startDate: filters.fromDate || null, endDate: filters.toDate || null, timeZone: "Asia/Kolkata" as const };
  const apply = async () => {
    const nextPeriod = draftPeriod;
    if (nextPeriod === "CUSTOM") {
      const issue = !draftFrom || !draftTo ? "Select both dates and apply the range." : dateRangeError(draftFrom, draftTo);
      if (issue) { setDateError(issue); return; }
    }
    setDateError("");
    setApplying(true);
    try {
      const resolved = nextPeriod === "CUSTOM" ? null : await dashboardApi.getKPI({ period: nextPeriod, branchId: draftBranch || undefined });
      const startDate = nextPeriod === "CUSTOM" ? draftFrom : (resolved?.data?.filters.startDate ?? "");
      const endDate = nextPeriod === "CUSTOM" ? draftTo : (resolved?.data?.filters.endDate ?? "");
      setFilters((value) => ({ ...value, period: nextPeriod, branchId: draftBranch, fromDate: startDate, toDate: endDate, page: 1 }));
    } catch (reason) {
      setDateError(reason instanceof Error ? reason.message : "Could not resolve this date period.");
    } finally { setApplying(false); }
  };

  const exportRows = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const file = await transactionApi.exportRevenue({ branchId: filters.branchId || undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined, search: filters.search || undefined });
      downloadBlob(file.blob, file.filename);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Export failed. Please retry."); }
    finally { setExporting(false); }
  };

  return <main className="space-y-5 p-3 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><PageHeader title="Revenue Details" description="Approved inward transactions matching the dashboard filters." /><p className="mt-1 text-xs text-gray-500">{selectedRange ? dashboardRangeCaption(selectedRange) : "Loading date range…"}{selectedBranch ? ` · ${selectedBranch.name}` : kpi?.filterOptions.allowAllBranches ? " · All branches" : ""}</p></div><Link href="/dashboard" className="inline-flex h-9 items-center justify-center border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50">Back to Dashboard</Link></div>
    {metaError ? <Card className="border-red-200 bg-red-50"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p role="alert" className="text-sm text-red-700">{metaError}</p><Button variant="outline" onClick={() => { setMetaError(""); initialized.current = false; setMetaRetry((v) => v + 1); }}>Retry</Button></CardContent></Card> : null}
    <Card><CardContent className="grid gap-3 p-4 md:grid-cols-[repeat(3,minmax(130px,1fr))_minmax(200px,1.4fr)_auto] md:items-end">
      <label className="space-y-1 text-xs font-medium text-gray-600">Period<select className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm" value={draftPeriod} onChange={(event) => setDraftPeriod(event.target.value as DashboardPeriod)}>{(kpi?.filterOptions.periods ?? []).filter((item) => PERIODS.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label className="space-y-1 text-xs font-medium text-gray-600">Branch<select className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm" value={draftBranch} disabled={!kpi?.filterOptions.allowAllBranches} onChange={(event) => setDraftBranch(event.target.value)}>{kpi?.filterOptions.allowAllBranches && <option value="">All branches</option>}{kpi?.filterOptions.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-xs font-medium text-gray-600">From<Input type="date" value={draftFrom} disabled={draftPeriod !== "CUSTOM"} onChange={(event) => setDraftFrom(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-gray-600">To<Input type="date" value={draftTo} disabled={draftPeriod !== "CUSTOM"} onChange={(event) => setDraftTo(event.target.value)} /></label></div>
      <Input aria-label="Search revenue transactions" placeholder="Search transactions…" icon={<Search className="h-4 w-4" />} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
      <Button onClick={apply} disabled={applying}>{applying ? "Applying…" : "Apply filters"}</Button>
      {dateError && <p role="alert" className="text-xs text-red-600 md:col-span-5">{dateError}</p>}
    </CardContent></Card>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Card><CardContent className="p-4"><p className="text-xs text-gray-500">Revenue total</p><p className="mt-1 text-xl font-semibold text-emerald-700">{result ? formatCurrency(result.summary.totalAmount) : "—"}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-gray-500">Transactions</p><p className="mt-1 text-xl font-semibold">{result?.summary.totalTransactions ?? "—"}</p></CardContent></Card>{result?.summary.paymentBreakdown.filter((item) => item.paymentThrough !== "UNSPECIFIED").map((item) => <Card key={item.paymentThrough}><CardContent className="p-4"><p className="truncate text-xs text-gray-500">{item.paymentThrough}</p><p className="mt-1 text-lg font-semibold">{formatCurrency(item.amount)}</p><p className="text-xs text-gray-500">{item.transactionCount} transactions</p></CardContent></Card>)}</div>
    <Card><CardContent className="space-y-3 p-3 sm:p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">Revenue transactions</h2><Button variant="outline" disabled={exporting || !result} onClick={exportRows}><Download className="mr-2 h-4 w-4" />{exporting ? "Exporting…" : "Export Excel"}</Button></div>
      {loading ? <div className="space-y-2" role="status" aria-label="Loading revenue transactions">{[0,1,2,3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div> : error ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-4"><p role="alert" className="text-sm text-red-700">{error}</p><Button variant="outline" onClick={() => setRetry((v) => v + 1)}><RefreshCw className="mr-2 h-4 w-4" />Retry</Button></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1300px] table-fixed text-left text-sm"><colgroup><col style={{ width: "8%" }} /><col style={{ width: "10%" }} /><col style={{ width: "12%" }} /><col style={{ width: "9%" }} /><col style={{ width: "11%" }} /><col style={{ width: "10%" }} /><col style={{ width: "12%" }} /><col style={{ width: "10%" }} /><col style={{ width: "8%" }} /><col style={{ width: "10%" }} /></colgroup><thead className="border-b bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Date", "Transaction", "Agency", "Branch", "Amount", "Payment through", "Reference", "Settlement", "Linked invoices", "Remarks / allocations"].map((heading) => <th key={heading} className="px-3 py-2.5 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{result?.data.map((row) => <tr key={row.id} className="align-top"><td className="whitespace-nowrap px-3 py-3">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(new Date(row.transactionDate))}</td><td className="px-3 py-3 font-medium">{row.transactionNo}</td><td className="px-3 py-3">{row.agency?.name || row.thirdPartyAgency?.name || "—"}</td><td className="px-3 py-3">{row.branch?.name || "—"}</td><td className="whitespace-nowrap px-3 py-3 font-semibold">{formatCurrency(Number(row.amount))}</td><td className="px-3 py-3">{row.paymentThrough || "Unspecified"}</td><td className="px-3 py-3">{row.transactionRefNo || row.referenceNo || row.advanceRefNo || "—"}</td><td className="px-3 py-3">{row.settlementType?.replaceAll("_", " ") || "—"}</td><td className="px-3 py-3">{[row.sale?.invoiceNo, row.purchase?.invoiceNo].filter(Boolean).join(", ") || "—"}</td><td className="max-w-64 px-3 py-3">{row.remarks || "—"}{Boolean(row.allocations?.length) && <details className="mt-1"><summary className="cursor-pointer text-xs text-blue-700">{row.allocations!.length} allocation(s)</summary><ul className="mt-1 space-y-1 text-xs">{row.allocations!.map((allocation) => <li key={allocation.id}>{allocation.sale?.invoiceNo || allocation.purchase?.invoiceNo || allocation.id}</li>)}</ul></details>}</td></tr>)}</tbody></table>{result?.data.length === 0 && <p className="py-10 text-center text-sm text-gray-500">No revenue transactions match these filters.</p>}</div>}
      {result && !loading && !error && <><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm"><span className="text-gray-500">{result.meta.total} matching transactions</span><div className="flex items-center gap-3"><Button variant="outline" size="sm" disabled={!result.meta.hasPreviousPage} onClick={() => setFilters((value) => ({ ...value, page: Math.max(1, value.page - 1) }))}>Previous</Button><span>Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</span><Button variant="outline" size="sm" disabled={!result.meta.hasNextPage} onClick={() => setFilters((value) => ({ ...value, page: value.page + 1 }))}>Next</Button></div></div><div data-revenue-grand-total className="overflow-x-auto rounded-lg border border-emerald-200 bg-emerald-50/80"><table className="w-full min-w-[1300px] table-fixed"><colgroup><col style={{ width: "8%" }} /><col style={{ width: "10%" }} /><col style={{ width: "12%" }} /><col style={{ width: "9%" }} /><col style={{ width: "11%" }} /><col style={{ width: "10%" }} /><col style={{ width: "12%" }} /><col style={{ width: "10%" }} /><col style={{ width: "8%" }} /><col style={{ width: "10%" }} /></colgroup><tbody><tr><td colSpan={4} className="px-3 py-3"><span className="text-sm font-bold text-gray-800">Grand Total</span><span className="ml-2 text-xs text-gray-500">All filtered transactions: {result.summary.totalTransactions}</span></td><td className="px-3 py-3 text-right text-lg font-bold text-gray-900">{formatCurrency(result.summary.totalAmount)}</td><td colSpan={5} /></tr></tbody></table></div></>}
    </CardContent></Card>
  </main>;
}

export default function RevenuePage() {
  return <React.Suspense fallback={<main className="space-y-4 p-6"><Skeleton className="h-12 w-72" /><Skeleton className="h-20 w-full" /><Skeleton className="h-80 w-full" /></main>}><RevenuePageContent /></React.Suspense>;
}
