"use client";

import * as React from "react";
import { BranchFilter, useBranchFilter } from "@/components/filters/branch-filter";
import { DateRangeError } from "@/components/filters/date-range-error";
import { dateRangeError } from "@/lib/form-validation";

import { CheckCircle2, Download, Eye, FileText, Plus, RefreshCw, Search } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { DataTable } from "@/components/tables";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { fetchAllSalesOrders } from "@/app/store/salesOrdersSlice";
import { salesOrderApi } from "@/app/services/sales-order.service";
import type { SalesOrder } from "@/app/types/sales-order";
import { downloadBlob, downloadFile } from "@/lib/download";
import { SavedAssetLines } from "@/components/orders/saved-asset-lines";
import { isAssetOrder, orderTypeLabel } from "@/lib/asset-order";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { AdvanceSummaryCard } from "@/app/transactions/components/AdvanceSummaryCard";
import { hasModulePermission } from "@/lib/usePermissions";
import { OrderKpiCards } from "@/components/orders/order-kpis";

const statusStyles: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function SalesOrderPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { addToast } = useToast();
  const { salesOrders, isLoading, pagination } = useAppSelector((state) => state.salesOrders);
  const { permissions } = useAppSelector((state) => state.auth);

  const canView = hasModulePermission(permissions, "SALES_ORDER", "VIEW");
  const canWrite = hasModulePermission(permissions, "SALES_ORDER", "WRITE");
  const canApprove = hasModulePermission(permissions, "SALES_ORDER", "APPROVE");

  const branch = useBranchFilter();
  const { branchFilter, branchReady } = branch;
  const [pageIndex, setPageIndex] = React.useState(0);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [viewModal, setViewModal] = React.useState<{ open: boolean; order: SalesOrder | null }>({
    open: false,
    order: null,
  });
  const [viewLoading, setViewLoading] = React.useState(false);
  const [pdfPreview, setPdfPreview] = React.useState<{
    open: boolean;
    order: SalesOrder | null;
    objectUrl: string | null;
  }>({ open: false, order: null, objectUrl: null });
  const [pdfLoading, setPdfLoading] = React.useState(false);
  const [downloadLoading, setDownloadLoading] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  const fetchOrders = React.useCallback(async () => {
    if (!branchReady || dateRangeError(fromDate, toDate)) return;
    try {
      await dispatch(
        fetchAllSalesOrders({
          branchId: branchFilter || undefined,
          page: pageIndex + 1,
          limit: 10,
          search: searchTerm.trim() || undefined,
          status: statusFilter ? (statusFilter as SalesOrder["status"]) : undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        })
      ).unwrap();
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : String(error || "Failed to fetch sales orders"), "error");
    }
  }, [addToast, dispatch, pageIndex, searchTerm, statusFilter, fromDate, toDate, branchFilter, branchReady]);

  React.useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleExport = async () => {
    if (!branchReady || dateRangeError(fromDate, toDate)) return;
    setExporting(true);
    try {
      await downloadFile(
        `api/sales-orders/list?${new URLSearchParams({
          export: "true",
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(searchTerm.trim() ? { search: searchTerm.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(fromDate ? { fromDate } : {}),
          ...(toDate ? { toDate } : {}),
        }).toString()}`,
        "sales-orders.xlsx"
      );
      addToast("Sales orders exported successfully", "success");
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : "Failed to export sales orders", "error");
    } finally {
      setExporting(false);
    }
  };

  React.useEffect(() => {
    return () => {
      if (pdfPreview.objectUrl) URL.revokeObjectURL(pdfPreview.objectUrl);
    };
  }, [pdfPreview.objectUrl]);

  const handleView = async (order: SalesOrder) => {
    setViewLoading(true);
    setViewModal({ open: true, order: null });
    try {
      const response = await salesOrderApi.getById(order.id);
      if (response.success && response.data) {
        setViewModal({ open: true, order: response.data });
      } else {
        addToast(response.message || "Failed to fetch sales order", "error");
        setViewModal({ open: false, order: null });
      }
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : "Failed to fetch sales order", "error");
      setViewModal({ open: false, order: null });
    } finally {
      setViewLoading(false);
    }
  };

  const closePdfPreview = () => {
    setPdfPreview((prev) => {
      if (prev.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return { open: false, order: null, objectUrl: null };
    });
  };

  const handlePreviewPdf = async (order: SalesOrder) => {
    if (order.status !== "APPROVED") {
      addToast("PDF is available only after sales order approval", "error");
      return;
    }
    setPdfLoading(true);
    try {
      const { blob } = await salesOrderApi.previewPdf(order.id, order.soNo);
      const objectUrl = URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return { open: true, order, objectUrl };
      });
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : "Failed to generate sales order PDF", "error");
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownloadPdf = async (order = pdfPreview.order) => {
    if (!order) return;
    if (order.status !== "APPROVED") {
      addToast("PDF download is available only after sales order approval", "error");
      return;
    }
    setDownloadLoading(true);
    try {
      const { blob, filename } = await salesOrderApi.downloadPdf(order.id, order.soNo);
      downloadBlob(blob, filename);
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : "Failed to download sales order PDF", "error");
    } finally {
      setDownloadLoading(false);
    }
  };

  const columns = React.useMemo<ColumnDef<SalesOrder>[]>(
    () => [
      {
        accessorKey: "soNo",
        header: "SO No",
        cell: ({ row }) => <span className="font-mono font-medium">{row.original.soNo}</span>,
      },
      {
        id: "orderType",
        header: "Type",
        cell: ({ row }) => orderTypeLabel(row.original.orderType),
      },
      {
        accessorKey: "agency.name",
        header: "Customer",
        cell: ({ row }) => <span className="font-medium">{row.original.agency?.name || "-"}</span>,
      },
      {
        id: "items",
        header: "Items",
        cell: ({ row }) => {
          if (isAssetOrder(row.original.orderType)) {
            const names = (row.original.items || [])
              .map((item) => item.assetName)
              .filter(Boolean);
            if (names.length) return names.join(", ");
          }
          const count = row.original.items?.length || 0;
          return `${count} item${count === 1 ? "" : "s"}`;
        },
      },
      {
        accessorKey: "subtotalAmount",
        header: "Order Value",
        cell: ({ row }) => (
          <span className="font-semibold text-green-700">
            {formatCurrency(Number(row.original.subtotalAmount || 0))}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[row.original.status]}`}>
            {row.original.status}
          </span>
        ),
      },
      {
        accessorKey: "soDate",
        header: "SO Date",
        cell: ({ row }) => formatDateTime(row.original.soDate),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="text-gray-600 hover:bg-gray-100"
              onClick={(event) => {
                event.stopPropagation();
                handleView(row.original);
              }}
              disabled={!canView}
              title="View"
            >
              <Eye className="h-4 w-4" />
            </Button>
            {row.original.status === "APPROVED" && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                  onClick={(event) => {
                    event.stopPropagation();
                    handlePreviewPdf(row.original);
                  }}
                  disabled={!canView || pdfLoading}
                  title="Preview PDF"
                >
                  <FileText className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-green-600 hover:bg-green-50 hover:text-green-700"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleDownloadPdf(row.original);
                  }}
                  disabled={!canView || downloadLoading}
                  title="Download PDF"
                >
                  <Download className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        ),
      },
    ],
    [canView, downloadLoading, pdfLoading]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sales Order</h1>
          <p className="mt-1 text-gray-500">Create, track, and review customer sales orders</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canApprove && (
            <Button
              variant="outline"
              className="gap-2 border-amber-500 text-amber-700 hover:bg-amber-50"
              onClick={() => router.push("/sales-order/pending")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Pending Sales Orders
            </Button>
          )}
          {canWrite && (
            <Button className="gap-2" onClick={() => router.push("/sales-order/create")}>
              <Plus className="h-4 w-4" />
              Create Sales Order
            </Button>
          )}
        </div>
      </div>

      <OrderKpiCards
        kind="sales"
        enabled={canView}
        canApprove={canApprove}
        filters={{ search: searchTerm.trim(), fromDate, toDate }}
      />

      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 md:flex-row md:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search SO no or customer..."
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setPageIndex(0);
            }}
            className="pl-10"
          />
        </div>
        <BranchFilter filter={branch} onChange={(id) => { branch.setBranchFilter(id); setPageIndex(0); }} />
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPageIndex(0);
          }}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
        >
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <Input type="date" aria-label="Sales order start date" title="From date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPageIndex(0); }} className="w-40" />
        <Input type="date" aria-label="Sales order end date" title="To date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPageIndex(0); }} className="w-40" />
        <DateRangeError start={fromDate} end={toDate} />
        <Button variant="ghost" size="sm" onClick={() => { branch.setBranchFilter(""); setPageIndex(0); setSearchTerm(""); setStatusFilter(""); setFromDate(""); setToDate(""); }}>Clear</Button>
        <Button variant="outline" size="sm" onClick={fetchOrders}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport} loading={exporting}>
          <Download className="h-3.5 w-3.5" />
          Export Excel
        </Button>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            {[1, 2, 3, 4, 5].map((item) => (
              <Skeleton key={item} className="h-14 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <DataTable
              columns={columns}
              data={salesOrders}
              manualPagination={{
                pageIndex,
                pageSize: pagination?.limit || 10,
                pageCount: pagination?.totalPages || 1,
                total: pagination?.total || 0,
                onPageChange: setPageIndex,
              }}
            />
          </CardContent>
        </Card>
      )}

      <Dialog open={viewModal.open} onOpenChange={(open) => !open && setViewModal({ open: false, order: null })}>
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Sales Order Details
            </DialogTitle>
          </DialogHeader>
          {viewLoading ? (
            <div className="flex justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-green-600" />
            </div>
          ) : viewModal.order ? (
            <SalesOrderDetails order={viewModal.order} />
          ) : null}
          <div className="flex justify-end gap-2">
            {viewModal.order?.status === "APPROVED" && (
              <>
                <Button
                  variant="outline"
                  className="gap-2 text-amber-700"
                  onClick={() => handlePreviewPdf(viewModal.order!)}
                  loading={pdfLoading}
                >
                  <FileText className="h-4 w-4" />
                  Preview PDF
                </Button>
                <Button
                  variant="outline"
                  className="gap-2 text-green-700"
                  onClick={() => handleDownloadPdf(viewModal.order!)}
                  loading={downloadLoading}
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </Button>
              </>
            )}
            <Button variant="outline" onClick={() => setViewModal({ open: false, order: null })}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={pdfPreview.open} onOpenChange={(open) => !open && closePdfPreview()}>
        <DialogContent className="flex h-[90vh] w-[95vw] max-w-5xl flex-col p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-600" />
              {pdfPreview.order?.soNo ? `${pdfPreview.order.soNo} PDF` : "Sales Order PDF"}
            </DialogTitle>
          </DialogHeader>
          <div className="relative flex-1 bg-gray-100">
            {pdfPreview.objectUrl ? (
              <iframe
                src={`${pdfPreview.objectUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                title="Sales Order PDF"
                className="h-full w-full"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-green-600" />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t px-6 py-4">
            <Button variant="outline" onClick={closePdfPreview}>
              Close
            </Button>
            <Button onClick={() => handleDownloadPdf()} loading={downloadLoading} className="gap-2">
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ToastContainer />
    </div>
  );
}

function SalesOrderDetails({ order }: { order: SalesOrder }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 md:grid-cols-4">
        <Info label="SO No" value={order.soNo} mono />
        <Info label="Type" value={orderTypeLabel(order.orderType)} />
        <Info label="Status" value={order.status} />
        <Info label="SO Date" value={formatDateTime(order.soDate)} />
        <Info label="Taxable" value={formatCurrency(Number(order.subtotalAmount || 0))} />
        <Info label="CGST" value={formatCurrency(Number(order.cgstAmount || 0))} />
        <Info label="SGST" value={formatCurrency(Number(order.sgstAmount || 0))} />
        <Info label="IGST" value={formatCurrency(Number(order.igstAmount || 0))} />
        <Info
          label="Grand Total"
          value={formatCurrency(Number(order.grandTotal || order.subtotalAmount || 0))}
        />
        <Info label="Customer" value={order.agency?.name || "-"} />
        <Info label="Branch" value={order.branch?.name || "-"} />
        <Info label="Created By" value={order.createdBy?.name || "-"} />
        <Info label="Approved By" value={order.approvedBy?.name || "-"} />
        <Info label="Created At" value={formatDateTime(order.createdAt)} />
        <Info label="Approved At" value={order.approvedAt ? formatDateTime(order.approvedAt) : "-"} />
      </div>

      {order.advanceSummary && (
        <AdvanceSummaryCard summary={order.advanceSummary} kind="sale" />
      )}

      {isAssetOrder(order.orderType) ? (
        <SavedAssetLines items={order.items} priceKey="sellingPrice" />
      ) : (
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr className="border-b border-gray-200">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Product</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Qty</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Unit</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Selling Price</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">GST %</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium">{item.product?.name || "-"}</td>
                <td className="px-4 py-3 text-right">{Number(item.quantity || 0).toLocaleString("en-IN")}</td>
                <td className="px-4 py-3">{item.unit}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(Number(item.sellingPrice || 0))}</td>
                <td className="px-4 py-3 text-right">{Number(item.gstPercent || 0).toFixed(2)}</td>
                <td className="px-4 py-3 text-right font-semibold text-green-700">
                  {formatCurrency(Number(item.totalAmount || Number(item.quantity || 0) * Number(item.sellingPrice || 0)))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {order.sales && order.sales.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <p className="border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs font-semibold uppercase text-gray-500">
            Linked Sales
          </p>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="border-b border-gray-200">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Invoice No</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Date</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Amount</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {order.sales.map((sale) => (
                <tr key={sale.id}>
                  <td className="px-4 py-3 font-mono">{sale.invoiceNo}</td>
                  <td className="px-4 py-3">{sale.invoiceDate ? formatDateTime(sale.invoiceDate) : "-"}</td>
                  <td className="px-4 py-3 text-right font-semibold text-green-700">
                    {formatCurrency(Number(sale.grandTotal || 0))}
                  </td>
                  <td className="px-4 py-3">{sale.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {order.remarks && (
        <div className="rounded-lg border border-gray-200 p-4">
          <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Remarks</p>
          <p className="text-sm text-gray-700">{order.remarks}</p>
        </div>
      )}

      {order.rejectionRemarks && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="mb-1 text-xs font-semibold uppercase text-red-600">Rejection Remarks</p>
          <p className="text-sm text-red-700">{order.rejectionRemarks}</p>
        </div>
      )}
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-gray-500">{label}</p>
      <p className={`mt-1 font-medium text-gray-900 ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}
