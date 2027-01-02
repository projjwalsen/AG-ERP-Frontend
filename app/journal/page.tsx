"use client";
import { calendarTimestamp } from "@/lib/form-validation";

import * as React from "react";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission } from "@/lib/usePermissions";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { BranchFilter, useBranchFilter } from "@/components/filters/branch-filter";
import { DateRangeError } from "@/components/filters/date-range-error";
import { dateRangeError } from "@/lib/form-validation";
import {
  BookOpen, Plus, Search, Edit, Eye, MoreHorizontal, RefreshCw,
  FileText, Clock, Download,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { JournalImportButton } from "@/app/components/import/JournalImportButton";
import {
  journalApi,
  journalHeadApi,
  journalCategoryApi,
  CreateJournalPayload,
  UpdateJournalPayload,
} from "@/app/services/journal.service";
import { agencyApi } from "@/app/services/agency.service";
import {
  Journal,
  JournalHead,
  JournalStatus,
  JournalSummary,
  JournalCategory,
  PaymentMode,
  PaymentType,
  getJournalHeadPath,
} from "@/app/types/journal";
import { Branch } from "@/app/types/branch";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { downloadFile } from "@/lib/download";
import {
  JournalGstDetails,
  JournalGstFields,
  JournalRcmTags,
  emptyJournalGst,
  journalGstFrom,
  journalGstPayload,
  journalGstTotals,
  type JournalGst,
} from "./components/JournalGstFields";
import { PaymentAccountSelect, paymentAccountKind } from "./components/PaymentAccountSelect";

// ============== CONSTANTS ==============
const statusColors: Record<string, { bg: string; text: string }> = {
  PENDING: { bg: "bg-amber-100", text: "text-amber-700" },
  APPROVED: { bg: "bg-green-100", text: "text-green-700" },
  REJECTED: { bg: "bg-red-100", text: "text-red-700" },
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const paymentModeOptions: PaymentMode[] = ["ONLINE", "OFFLINE"];
const paymentThroughOptions: PaymentType[] = [
  "CASH",
  "NEFT",
  "RTGS",
  "UPI",
  "CHEQUE",
  "DD",
  "BANK_DEPOSIT",
];

const paymentThroughLabels: Record<string, string> = {
  CASH: "Cash",
  NEFT: "NEFT",
  RTGS: "RTGS",
  UPI: "UPI",
  CHEQUE: "Cheque",
  DD: "DD",
  BANK_DEPOSIT: "Bank Deposit",
};

// Convert "YYYY-MM-DD" → ISO timestamp the backend expects.
function dateInputToIso(d: string): string {
  if (!d) return "";
  return calendarTimestamp(d);
}

function isoToDateInput(iso?: string): string {
  if (!iso) return "";
  // Take the YYYY-MM-DD prefix; works for both date and ISO strings.
  return iso.slice(0, 10);
}

function formatJournalRegisterDate(value: string): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) return formatDate(new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])));
  return formatDateTime(value);
}

export default function JournalPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <JournalContent />
    </React.Suspense>
  );
}

function JournalContent() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 rounded-lg">
            <BookOpen className="h-5 w-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Journal Management</h1>
            <p className="text-gray-500 mt-1">
              Post and manage manual journal entries
            </p>
          </div>
        </div>
      </div>

      <JournalsTab />
      <ToastContainer />
    </div>
  );
}


function JournalsTab() {
  const { addToast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [journals, setJournals] = React.useState<Journal[]>([]);
  const canWrite = hasModulePermission(useAppSelector((state) => state.auth.permissions), "JOURNAL", "WRITE");
  const [summary, setSummary] = React.useState<JournalSummary | null>(null);
  const [loadError, setLoadError] = React.useState("");
  const branch = useBranchFilter();
  const { branches, branchFilter, setBranchFilter, branchReady } = branch;
  useDefaultBranch(branches, branchFilter, setBranchFilter);
  const requestId = React.useRef(0);
  const [journalHeads, setJournalHeads] = React.useState<JournalHead[]>([]);
  const [categories, setCategories] = React.useState<JournalCategory[]>([]);
  const [agencies, setAgencies] = React.useState<{ id: string; name: string }[]>([]);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [headFilter, setHeadFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [agencyFilter, setAgencyFilter] = React.useState("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pagination, setPagination] = React.useState<{ total: number; totalPages: number; page: number; limit: number } | null>(null);
  const [exporting, setExporting] = React.useState(false);

  const [editModalOpen, setEditModalOpen] = React.useState(false);
  const [viewModalOpen, setViewModalOpen] = React.useState(false);
  const [selectedJournal, setSelectedJournal] = React.useState<Journal | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    journalHeadApi.list().then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setJournalHeads(res.data.journalHeads || []);
      else addToast(res.message || "Failed to load journal heads", "error");
    }).catch((error: unknown) => {
      if (!cancelled) addToast(error instanceof Error ? error.message : "Failed to load journal heads", "error");
    });
    return () => { cancelled = true; };
  }, [addToast]);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([journalCategoryApi.list({ isActive: true }), agencyApi.getAllPages({ limit: 200 })])
      .then(([categoryResponse, agencyResponse]) => {
        if (cancelled) return;
        if (categoryResponse.success) setCategories(categoryResponse.data?.categories || []);
        if (agencyResponse.success) setAgencies((agencyResponse.data?.agencies || []).map(({ id, name }) => ({ id, name })));
      })
      .catch((error: unknown) => {
        if (!cancelled) addToast(error instanceof Error ? error.message : "Failed to load journal filters", "error");
      });
    return () => { cancelled = true; };
  }, [addToast]);

  const fetchJournals = React.useCallback(async (page: number) => {
    const id = ++requestId.current;
    const rangeError = dateRangeError(fromDate, toDate);
    if (!branchReady || rangeError) {
      setLoading(false);
      setJournals([]);
      setSummary(null);
      setPagination(null);
      if (rangeError) setLoadError(rangeError);
      return;
    }
    setLoading(true);
    setLoadError("");
    setSummary(null);
    try {
      const response = await journalApi.getAll({
        page,
        limit: 10,
        search: searchTerm || undefined,
        status: (statusFilter as JournalStatus) || undefined,
        branchId: branchFilter || undefined,
        journalHeadId: headFilter || undefined,
        agencyId: agencyFilter || undefined,
        categoryId: categoryFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      if (id !== requestId.current) return;
      setJournals(response.data?.journals ?? []);
      setSummary(response.data ? response.data.summary ?? {
        totalJournals: response.data.meta?.total ?? 0, totalAmount: 0, totalDebitAmount: 0,
        totalCreditAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, gstAmount: 0, amountIncludingGST: 0,
      } : null);
      setPagination(response.data?.meta || response.data?.pagination || null);
    } catch (err: unknown) {
      if (id !== requestId.current) return;
      const message = err instanceof Error ? err.message : "Failed to load journals";
      setLoadError(message);
      setJournals([]);
      setSummary(null);
      setPagination(null);
      addToast(message, "error");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [branchReady, fromDate, toDate, searchTerm, statusFilter, branchFilter, headFilter, agencyFilter, categoryFilter, addToast]);

  React.useEffect(() => {
    const request = window.setTimeout(() => { void fetchJournals(currentPage); }, 0);
    return () => window.clearTimeout(request);
  }, [currentPage, fetchJournals]);

  // Create now lives at /journal/new — the form is a dedicated route,
  // not a modal. We only need to keep state for the (rare) edit case
  // and for the view modal.
  const handleCreate = () => {
    // No-op; navigation handled by the "+ New Journal" link below.
  };
  void handleCreate;

  const handleEdit = (journal: Journal) => {
    setSelectedJournal(journal);
    setEditModalOpen(true);
  };

  const handleView = async (journal: Journal) => {
    setViewModalOpen(true);
    try {
      const res = await journalApi.getById(journal.id);
      if (res.success && res.data) {
        setSelectedJournal(res.data.journal);
      } else {
        addToast(res.message || "Failed to load journal", "error");
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to load journal", "error");
    }
  };

  const clearFilters = () => {
    setStatusFilter("");
    setBranchFilter("");
    setHeadFilter("");
    setCategoryFilter("");
    setAgencyFilter("");
    setFromDate("");
    setToDate("");
    setSearchTerm("");
    setCurrentPage(1);
  };

  const hasFilters = statusFilter || branchFilter || headFilter || categoryFilter || agencyFilter || fromDate || toDate || searchTerm;

  const handleExport = async () => {
    if (!branchReady || dateRangeError(fromDate, toDate)) return;
    setExporting(true);
    try {
      await downloadFile(
        `api/journal/all?${new URLSearchParams({
          export: "true",
          ...(searchTerm.trim() ? { search: searchTerm.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(headFilter ? { journalHeadId: headFilter } : {}),
          ...(agencyFilter ? { agencyId: agencyFilter } : {}),
          ...(categoryFilter ? { categoryId: categoryFilter } : {}),
          ...(fromDate ? { fromDate } : {}),
          ...(toDate ? { toDate } : {}),
        }).toString()}`,
        "journals.xlsx"
      );
      addToast("Journals exported successfully", "success");
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to export journals", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Journal Entries</h2>
          <p className="text-sm text-gray-500">Post, view, and approve manual journal entries</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/journal/pending">
            <Button variant="outline" className="gap-2">
              <Clock className="h-4 w-4" />
              Pending Approvals
            </Button>
          </Link>
          {canWrite && (
            <>
          <JournalImportButton
            label="Import Register"
            variant="outline"
            onCompleted={() => fetchJournals(currentPage)}
          />
          <JournalImportButton
            label="Import Opening Balances"
            variant="outline"
            openingBalanceOnly
            branches={branches}
            onCompleted={() => fetchJournals(currentPage)}
          />
          <Link href="/journal/new">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              New Journal
            </Button>
          </Link>
            </>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <div className="grid w-full grid-cols-1 items-center gap-2 sm:grid-cols-2 xl:grid-cols-12">
        <div className="relative min-w-0 xl:col-span-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search remarks, head, branch..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className="h-9 pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 xl:col-span-1"
        >
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <BranchFilter filter={branch} onChange={(id) => { setBranchFilter(id); setCurrentPage(1); }} className="w-full min-w-0 xl:col-span-2" />
        <select
          value={headFilter}
          onChange={(e) => { setHeadFilter(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 xl:col-span-2"
        >
          <option value="">All Groups</option>
          {journalHeads.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}{h.groupType ? ` (${h.groupType})` : ""}
            </option>
          ))}
        </select>
        <select
          value={agencyFilter}
          onChange={(e) => { setAgencyFilter(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 xl:col-span-2"
          aria-label="Filter by agency"
        >
          <option value="">All Agencies</option>
          {agencies.map((agency) => <option key={agency.id} value={agency.id}>{agency.name}</option>)}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 xl:col-span-2"
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <Input
          type="date"
          value={fromDate}
          onChange={(e) => { setFromDate(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 xl:col-span-2"
          title="From date"
          aria-label="Start date"
          data-date-range="start"
        />
        <Input
          type="date"
          value={toDate}
          onChange={(e) => { setToDate(e.target.value); setCurrentPage(1); }}
          className="h-9 w-full min-w-0 xl:col-span-2"
          title="To date"
          aria-label="End date"
          data-date-range="end"
        />
        <div className="flex flex-wrap items-center justify-end gap-2 xl:col-span-8">
          <DateRangeError start={fromDate} end={toDate} />
          {hasFilters && <Button variant="ghost" size="sm" className="h-9 px-3" onClick={clearFilters}>Clear</Button>}
          <Button variant="outline" size="sm" className="h-9 w-9 p-0" aria-label="Refresh journals" onClick={() => fetchJournals(currentPage)}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" className="h-9 gap-1.5 px-3" onClick={handleExport} loading={exporting}>
            <Download className="h-3.5 w-3.5" />Export Excel
          </Button>
        </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Loading journal summary">
          {Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-24 w-full" />)}
        </div>
      ) : loadError ? null : summary ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Card title="Count of all journals matching the active filters">
            <CardContent className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Journals</p><p className="mt-1 text-xl font-bold text-gray-900">{summary.totalJournals}</p></CardContent>
          </Card>
          <Card title={`Sum of journal amount, excluding GST. Amount including GST: ${formatCurrency(Number(summary.amountIncludingGST) || 0)}.`}>
            <CardContent className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Amount</p><p className="mt-1 text-xl font-bold text-gray-900">{formatCurrency(Number(summary.totalAmount) || 0)}</p></CardContent>
          </Card>
          <Card title="Sum of OUTWARD journal amounts across every matching row">
            <CardContent className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Debit Movement</p><p className="mt-1 text-xl font-bold text-gray-900">{formatCurrency(Number(summary.totalDebitAmount) || 0)}</p></CardContent>
          </Card>
          <Card title="Sum of INWARD journal amounts across every matching row">
            <CardContent className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Credit Movement</p><p className="mt-1 text-xl font-bold text-gray-900">{formatCurrency(Number(summary.totalCreditAmount) || 0)}</p></CardContent>
          </Card>
          <Card title={`CGST ${formatCurrency(Number(summary.cgstAmount) || 0)} + SGST ${formatCurrency(Number(summary.sgstAmount) || 0)} + IGST ${formatCurrency(Number(summary.igstAmount) || 0)}. Total including GST: ${formatCurrency(Number(summary.amountIncludingGST) || 0)}`}>
            <CardContent className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">GST</p><p className="mt-1 text-xl font-bold text-gray-900">{formatCurrency(Number(summary.gstAmount) || 0)}</p><p className="mt-1 text-xs text-gray-500">CGST + SGST + IGST</p></CardContent>
          </Card>
        </div>
      ) : null}

      {loadError && <Card className="border-red-200 bg-red-50"><CardContent className="flex items-center justify-between gap-3 p-4"><p role="alert" className="text-sm text-red-700">{loadError}</p><Button variant="outline" onClick={() => fetchJournals(currentPage)}>Retry</Button></CardContent></Card>}

      {loading ? (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-4 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      ) : journals.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Head</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Branch</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Type</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Amount</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Payment</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {journals.map((j) => (
                    <tr key={j.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm">
                        {formatJournalRegisterDate(j.journalDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 bg-indigo-100 rounded-lg">
                            <FileText className="h-3.5 w-3.5 text-indigo-600" />
                          </div>
                          <span className="text-sm font-medium">
                            {j.journalHead?.name || "-"}
                            <JournalRcmTags journal={j} />
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">{j.branch?.name || "-"}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="capitalize">
                          {j.journalHead?.groupType || j.journalHead?.type || "-"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold text-green-600">
                          {formatCurrency(Number(j.amount) || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium">{j.paymentMode}</span>
                          {j.paymentThrough && (
                            <span className="text-xs text-gray-500">
                              via {paymentThroughLabels[j.paymentThrough] || j.paymentThrough}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[j.status]?.bg} ${statusColors[j.status]?.text}`}>
                          {statusLabels[j.status] || j.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => handleView(j)}>
                              <Eye className="mr-2 h-4 w-4" />View
                            </DropdownMenuItem>
                            {canWrite && j.status === "PENDING" && !j.rcmAccount && (
                              <DropdownMenuItem onClick={() => handleEdit(j)}>
                                <Edit className="mr-2 h-4 w-4" />Edit
                              </DropdownMenuItem>
                            )}
                            {/* Approval and rejection live on the dedicated
                                /journal/pending page so they have a
                                confirmation flow that's hard to miss. */}
                            {j.status === "PENDING" && !j.rcmAccount && (
                              <DropdownMenuItem asChild>
                                <Link href="/journal/pending">
                                  <Clock className="mr-2 h-4 w-4" />
                                  Go to Pending Approvals
                                </Link>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                  {pagination.total} entries
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={pagination.page <= 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-gray-600">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={pagination.page >= pagination.totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-12 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No journals found</p>
            <Button variant="outline" className="mt-4 gap-2" onClick={handleCreate}>
              <Plus className="h-4 w-4" />
              Create First Journal
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Edit Journal Modal — create has moved to /journal/new */}
      {editModalOpen && selectedJournal && (
        <JournalFormModal
          open={editModalOpen}
          mode="edit"
          journal={selectedJournal}
          branches={branches}
          journalHeads={journalHeads}
          onClose={() => {
            setEditModalOpen(false);
            setSelectedJournal(null);
          }}
          onSuccess={() => {
            setEditModalOpen(false);
            setSelectedJournal(null);
            fetchJournals(currentPage);
          }}
        />
      )}

      {/* View Journal Modal */}
      {viewModalOpen && selectedJournal && (
        <ViewJournalModal
          open={viewModalOpen}
          journal={selectedJournal}
          onClose={() => {
            setViewModalOpen(false);
            setSelectedJournal(null);
          }}
        />
      )}
    </div>
  );
}

// ============== JOURNAL HEADS TAB ==============

// ============== JOURNAL FORM MODAL ==============
function JournalFormModal({
  open,
  mode,
  journal,
  branches,
  journalHeads,
  onClose,
  onSuccess,
}: {
  open: boolean;
  mode: "create" | "edit";
  journal: Journal | null;
  branches: Branch[];
  journalHeads: JournalHead[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { addToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  type JournalFormState = Omit<CreateJournalPayload, "type" | "direction"> & {
    type: "" | "INWARD" | "OUTWARD";
  };
  const [form, setForm] = React.useState<JournalFormState>({
    branchId: "",
    journalHeadId: "",
    type: "",
    amount: 0,
    paymentMode: "OFFLINE",
    paymentThrough: "CASH",
    paymentAccountId: "",
    remarks: "",
    journalDate: "",
  });
  const [gst, setGst] = React.useState<JournalGst>(emptyJournalGst);

  // Initialise the form when the modal opens or the linked journal changes.
  React.useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (journal && mode === "edit") {
        const head = journalHeads.find((h) => h.id === journal.journalHeadId);
        const direction = journal.direction || (head?.type === "INWARD" || head?.type === "OUTWARD" ? head.type : "");
        setForm({
          branchId: journal.branchId,
          journalHeadId: journal.journalHeadId,
          type: direction,
          amount: Number(journal.amount) || 0,
          paymentMode: journal.paymentThrough === "CASH" || journal.paymentThrough === "BANK_DEPOSIT" ? "OFFLINE" : journal.paymentMode,
          paymentThrough: journal.paymentThrough,
          paymentAccountId: journal.paymentLedgerId || "",
          remarks: journal.remarks || "",
          journalDate: isoToDateInput(journal.journalDate),
        });
        setGst(journalGstFrom(journal));
      } else {
        setForm({ branchId: "", journalHeadId: "", type: "", amount: 0, paymentMode: "OFFLINE", paymentThrough: "CASH", paymentAccountId: "", remarks: "", journalDate: "" });
        setGst(emptyJournalGst);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [journal, mode, open, journalHeads]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.branchId) {
      addToast("Branch is required", "error");
      return;
    }
    if (!form.type) {
      addToast("Type (INWARD / OUTWARD) is required", "error");
      return;
    }
    if (!form.journalHeadId) {
      addToast("Journal Head is required", "error");
      return;
    }
    if (!form.amount || form.amount <= 0) {
      addToast("Amount must be greater than 0", "error");
      return;
    }
    if (!form.paymentAccountId) {
      addToast(`Select a ${paymentAccountKind(form.paymentThrough) === "CASH" ? "cash" : "bank"} account`, "error");
      return;
    }
    if (gst.isRcm && journalGstTotals(form.amount, gst).gst <= 0) {
      addToast("Enter the GST % to use reverse charge", "error");
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmSave = async () => {
    setShowConfirm(false);
    setLoading(true);
    try {
      const payload = {
        branchId: form.branchId,
        journalHeadId: form.journalHeadId,
        direction: form.type as "INWARD" | "OUTWARD",
        amount: Number(form.amount),
        ...journalGstPayload(form.amount, gst),
        paymentMode:
          form.paymentThrough === "CASH" || form.paymentThrough === "BANK_DEPOSIT"
            ? "OFFLINE"
            : form.paymentMode,
        // The form shows an empty value as Cash, so it is saved as Cash.
        paymentThrough: form.paymentThrough || "CASH",
        paymentAccountId: form.paymentAccountId,
        remarks: form.remarks?.trim() || undefined,
        journalDate: form.journalDate
          ? dateInputToIso(form.journalDate)
          : undefined,
      };

      const res = mode === "create"
        ? await journalApi.create(payload)
        : await journalApi.update(journal!.id, payload as UpdateJournalPayload);

      if (res.success) {
        addToast(
          mode === "create" ? "Journal created successfully" : "Journal updated successfully",
          "success"
        );
        onSuccess();
      } else {
        addToast(res.message || "Failed to save journal", "error");
        setLoading(false);
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to save journal", "error");
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            {mode === "create" ? "Create Journal" : "Edit Journal"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="journal-branch">Branch *</Label>
            <DataSelect
              id="journal-branch"
              value={form.branchId}
              onChange={(v) =>
                setForm({
                  ...form,
                  branchId: v,
                  paymentAccountId: v === form.branchId ? form.paymentAccountId : "",
                })
              }
              placeholder="Select Branch"
              required
              searchable
              clearable
              // The modal uses a Radix dialog overlay; rendering the panel
              // through a portal would put it on document.body and the
              // dialog's outside-click handler would intercept the pick.
              // Render inline so the panel lives in the same stacking context.
              disablePortal
              panelClassName="w-full"
              options={branches.map<DataSelectOption>((b) => ({
                value: b.id,
                label: b.name,
                description: [b.code, b.city, b.state].filter(Boolean).join(" • "),
              }))}
            />
          </div>

          {/* Type picker gates which Journal Heads appear in the next field.
              INWARD = money coming in, OUTWARD = money going out. The user
              picks the type first, then sees only heads of that side. */}
          <div className="space-y-2">
            <Label>Type *</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["INWARD", "OUTWARD"] as const).map((t) => {
                const active = form.type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, type: t })}
                    className={
                      "h-10 rounded-lg border text-sm font-medium transition-colors " +
                      (active
                        ? t === "INWARD"
                          ? "border-green-500 bg-green-50 text-green-700"
                          : "border-red-500 bg-red-50 text-red-700"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50")
                    }
                  >
                    {t === "INWARD" ? "Inward (money in)" : "Outward (money out)"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="journal-head">Journal Head *</Label>
            <DataSelect
              id="journal-head"
              value={form.journalHeadId}
              onChange={(v) => setForm({ ...form, journalHeadId: v })}
              placeholder={
                form.type ? "Select journal head" : "Select type first"
              }
              required
              searchable
              clearable
              disablePortal
              panelClassName="w-full"
              options={form.type
                ? [...journalHeads]
                    .sort((a, b) =>
                      getJournalHeadPath(a, journalHeads).localeCompare(
                        getJournalHeadPath(b, journalHeads)
                      )
                    )
                    .map<DataSelectOption>((h) => {
                      const headType = String(h.type || "").toUpperCase().trim();
                      const path = getJournalHeadPath(h, journalHeads);
                      return {
                        value: h.id,
                        label: headType ? `${path} (${headType})` : path,
                        description: h.ledger
                          ? `${h.ledger.code ?? ""}${h.ledger.name ? " • " + h.ledger.name : ""}`
                          : undefined,
                        badge: headType || undefined,
                      };
                    })
                : []}
              disabled={!form.type}
            />
            {form.type && (
              <p className="text-xs text-gray-500">
                Showing all {journalHeads.length} heads for {form.type}.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="journal-amount">Amount *</Label>
              <Input
                id="journal-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount || ""}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) || 0 })}
                placeholder="1000"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="journal-date">Journal Date</Label>
              <Input
                id="journal-date"
                type="date"
                value={form.journalDate}
                onChange={(e) => setForm({ ...form, journalDate: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="journal-payment-mode">Payment Mode *</Label>
              <select
                id="journal-payment-mode"
                value={
                  form.paymentThrough === "CASH" || form.paymentThrough === "BANK_DEPOSIT"
                    ? "OFFLINE"
                    : form.paymentMode
                }
                onChange={(e) => setForm({ ...form, paymentMode: e.target.value as PaymentMode })}
                disabled={
                  form.paymentThrough === "CASH" || form.paymentThrough === "BANK_DEPOSIT"
                }
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-50"
                required
              >
                {paymentModeOptions.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="journal-payment-through">Payment Through</Label>
              <select
                id="journal-payment-through"
                value={form.paymentThrough || "CASH"}
                onChange={(e) => {
                  const paymentThrough = e.target.value as PaymentType;
                  setForm({
                    ...form,
                    paymentThrough,
                    // A bank account does not fit a cash payment, and the other way round.
                    paymentAccountId:
                      paymentAccountKind(paymentThrough) === paymentAccountKind(form.paymentThrough)
                        ? form.paymentAccountId
                        : "",
                    paymentMode:
                      paymentThrough === "CASH" || paymentThrough === "BANK_DEPOSIT"
                        ? "OFFLINE"
                        : form.paymentMode,
                  });
                }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                {paymentThroughOptions.map((p) => (
                  <option key={p} value={p}>{paymentThroughLabels[p] || p}</option>
                ))}
              </select>
            </div>
          </div>

          <PaymentAccountSelect
            branchId={form.branchId}
            paymentThrough={form.paymentThrough}
            value={form.paymentAccountId || ""}
            savedAccount={mode === "edit" ? journal?.paymentLedger : null}
            onChange={(paymentAccountId) => setForm((prev) => ({ ...prev, paymentAccountId }))}
            disabled={loading}
          />

          <div className="space-y-2">
            <Label htmlFor="journal-remarks">Remarks</Label>
            <Textarea
              id="journal-remarks"
              value={form.remarks || ""}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              rows={3}
              placeholder="Optional note..."
            />
          </div>

          <JournalGstFields
            branchId={form.branchId}
            direction={form.type}
            amount={form.amount}
            value={gst}
            onChange={setGst}
            disabled={loading}
          />

          {showConfirm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <Card className="max-w-sm w-full mx-4">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-amber-100 rounded-full">
                      <svg className="h-6 w-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {mode === "create" ? "Confirm Create Journal" : "Confirm Update Journal"}
                    </h3>
                  </div>
                  <p className="text-gray-600 mb-6">
                    {mode === "create" ? "Create" : "Update"} journal entry of{" "}
                    <span className="font-semibold text-gray-900">
                      {formatCurrency(Number(form.amount) || 0)}
                    </span>?
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
                    <Button onClick={handleConfirmSave} loading={loading}>
                      Yes, {mode === "create" ? "Create" : "Update"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">
              {mode === "create" ? "Create Journal" : "Update Journal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============== VIEW JOURNAL MODAL ==============
function ViewJournalModal({
  open,
  journal,
  onClose,
}: {
  open: boolean;
  journal: Journal;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            Journal Details
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-500 uppercase">Status</p>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[journal.status]?.bg} ${statusColors[journal.status]?.text}`}>
                {statusLabels[journal.status] || journal.status}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Amount</p>
              <p className="text-lg font-semibold text-green-600">
                {formatCurrency(Number(journal.amount) || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Date</p>
              <p className="font-medium">{formatDateTime(journal.journalDate)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Branch</p>
              <p className="font-medium">{journal.branch?.name || "-"}</p>
            </div>
          </div>

          <div className="border rounded-lg p-4 space-y-3">
            <div>
              <p className="text-xs text-gray-500 uppercase">Journal Head</p>
              <p className="font-medium">{journal.journalHead?.name || "-"}</p>
              <Badge variant="outline" className="capitalize mt-1">
                {journal.journalHead?.type || "-"}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase">Payment Mode</p>
                <p className="font-medium">{journal.paymentMode}</p>
              </div>
              {journal.paymentThrough && (
                <div>
                  <p className="text-xs text-gray-500 uppercase">Payment Through</p>
                  <p className="font-medium">
                    {paymentThroughLabels[journal.paymentThrough] || journal.paymentThrough}
                  </p>
                </div>
              )}
              {journal.paymentLedger && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-500 uppercase">
                    {journal.paymentThrough === "CASH" ? "Cash Account" : "Bank Account"}
                  </p>
                  <p className="font-medium">{journal.paymentLedger.name}</p>
                </div>
              )}
            </div>
          </div>

          <JournalGstDetails journal={journal} />

          {journal.status === "APPROVED" && (journal.isTdsApplicable || journal.isTcsApplicable) && (
            <div className="border rounded-lg p-4 space-y-3">
              <p className="text-xs text-gray-500 uppercase">TDS / TCS</p>
              {journal.isTdsApplicable && (
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">TDS %</p>
                    <p className="font-medium">{Number(journal.tdsPercent || 0).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">TDS Amount</p>
                    <p className="font-medium">{formatCurrency(Number(journal.tdsAmount || 0))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">TDS Ledger</p>
                    <p className="font-medium">{journal.tdsCategory?.name || "-"}</p>
                  </div>
                </div>
              )}
              {journal.isTcsApplicable && (
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">TCS %</p>
                    <p className="font-medium">{Number(journal.tcsPercent || 0).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">TCS Amount</p>
                    <p className="font-medium">{formatCurrency(Number(journal.tcsAmount || 0))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">TCS Ledger</p>
                    <p className="font-medium">{journal.tcsCategory?.name || "-"}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {journal.remarks && (
            <div className="border rounded-lg p-4">
              <p className="text-xs text-gray-500 uppercase mb-1">Remarks</p>
              <p className="text-sm whitespace-pre-line">{journal.remarks}</p>
            </div>
          )}

          {journal.voucher && (
            <div className="border rounded-lg p-4 bg-green-50 border-green-200">
              <p className="text-xs text-gray-500 uppercase">Voucher</p>
              <p className="font-mono font-medium">{journal.voucher.voucherNo}</p>
              <p className="text-xs text-gray-500">{journal.voucher.voucherType}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="border rounded-lg p-4">
              <p className="text-xs text-gray-500 uppercase mb-2">Created By</p>
              <p className="font-medium">{journal.createdBy?.name || "-"}</p>
              <p className="text-sm text-gray-500">{journal.createdBy?.email || "-"}</p>
              {journal.createdAt && (
                <p className="text-xs text-gray-400 mt-1">{formatDateTime(journal.createdAt)}</p>
              )}
            </div>
            {journal.approvedBy && (
              <div className="border rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase mb-2">Action By</p>
                <p className="font-medium">{journal.approvedBy.name}</p>
                <p className="text-sm text-gray-500">{journal.approvedBy.email || "-"}</p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

