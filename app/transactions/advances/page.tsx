"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Eye,
  Plus,
  RefreshCcw,
  Search,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/layout";
import { DataTable } from "@/components/tables";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { fetchAllTransactions } from "@/app/store/transactionsSlice";
import {
  isAdvanceTransaction,
  settlementTypeLabel,
  Transaction,
  TransactionDirection,
  TransactionStatus,
  SettlementType,
} from "@/app/types/transaction";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { hasModulePermission } from "@/lib/usePermissions";
import { StatusBadge } from "../components/StatusBadge";

export default function AdvancesPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <AdvancesContent />
    </React.Suspense>
  );
}

function AdvancesContent() {
  const [tab, setTab] = React.useState<"payment" | "receipt">("payment");

  return (
    <div className="min-h-screen space-y-5 bg-gray-50">
      <PageHeader
        title="Advances"
        description="Advance payments and advance receipts"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Transactions", href: "/transactions" },
          { label: "Advances" },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "payment" | "receipt")}
        className="w-full"
      >
        <TabsList className="mb-4 grid w-full max-w-md grid-cols-2 bg-gray-100">
          <TabsTrigger value="payment" className="gap-2">
            <ArrowUpFromLine className="h-4 w-4" />
            Advance Payment
          </TabsTrigger>
          <TabsTrigger value="receipt" className="gap-2">
            <ArrowDownToLine className="h-4 w-4" />
            Advance Receipt
          </TabsTrigger>
        </TabsList>
        <TabsContent value="payment">
          <AdvanceListTab direction="OUTWARD" kind="payment" />
        </TabsContent>
        <TabsContent value="receipt">
          <AdvanceListTab direction="INWARD" kind="receipt" />
        </TabsContent>
      </Tabs>

      <ToastContainer />
    </div>
  );
}

function AdvanceListTab({
  direction,
  kind,
}: {
  direction: TransactionDirection;
  kind: "payment" | "receipt";
}) {
  const dispatch = useAppDispatch();
  const { addToast } = useToast();
  const { transactions, isLoading, pagination } = useAppSelector(
    (s) => s.transactions
  );
  const permissions = useAppSelector((s) => s.auth.permissions);
  const canView = hasModulePermission(permissions, "TRANSACTION", "VIEW");
  const canWrite = hasModulePermission(permissions, "TRANSACTION", "WRITE");

  const [pageIndex, setPageIndex] = React.useState(0);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [settlementFilter, setSettlementFilter] = React.useState("");

  const fetchRows = React.useCallback(async () => {
    try {
      await dispatch(
        fetchAllTransactions({
          page: pageIndex + 1,
          limit: 50,
          direction,
          search: search.trim() || undefined,
          status: statusFilter
            ? (statusFilter as TransactionStatus)
            : undefined,
          settlementType: settlementFilter
            ? (settlementFilter as SettlementType)
            : undefined,
        })
      ).unwrap();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Failed to load advances",
        "error"
      );
    }
  }, [
    addToast,
    direction,
    dispatch,
    pageIndex,
    search,
    settlementFilter,
    statusFilter,
  ]);

  React.useEffect(() => {
    if (canView) void fetchRows();
  }, [canView, fetchRows]);

  const rows = React.useMemo(
    () => transactions.filter(isAdvanceTransaction),
    [transactions]
  );

  const columns = React.useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        accessorKey: "transactionNo",
        header: "Txn No",
        cell: ({ row }) => (
          <span className="font-mono font-medium">
            {row.original.transactionNo}
          </span>
        ),
      },
      {
        id: "advanceRefNo",
        header: "Reference No",
        cell: ({ row }) => (
          <span className="font-mono text-sm">
            {row.original.advanceRefNo?.trim() || ""}
          </span>
        ),
      },
      {
        id: "date",
        header: "Date",
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        id: "agency",
        header: "Agency",
        cell: ({ row }) => row.original.agency?.name || "-",
      },
      {
        id: "thirdParty",
        header: "Third Party",
        cell: ({ row }) => row.original.thirdPartyAgency?.name || "-",
      },
      {
        id: "order",
        header: kind === "payment" ? "PO No" : "SO No",
        cell: ({ row }) =>
          row.original.purchaseOrder?.poNo ||
          row.original.salesOrder?.soNo ||
          "-",
      },
      {
        id: "settlement",
        header: "Settlement",
        cell: ({ row }) => (
          <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
            {settlementTypeLabel(row.original.settlementType)}
          </span>
        ),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-green-700">
            {formatCurrency(Number(row.original.amount || 0))}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} size="sm" />,
      },
      {
        id: "paymentThrough",
        header: "Payment Through",
        cell: ({ row }) =>
          row.original.paymentThrough || row.original.paymentMode || "-",
      },
      {
        id: "remarks",
        header: "Remarks",
        cell: ({ row }) => (
          <span className="text-sm text-gray-700">
            {row.original.remarks?.trim() || ""}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <Link href={`/transactions/${row.original.id}`}>
            <Button size="sm" variant="ghost" title="View">
              <Eye className="h-4 w-4" />
            </Button>
          </Link>
        ),
      },
    ],
    [kind]
  );

  if (!canView) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-sm text-gray-500">
          You do not have permission to view advances.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {kind === "payment" ? "Advance Payments" : "Advance Receipts"}
          </h2>
          <p className="text-sm text-gray-500">
            {kind === "payment"
              ? "Purchase Order is optional"
              : "Against an approved Sales Order"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void fetchRows()}>
            <RefreshCcw className="h-4 w-4" />
          </Button>
          {canWrite && (
            <Link
              href={
                kind === "payment"
                  ? "/transactions/advances/payment"
                  : "/transactions/advances/receipt"
              }
            >
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                {kind === "payment"
                  ? "New Advance Payment"
                  : "New Advance Receipt"}
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-lg border border-gray-200 bg-white p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            className="pl-9"
            placeholder="Search txn / agency / order…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageIndex(0);
            }}
          />
        </div>
        <select
          value={settlementFilter}
          onChange={(e) => {
            setSettlementFilter(e.target.value);
            setPageIndex(0);
          }}
          className="h-10 rounded-md border border-gray-200 bg-white px-3 text-sm"
        >
          <option value="">All Settlements</option>
          <option value="LUMPSUM">Direct (Lumpsum)</option>
          <option value="THIRD_PARTY">Third Party</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPageIndex(0);
          }}
          className="h-10 rounded-md border border-gray-200 bg-white px-3 text-sm"
        >
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="space-y-3 p-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <DataTable
              columns={columns}
              data={rows}
              manualPagination={{
                pageIndex,
                pageSize: pagination?.limit || 50,
                pageCount: pagination?.totalPages || 1,
                total: rows.length,
                onPageChange: setPageIndex,
              }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
