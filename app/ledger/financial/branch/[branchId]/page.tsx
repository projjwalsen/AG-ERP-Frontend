"use client";
import { dateRangeError } from "@/lib/form-validation";

import * as React from "react";
import {
  ArrowLeft, Building2, RefreshCw, BookOpen, AlertTriangle, Download,
  Filter as FilterIcon, ChevronDown, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import {
  fetchLedgerByBranchId,
  clearFinancialCurrentDetail,
} from "@/app/store/ledgerSlice";
import {
  AgencyVoucherEntry,
  AgencyPartyLedgerGroup,
  BranchBookEntry,
  BranchBookGroup,
  BranchBookLedger,
  BranchLedgerCategory,
  BranchLedgerEntry,
} from "@/app/types/ledger";
import { formatCurrency } from "@/lib/utils";
import { downloadFile } from "@/lib/download";
import { useParams, useRouter, useSearchParams } from "next/navigation";

const BOOK_PAGE_SIZE = 200;
const DEFAULT_BOOK_START_DATE = "2025-04-01";
const DEFAULT_BOOK_END_DATE = "2026-03-31";

function isBookCategory(value: string): value is "CASH" | "BANK" {
  return value === "CASH" || value === "BANK";
}

function readBookRows(
  detail: { entries?: unknown; data?: unknown } | null
): BranchBookEntry[] {
  if (!detail) return [];
  if (Array.isArray(detail.entries)) {
    return detail.entries as BranchBookEntry[];
  }
  // Party ledgers use `data` as ledger groups. A fund book may also place
  // voucher rows there when `entries` is absent.
  if (Array.isArray(detail.data)) {
    const first = detail.data[0] as { ledger?: unknown } | undefined;
    if (!first || !first.ledger) return detail.data as BranchBookEntry[];
  }
  return [];
}

function bookTitle(category: string): string {
  return category === "BANK" ? "Bank Book" : "Cash Book";
}

function isOpeningBookRow(entry: BranchBookEntry): boolean {
  return (
    entry.serialNo === 0 ||
    entry.voucherNo === "OB" ||
    entry.voucherType === "OPENING_BALANCE"
  );
}

function bookEntryDay(entry: BranchBookEntry): string | null {
  const raw = entry.transactionDate || entry.date;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
}

function filterBookEntries(
  entries: BranchBookEntry[],
  startDate: string,
  endDate: string
): BranchBookEntry[] {
  if (!startDate && !endDate) return entries;
  return entries.filter((entry) => {
    if (isOpeningBookRow(entry)) return true;
    const day = bookEntryDay(entry);
    if (!day) return true;
    if (startDate && day < startDate) return false;
    if (endDate && day > endDate) return false;
    return true;
  });
}

function formatVoucherType(value: string | null | undefined): string {
  if (!value) return "—";
  return value.replace(/_/g, " ");
}

function bookSide(balance: number, balanceType?: string | null): string {
  if (balanceType === "Dr" || balanceType === "Cr") return balanceType;
  return balance < 0 ? "Cr" : "Dr";
}

function formatBookAmount(value: number): string {
  return formatCurrency(Math.abs(Number(value) || 0));
}

/** Display `date` as sent. Fall back to transactionDate in India time. */
function displayBookDate(entry: BranchBookEntry): string {
  const label = (entry.date || "").trim();
  if (label) return label;
  if (!entry.transactionDate) return "—";
  const parsed = new Date(entry.transactionDate);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function BookStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "green" | "amber";
}) {
  const color =
    tone === "green" ? "text-green-700" : tone === "amber" ? "text-amber-700" : "text-gray-900";
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-gray-500 uppercase">{label}</p>
        <p className={`text-lg font-bold mt-1 tabular-nums ${color}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function closingSides(summary?: { closingBalance?: number; closingDebit?: number; closingCredit?: number }) {
  const closing = Number(summary?.closingBalance) || 0;
  const debit = summary?.closingDebit != null ? Number(summary.closingDebit) : closing > 0 ? closing : 0;
  const credit = summary?.closingCredit != null ? Number(summary.closingCredit) : closing < 0 ? Math.abs(closing) : 0;
  return { debit, credit };
}

function ClosingAmount({ value }: { value: number }) {
  if (!value) return <span className="text-gray-400">—</span>;
  return <span className="tabular-nums">{formatCurrency(value)}</span>;
}

function BookSummary({
  groups,
  onOpenLedger,
}: {
  groups: BranchBookGroup[];
  onOpenLedger: (ledger: BranchBookLedger, groupName: string) => void;
}) {
  const [expandedSubGroups, setExpandedSubGroups] = React.useState<Record<string, boolean>>({});

  if (groups.length === 0) {
    return (
      <div className="px-4 py-12 text-center text-sm text-gray-500">
        No cash or bank ledgers for this period
      </div>
    );
  }

  const toggleSubGroup = (key: string) => {
    setExpandedSubGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const grandDebit = groups.reduce((sum, group) => sum + closingSides(group.summary).debit, 0);
  const grandCredit = groups.reduce((sum, group) => sum + closingSides(group.summary).credit, 0);

  return (
    <div className="overflow-auto">
      <table className="w-full min-w-[720px]">
        <thead className="sticky top-0 z-10 bg-gray-50">
          <tr className="border-b border-gray-100">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Particulars</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase" colSpan={2}>
              Closing Balance
            </th>
          </tr>
          <tr className="border-b border-gray-100">
            <th className="bg-gray-50" />
            <th className="text-right px-4 py-2 text-xs font-medium text-gray-500 uppercase bg-gray-50">Debit</th>
            <th className="text-right px-4 py-2 text-xs font-medium text-gray-500 uppercase bg-gray-50">Credit</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => {
            const sides = closingSides(group.summary);
            const subGroupMap = new Map<string, BranchBookLedger[]>();
            const directLedgers: BranchBookLedger[] = [];
            for (const ledger of group.ledgers) {
              if (ledger.subGroupName) {
                const list = subGroupMap.get(ledger.subGroupName) || [];
                list.push(ledger);
                subGroupMap.set(ledger.subGroupName, list);
              } else {
                directLedgers.push(ledger);
              }
            }
            const subGroups = [...subGroupMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

            return (
              <React.Fragment key={group.key}>
                <tr className="bg-amber-50 border-b border-amber-100">
                  <td className="px-4 py-2.5 text-sm font-semibold text-gray-900">{group.name}</td>
                  <td className="px-4 py-2.5 text-right text-sm font-semibold text-gray-900">
                    <ClosingAmount value={sides.debit} />
                  </td>
                  <td className="px-4 py-2.5 text-right text-sm font-semibold text-gray-900">
                    <ClosingAmount value={sides.credit} />
                  </td>
                </tr>
                {subGroups.map(([subName, subLedgers]) => {
                  const subKey = `${group.key}:${subName}`;
                  const isExpanded = Boolean(expandedSubGroups[subKey]);
                  const subDebit = subLedgers.reduce((sum, l) => sum + closingSides(l.summary).debit, 0);
                  const subCredit = subLedgers.reduce((sum, l) => sum + closingSides(l.summary).credit, 0);
                  return (
                    <React.Fragment key={subKey}>
                      <tr
                        className="border-b border-gray-100 bg-gray-50/70 hover:bg-gray-100 cursor-pointer"
                        onClick={() => toggleSubGroup(subKey)}
                      >
                        <td className="px-4 py-2 pl-8 text-sm font-medium text-gray-800">
                          <span className="inline-flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-gray-500" />
                            )}
                            {subName}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right text-sm font-medium text-gray-900">
                          <ClosingAmount value={subDebit} />
                        </td>
                        <td className="px-4 py-2 text-right text-sm font-medium text-gray-900">
                          <ClosingAmount value={subCredit} />
                        </td>
                      </tr>
                      {isExpanded &&
                        subLedgers.map((ledger) => {
                          const ledgerSides = closingSides(ledger.summary);
                          return (
                            <tr
                              key={ledger.id}
                              className="border-b border-gray-100 hover:bg-blue-50 cursor-pointer"
                              onClick={() => onOpenLedger(ledger, `${group.name} › ${subName}`)}
                            >
                              <td className="px-4 py-2 pl-14 text-sm text-blue-700">{ledger.name}</td>
                              <td className="px-4 py-2 text-right text-sm text-gray-800">
                                <ClosingAmount value={ledgerSides.debit} />
                              </td>
                              <td className="px-4 py-2 text-right text-sm text-gray-800">
                                <ClosingAmount value={ledgerSides.credit} />
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
                {directLedgers.map((ledger) => {
                  const ledgerSides = closingSides(ledger.summary);
                  return (
                    <tr
                      key={ledger.id}
                      className="border-b border-gray-100 hover:bg-blue-50 cursor-pointer"
                      onClick={() => onOpenLedger(ledger, group.name)}
                    >
                      <td className="px-4 py-2 pl-10 text-sm text-blue-700">{ledger.name}</td>
                      <td className="px-4 py-2 text-right text-sm text-gray-800">
                        <ClosingAmount value={ledgerSides.debit} />
                      </td>
                      <td className="px-4 py-2 text-right text-sm text-gray-800">
                        <ClosingAmount value={ledgerSides.credit} />
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}
          <tr className="bg-gray-50 border-t border-gray-200">
            <td className="px-4 py-3 text-sm font-bold text-gray-900">Grand Total</td>
            <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">
              <ClosingAmount value={grandDebit} />
            </td>
            <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">
              <ClosingAmount value={grandCredit} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function BookTable({ entries }: { entries: BranchBookEntry[] }) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = React.useState(BOOK_PAGE_SIZE);

  React.useEffect(() => {
    setVisibleCount(BOOK_PAGE_SIZE);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [entries]);

  const revealMore = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el || visibleCount >= entries.length) return;
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 280) return;
    setVisibleCount((current) => Math.min(entries.length, current + BOOK_PAGE_SIZE));
  }, [entries.length, visibleCount]);

  const visible = entries.slice(0, visibleCount);

  return (
    <div
      ref={scrollerRef}
      onScroll={revealMore}
      className="max-h-[70vh] overflow-auto"
    >
      <table className="w-full min-w-[980px]">
        <thead className="sticky top-0 z-10 bg-gray-50">
          <tr className="border-b border-gray-100">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Date</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Voucher No</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Voucher Type</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Particulars</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Income</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Expense</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase bg-gray-50">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {entries.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-500">
                No entries for this period
              </td>
            </tr>
          ) : (
            visible.map((entry, index) => {
              const opening = isOpeningBookRow(entry);
              const income = Number(entry.income) || 0;
              const expense = Number(entry.expense) || 0;
              const balance = Number(entry.balance) || 0;
              const particulars =
                entry.description ||
                entry.narration ||
                (entry as { particular?: string }).particular ||
                "—";
              return (
                <tr
                  key={`${entry.serialNo}-${entry.voucherNo || "row"}-${index}`}
                  className={opening ? "bg-gray-50" : "hover:bg-gray-50"}
                >
                  <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                    {displayBookDate(entry)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`font-mono text-sm ${opening ? "italic text-gray-600" : "font-medium text-gray-900"}`}>
                      {entry.voucherNo || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                    {formatVoucherType(entry.voucherType)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 max-w-md">
                    <span className={opening ? "italic" : ""}>{particulars}</span>
                    {entry.paymentThrough ? (
                      <span className="block text-[11px] text-gray-500">
                        {entry.paymentThrough}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-medium text-green-700 tabular-nums">
                    {income ? formatCurrency(income) : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-medium text-amber-700 tabular-nums">
                    {expense ? formatCurrency(expense) : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900 whitespace-nowrap tabular-nums">
                    {formatBookAmount(balance)}{" "}
                    <span className="text-[11px] font-medium text-gray-500">
                      {bookSide(balance, entry.balanceType)}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      {visibleCount < entries.length && (
        <div className="px-4 py-3 text-center text-xs text-gray-500 border-t border-gray-100">
          Showing {visibleCount} of {entries.length}. Scroll to load more.
        </div>
      )}
    </div>
  );
}

export default function BranchLedgerDetailPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <BranchLedgerDetailContent />
    </React.Suspense>
  );
}

function BranchLedgerDetailContent() {
  const params = useParams<{ branchId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { addToast } = useToast();
  const dispatch = useAppDispatch();

  const branchId = params?.branchId;
  const category = searchParams?.get("category") || "ACCOUNTING_LEDGER";
  const entityName = searchParams?.get("name") || "Branch";
  const isBook = isBookCategory(category);

  // Date filter state — what the user is editing (draft) vs what is sent
  // to the API (applied). Seeded from the URL (defaulting to FY 2025-26
  // for Cash Book & Bank Book) so Cash Book and Bank Book keep the same
  // YYYY-MM-DD range.
  const initialStartDate = searchParams?.get("startDate") || (isBook ? DEFAULT_BOOK_START_DATE : "");
  const initialEndDate = searchParams?.get("endDate") || (isBook ? DEFAULT_BOOK_END_DATE : "");
  const [draftStartDate, setDraftStartDate] = React.useState<string>(initialStartDate);
  const [draftEndDate, setDraftEndDate] = React.useState<string>(initialEndDate);
  const [startDate, setStartDate] = React.useState<string>(initialStartDate);
  const [endDate, setEndDate] = React.useState<string>(initialEndDate);
  const [openLedgerRef, setOpenLedgerRef] = React.useState<{ id: string; name: string; groupName: string } | null>(null);

  const replaceQuery = React.useCallback(
    (next: { category?: string; startDate?: string; endDate?: string }) => {
      if (!branchId) return;
      const query = new URLSearchParams(searchParams?.toString() || "");
      if (next.category) query.set("category", next.category);
      const start = next.startDate !== undefined ? next.startDate : startDate;
      const end = next.endDate !== undefined ? next.endDate : endDate;
      if (start) query.set("startDate", start);
      else query.delete("startDate");
      if (end) query.set("endDate", end);
      else query.delete("endDate");
      router.replace(`/ledger/financial/branch/${branchId}?${query.toString()}`);
    },
    [branchId, endDate, router, searchParams, startDate]
  );

  const {
    currentBranchDetail,
    isBranchDetailLoading,
    branchDetailError,
  } = useAppSelector((state) => state.ledger);

  const fetchData = React.useCallback(async () => {
    if (!branchId) return;
    try {
      await dispatch(
        fetchLedgerByBranchId({
          branchId,
          category: category as BranchLedgerCategory,
          startDate: startDate || (isBook ? DEFAULT_BOOK_START_DATE : undefined),
          endDate: endDate || (isBook ? DEFAULT_BOOK_END_DATE : undefined),
        })
      ).unwrap();
    } catch (err: any) {
      addToast(err || "Failed to fetch branch ledgers", "error");
    }
  }, [dispatch, branchId, category, startDate, endDate, addToast, isBook]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  React.useEffect(() => {
    return () => {
      dispatch(clearFinancialCurrentDetail());
    };
  }, [dispatch]);

  const [exporting, setExporting] = React.useState(false);

  const handleExport = async () => {
    const dateError = dateRangeError(draftStartDate, draftEndDate);
    if (dateError) { addToast(dateError, "error"); return; }
    if (!branchId) return;
    setExporting(true);
    try {
      const params = new URLSearchParams();
      params.append("export", "true");
      if (category) params.append("category", category);
      const exportStart = startDate || (isBook ? DEFAULT_BOOK_START_DATE : "");
      const exportEnd = endDate || (isBook ? DEFAULT_BOOK_END_DATE : "");
      if (exportStart) params.append("startDate", exportStart);
      if (exportEnd) params.append("endDate", exportEnd);
      await downloadFile(
        `api/ledgers/branch/${branchId}?${params.toString()}`,
        `${isBook ? (category === "BANK" ? "bank_book" : "cash_book") : "ledger_branch"}_${currentBranchDetail?.branch?.name || branchId}.xlsx`
      );
      addToast("Branch ledger exported successfully", "success");
    } catch (err: any) {
      addToast(err?.message || "Failed to export branch ledger", "error");
    } finally {
      setExporting(false);
    }
  };

  // Apply button: commit the draft dates to the applied state, triggering
  // a refetch via the useEffect on `fetchData`. The same range stays in
  // the URL when switching between Cash Book and Bank Book.
  const applyFilters = () => {
    const dateError = dateRangeError(draftStartDate, draftEndDate);
    if (dateError) { addToast(dateError, "error"); return; }
    const nextStart = draftStartDate || (isBook ? DEFAULT_BOOK_START_DATE : "");
    const nextEnd = draftEndDate || (isBook ? DEFAULT_BOOK_END_DATE : "");
    if (nextStart && nextEnd && nextStart > nextEnd) {
      addToast("Start date cannot be after end date", "error");
      return;
    }
    setDraftStartDate(nextStart);
    setDraftEndDate(nextEnd);
    setStartDate(nextStart);
    setEndDate(nextEnd);
    setOpenLedgerRef(null);
    replaceQuery({ startDate: nextStart, endDate: nextEnd });
  };

  // Reset button: restore default FY period for Cash/Bank Book, or clear for others.
  const resetFilters = () => {
    const nextStart = isBook ? DEFAULT_BOOK_START_DATE : "";
    const nextEnd = isBook ? DEFAULT_BOOK_END_DATE : "";
    setDraftStartDate(nextStart);
    setDraftEndDate(nextEnd);
    setStartDate(nextStart);
    setEndDate(nextEnd);
    replaceQuery({ startDate: nextStart, endDate: nextEnd });
  };

  const selectBook = (next: "CASH" | "BANK") => {
    if (next === category) return;
    replaceQuery({ category: next, startDate, endDate });
  };

  const detail = currentBranchDetail;
  const branchMatches = !detail?.branch?.id || detail.branch.id === branchId;
  const branch = branchMatches ? detail?.branch : undefined;
  const responseCategory = String(detail?.category || "").toUpperCase();
  // A cash/bank payload is usable when it belongs to this branch and is
  // not a different category. Missing category still counts: some
  // responses only send branch, summary, and entries.
  const bookLoaded =
    isBook &&
    branchMatches &&
    !!detail &&
    (!responseCategory || responseCategory === category);
  const summary = bookLoaded || !isBook ? detail?.summary || {} : {};
  const isParty = category === "CREDITORS" || category === "DEBTORS";
  const isGst = category === "GST";

  // ===== Pick the right entries for this category =====
  let voucherEntries: AgencyVoucherEntry[] = [];
  let partyGroups: AgencyPartyLedgerGroup[] = [];
  let incomeExpenseEntries: BranchLedgerEntry[] = [];
  let gstLedgers: import("@/app/types/ledger").FinancialLedgerListItem[] = [];
  // Keep every returned row, including the opening row. Do not drop rows
  // because paymentMode is null or because of voucher type.
  const bookEntries: BranchBookEntry[] = bookLoaded ? readBookRows(detail) : [];
  const bookGroups: BranchBookGroup[] = bookLoaded && Array.isArray(detail?.groups) ? detail.groups : [];

  // Resolve the currently opened ledger from the latest fetched bookGroups so
  // both the ledger statement and the top KPIs stay in sync when dates change.
  const openLedger = React.useMemo(() => {
    if (!openLedgerRef || !bookLoaded) return null;
    for (const group of bookGroups) {
      const found =
        group.ledgers.find((l) => l.id === openLedgerRef.id) ||
        group.ledgers.find((l) => l.name === openLedgerRef.name);
      if (found) {
        const groupLabel = found.subGroupName ? `${group.name} › ${found.subGroupName}` : group.name;
        return { ledger: found, groupName: groupLabel };
      }
    }
    return null;
  }, [openLedgerRef, bookGroups, bookLoaded]);

  React.useEffect(() => {
    setOpenLedgerRef(null);
  }, [category, branchId]);

  if (isGst) {
    // GST: backend returns the list of GST ledgers (CGST/SGST/IGST)
    // directly under `ledgers` with summary keys
    // { totalGSTLedgers, totalDebit, totalCredit, totalBalance, createdAt, updatedAt }.
    gstLedgers = (detail?.ledgers as import("@/app/types/ledger").FinancialLedgerListItem[] | undefined) || [];
  } else if (isParty) {
    partyGroups = detail?.data || [];
  } else if (!isBook) {
    // ACCOUNTING_LEDGER for branches uses the income/expense shape
    // (serialNo, date, description, income, expense, balance). Fall back
    // to the voucher shape for older payloads.
    incomeExpenseEntries = detail?.incomeExpenseEntries || [];
    if (incomeExpenseEntries.length === 0) {
      const raw = (detail?.entries || []) as unknown as Array<Record<string, any>>;
      // Detect the income/expense shape by the presence of `description`.
      if (raw.length > 0 && raw[0] && "description" in raw[0]) {
        incomeExpenseEntries = raw as unknown as BranchLedgerEntry[];
      } else {
        voucherEntries = raw as unknown as AgencyVoucherEntry[];
      }
    }
  }

  // ===== Summary-card values per category =====
  // For Cash/Bank Book, when a specific ledger is opened, the top KPIs reflect
  // that ledger's summary for the selected time period; otherwise they reflect
  // the overall book summary for the selected time period.
  const activeBookSummary = isBook && openLedger ? openLedger.ledger.summary : summary;
  const openingBalance = Number(activeBookSummary.openingBalance ?? 0);
  const totalPurchases = Number(summary.totalPurchases ?? 0);
  const totalPayments = Number(summary.totalPayments ?? 0);
  const closingBalance = Number(activeBookSummary.closingBalance ?? 0);
  // Branch ACCOUNTING_LEDGER may use the income/expense summary keys.
  const totalIncome = Number(activeBookSummary.totalIncome ?? 0);
  const totalExpense = Number(activeBookSummary.totalExpense ?? 0);
  // GST uses its own summary keys: totalDebit / totalCredit / totalBalance
  // and totalGSTLedgers for the count.
  const totalGstLedgers = Number(summary.totalGSTLedgers ?? gstLedgers.length);
  const totalGstDebit = Number(summary.totalDebit ?? 0);
  const totalGstCredit = Number(summary.totalCredit ?? 0);
  const totalGstBalance = Number(summary.totalBalance ?? 0);
  const isIncomeExpense = !isBook && !isParty && !isGst && incomeExpenseEntries.length > 0;
  const totalTransactions = isBook
    ? Number(activeBookSummary.totalTransactions ?? 0)
    : ((summary.totalTransactions as number) ??
      (isParty
        ? partyGroups.reduce((acc, g) => acc + (g.entries?.length || 0), 0)
        : isGst
        ? gstLedgers.length
        : isIncomeExpense
        ? incomeExpenseEntries.length
        : voucherEntries.length));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/ledger/financial")}
            className="gap-1"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="p-2 bg-blue-100 rounded-lg">
            <Building2 className="h-5 w-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isBook ? bookTitle(category) : branch?.name || entityName}
            </h1>
            <div className="text-gray-500 mt-1 flex items-center gap-2 flex-wrap">
              <span>{isBook ? branch?.name || entityName : "Branch-wise Ledgers"}</span>
              {!isBook && <Badge variant="outline">{category}</Badge>}
              {branch?.code && (
                <span className="font-mono text-xs">Code: {branch.code}</span>
              )}
            </div>
            {isBook && (
              <div className="mt-2 inline-flex rounded-md border border-gray-200 bg-white p-0.5">
                {(["CASH", "BANK"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectBook(value)}
                    className={`px-3 py-1 text-sm rounded ${
                      category === value
                        ? "bg-blue-600 text-white"
                        : "text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {bookTitle(value)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            loading={exporting}
            className="gap-1"
          >
            <Download className="h-4 w-4" />
            Export
          </Button>
          <Button variant="outline" size="sm" onClick={fetchData} className="gap-1">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      {isBook ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
          <BookStat
            label="Opening Balance"
            value={bookLoaded ? `${formatBookAmount(openingBalance)} ${bookSide(openingBalance)}` : "—"}
          />
          <BookStat label="Total Income" value={bookLoaded ? formatCurrency(totalIncome) : "—"} tone="green" />
          <BookStat label="Total Expense" value={bookLoaded ? formatCurrency(totalExpense) : "—"} tone="amber" />
          <BookStat
            label="Closing Balance"
            value={bookLoaded ? `${formatBookAmount(closingBalance)} ${bookSide(closingBalance)}` : "—"}
          />
          <BookStat label="Transactions" value={bookLoaded ? String(totalTransactions) : "—"} />
        </div>
      ) : (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 uppercase">Total Transactions</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{totalTransactions}</p>
          </CardContent>
        </Card>
        {isParty ? (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Debit</p>
                <p className="text-xl font-bold text-green-700 mt-1">
                  {formatCurrency(
                    partyGroups.reduce((a, g) => a + (g.summary?.totalDebit || 0), 0)
                  )}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Credit</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatCurrency(
                    partyGroups.reduce((a, g) => a + (g.summary?.totalCredit || 0), 0)
                  )}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Closing Balance</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(
                    partyGroups.reduce((a, g) => a + (g.summary?.closingBalance || 0), 0)
                  )}
                </p>
              </CardContent>
            </Card>
          </>
        ) : isGst ? (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total GST Ledgers</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{totalGstLedgers}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Debit</p>
                <p className="text-xl font-bold text-green-700 mt-1">
                  {formatCurrency(totalGstDebit)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Credit</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatCurrency(totalGstCredit)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Balance</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(totalGstBalance)}
                </p>
              </CardContent>
            </Card>
          </>
        ) : isIncomeExpense ? (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Income</p>
                <p className="text-xl font-bold text-green-700 mt-1">
                  {formatCurrency(totalIncome)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Expense</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatCurrency(totalExpense)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Closing Balance</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(closingBalance)}
                </p>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Purchases</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatCurrency(totalPurchases)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Total Payments</p>
                <p className="text-xl font-bold text-green-700 mt-1">
                  {formatCurrency(totalPayments)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-500 uppercase">Closing Balance</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(closingBalance)}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
      )}

      {/* Date filter — Start Date / End Date fed to the backend on Apply. */}
      <div className="bg-white p-3 rounded-lg border border-gray-200 mb-4">
        <div className="flex flex-col md:flex-row md:items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase mb-1">Start Date</label>
            <Input
              type="date"
              value={draftStartDate}
              max={draftEndDate || undefined}
              onChange={(e) => setDraftStartDate(e.target.value)}
              aria-label="Start date"
              data-date-range="start"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase mb-1">End Date</label>
            <Input
              type="date"
              value={draftEndDate}
              min={draftStartDate || undefined}
              onChange={(e) => setDraftEndDate(e.target.value)}
              aria-label="End date"
              data-date-range="end"
            />
          </div>
          <div className="flex items-end gap-2">
            <Button
              size="sm"
              onClick={applyFilters}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
            >
              <FilterIcon className="h-3.5 w-3.5" />
              Apply
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="gap-1.5"
            >
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* Ledger table */}
      <Card>
        <CardContent className="p-0">
          {isBranchDetailLoading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : branchDetailError ? (
            <div className="p-12 text-center">
              <AlertTriangle className="h-10 w-10 text-red-400 mx-auto mb-3" />
              <p className="text-red-600">{branchDetailError}</p>
            </div>
          ) : isParty ? (
            <PartyLedgerTable groups={partyGroups} category={category} emptyFor="branch" />
          ) : isGst ? (
            <GSTLedgerTable ledgers={gstLedgers} />
          ) : isBook ? (
            openLedger ? (
              <div>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500 uppercase">{openLedger.groupName}</p>
                    <p className="text-sm font-semibold text-gray-900">{openLedger.ledger.name}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setOpenLedgerRef(null)}>
                    Back to summary
                  </Button>
                </div>
                <BookTable
                  entries={filterBookEntries(
                    openLedger.ledger.entries || [],
                    startDate || (isBook ? DEFAULT_BOOK_START_DATE : ""),
                    endDate || (isBook ? DEFAULT_BOOK_END_DATE : "")
                  )}
                />
              </div>
            ) : bookGroups.length > 0 ? (
              <BookSummary
                groups={bookGroups}
                onOpenLedger={(ledger, groupName) =>
                  setOpenLedgerRef({ id: ledger.id, name: ledger.name, groupName })
                }
              />
            ) : (
              <BookTable
                entries={filterBookEntries(
                  bookEntries,
                  startDate || (isBook ? DEFAULT_BOOK_START_DATE : ""),
                  endDate || (isBook ? DEFAULT_BOOK_END_DATE : "")
                )}
              />
            )
          ) : isIncomeExpense ? (
            incomeExpenseEntries.length === 0 ? (
              <EmptyState message="No transactions found for this branch" />
            ) : (
              // When the backend already includes the Opening Balance row
              // (serialNo === 0 / date === null / description "Opening Balance"),
              // skip our page-generated one to avoid showing it twice.
              <IncomeExpenseTable
                entries={incomeExpenseEntries}
                openingBalance={openingBalance}
                hideOpeningRow={isBackendOpeningRow(incomeExpenseEntries)}
              />
            )
          ) : voucherEntries.length === 0 ? (
            <EmptyState message="No transactions found for this branch" />
          ) : (
            <VoucherTable entries={voucherEntries} openingBalance={openingBalance} />
          )}
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}

// ============== Voucher-style table (ACCOUNTING_LEDGER) ==============
function VoucherTable({
  entries,
  openingBalance,
}: {
  entries: AgencyVoucherEntry[];
  openingBalance: number;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Date</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Voucher No</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Particular</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Debit</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Credit</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {openingBalance !== 0 && (
            <tr className="bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-500 italic">—</td>
              <td className="px-4 py-3 text-sm text-gray-500 italic">—</td>
              <td className="px-4 py-3 text-sm font-medium text-gray-700 italic">Opening Balance</td>
              <td className="px-4 py-3 text-right text-sm text-gray-400">—</td>
              <td className="px-4 py-3 text-right text-sm text-gray-400">—</td>
              <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                {formatCurrency(openingBalance)}
              </td>
            </tr>
          )}
          {entries.map((e, idx) => (
            <tr key={`${e.voucherNo}-${idx}`} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                {e.date ? new Date(e.date).toLocaleDateString() : <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3">
                <span className="font-mono text-sm font-medium">{e.voucherNo}</span>
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">{e.particular}</td>
              <td className="px-4 py-3 text-right text-sm font-medium text-green-700">
                {e.debit ? formatCurrency(e.debit) : <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 text-right text-sm font-medium text-amber-700">
                {e.credit ? formatCurrency(e.credit) : <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                {formatCurrency(e.balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============== Income/Expense table (ACCOUNTING_LEDGER / CASH, branch) ==============

/**
 * The branch ACCOUNTING_LEDGER response now includes the Opening Balance
 * as the first row of `entries` (serialNo: 0, date: null, description:
 * "Opening Balance", balance: openingBalance). When that row is present,
 * we suppress the page-generated Opening Balance row above the table
 * to avoid showing it twice.
 */
function isBackendOpeningRow(entries: BranchLedgerEntry[]): boolean {
  if (entries.length === 0) return false;
  const first = entries[0];
  if (first.date === null || first.date === undefined || first.date === "") {
    return true;
  }
  if (
    typeof first.description === "string" &&
    first.description.trim().toLowerCase().startsWith("opening balance")
  ) {
    return true;
  }
  return false;
}

function IncomeExpenseTable({
  entries,
  openingBalance,
  hideOpeningRow,
}: {
  entries: BranchLedgerEntry[];
  openingBalance: number;
  hideOpeningRow?: boolean;
}) {
  // CASH payloads send `date` as a pre-formatted string like "22-Jun-2026"
  // while ACCOUNTING_LEDGER sends an ISO timestamp. Render whatever the
  // server gave us — only attempt Date parsing if the value is ISO-shaped.
  const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s);
  const formatDate = (s: string) => {
    if (!s) return "—";
    if (isIsoDate(s)) {
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d.toLocaleDateString();
    }
    return s;
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">#</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Date</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Description</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Income</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Expense</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {!hideOpeningRow && openingBalance !== 0 && (
            <tr className="bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-500 italic">—</td>
              <td className="px-4 py-3 text-sm text-gray-500 italic">—</td>
              <td className="px-4 py-3 text-sm font-medium text-gray-700 italic">Opening Balance</td>
              <td className="px-4 py-3 text-right text-sm text-gray-400">—</td>
              <td className="px-4 py-3 text-right text-sm text-gray-400">—</td>
              <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                {formatCurrency(openingBalance)}
              </td>
            </tr>
          )}
          {entries.map((e) => (
            <tr key={`${e.serialNo}-${e.date}`} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-500">{e.serialNo}</td>
              <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                {formatDate(e.date)}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">{e.description}</td>
              <td className="px-4 py-3 text-right text-sm font-medium text-green-700">
                {e.income ? formatCurrency(e.income) : <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 text-right text-sm font-medium text-amber-700">
                {e.expense ? formatCurrency(e.expense) : <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                {formatCurrency(e.balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============== Sundry Debtors / Creditors grouped table ==============
function PartyLedgerTable({
  groups,
  category,
  emptyFor,
}: {
  groups: AgencyPartyLedgerGroup[];
  category: string;
  emptyFor: "agency" | "branch";
}) {
  if (groups.length === 0) {
    return (
      <EmptyState
        message={`No ${category.toLowerCase()} entries found for this ${emptyFor}`}
      />
    );
  }
  return (
    <div className="divide-y divide-gray-100">
      {groups.map((g) => (
        <div key={g.ledger.id} className="p-4">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">{g.ledger.name}</h3>
              <p className="text-[11px] font-mono text-gray-400">{g.ledger.code}</p>
            </div>
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <span className="text-gray-500">
                Op:{" "}
                <span className="font-semibold text-gray-700">
                  {formatCurrency(g.summary.openingBalance)}
                </span>{" "}
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {g.summary.openingBalanceType}
                </Badge>
              </span>
              <span className="text-green-700">Dr {formatCurrency(g.summary.totalDebit)}</span>
              <span className="text-amber-700">Cr {formatCurrency(g.summary.totalCredit)}</span>
              <span className="text-gray-900 font-semibold">
                Cl: {formatCurrency(g.summary.closingBalance)}{" "}
                <Badge
                  variant={g.summary.closingBalanceType === "DR" ? "info" : "purple"}
                  className="text-[10px] px-1.5 py-0"
                >
                  {g.summary.closingBalanceType}
                </Badge>
              </span>
            </div>
          </div>

          {g.entries.length === 0 ? (
            <p className="text-sm text-gray-500 italic px-2 py-3">No entries for this ledger</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase">Voucher / Invoice</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase">Type</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase">Particular</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase">Debit</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase">Credit</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {g.entries.map((e, idx) => {
                    const voucherLabel = e.invoiceNo
                      ? `${e.voucherNo} · ${e.invoiceNo}`
                      : e.voucherNo;
                    const counterParties = (e.counterLedgers || [])
                      .map((c) => c.name)
                      .join(", ");
                    // Prefer the structured narration ("CounterLedgers") but
                    // fall back to the backend's `particular` field if absent.
                    const particular =
                      counterParties || e.particular || e.narration || "—";
                    const runningBalance = e.runningBalance ?? e.balance;
                    const balanceType = e.balanceType;
                    return (
                      <tr key={`${e.id ?? e.voucherNo}-${idx}`} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-sm text-gray-600 whitespace-nowrap">
                          {e.date ? new Date(e.date).toLocaleDateString() : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span className="font-mono text-xs font-medium text-gray-700">{voucherLabel}</span>
                            {e.sourceDocument?.voucherType && (
                              <span className="text-[10px] uppercase tracking-wide text-gray-400">
                                {e.sourceDocument.voucherType}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {e.voucherType ? (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {e.voucherType}
                            </Badge>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">
                          <div className="flex flex-col">
                            <span>{particular}</span>
                            {e.narration && particular !== e.narration && (
                              <span className="text-[10px] text-gray-400 italic">{e.narration}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right text-sm font-medium text-green-700">
                          {e.debit ? formatCurrency(e.debit) : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-3 py-2 text-right text-sm font-medium text-amber-700">
                          {e.credit ? formatCurrency(e.credit) : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="text-sm font-semibold text-gray-900">
                              {formatCurrency(runningBalance)}
                            </span>
                            {balanceType && (
                              <Badge
                                variant={balanceType === "DR" ? "info" : "purple"}
                                className="text-[10px] px-1.5 py-0"
                              >
                                {balanceType}
                              </Badge>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ============== GST ledger table (CGST/SGST/IGST ledgers) ==============
// Renders the list of GST ledgers returned under the GST category. Each
// row shows code, name, group, branch, opening / debit / credit / closing
// balances and a DR/CR badge.
function GSTLedgerTable({
  ledgers,
}: {
  ledgers: import("@/app/types/ledger").FinancialLedgerListItem[];
}) {
  if (ledgers.length === 0) {
    return <EmptyState message="No GST ledgers found for this branch" />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Code</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Name</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Group</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Opening</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Debit</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Credit</th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase">Closing</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Type</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {ledgers.map((l) => (
            <tr key={l.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <span className="font-mono text-sm font-medium">{l.code}</span>
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">{l.name}</td>
              <td className="px-4 py-3 text-sm text-gray-600">
                {l.group?.name || <span className="text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 text-right text-sm text-gray-600">
                {formatCurrency(l.openingBalance)}
              </td>
              <td className="px-4 py-3 text-right text-sm font-medium text-green-700">
                {formatCurrency(l.debit)}
              </td>
              <td className="px-4 py-3 text-right text-sm font-medium text-amber-700">
                {formatCurrency(l.credit)}
              </td>
              <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                {formatCurrency(l.closingBalance)}
              </td>
              <td className="px-4 py-3">
                <Badge variant={l.balanceType === "DR" ? "info" : "purple"}>
                  {l.balanceType}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="p-12 text-center">
      <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" />
      <p className="text-gray-500">{message}</p>
    </div>
  );
}
