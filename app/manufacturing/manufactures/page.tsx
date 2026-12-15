"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Factory,
  Plus,
  RefreshCcw,
  Eye,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  AlertTriangle,
  Layers,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/layout";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission, usePermissions } from "@/lib/usePermissions";
import { manufacturingApi } from "@/app/services/manufacturing.service";
import { branchApi } from "@/app/services/branch.service";
import { formatDateTime, formatCurrency } from "@/lib/utils";
import {
  ProductManufacture,
  ProductManufactureStatus,
  toFiniteNumber,
} from "@/app/types/manufacturing";
import { Branch } from "@/app/types/branch";

function ManufactureStatusBadge({ status }: { status: ProductManufactureStatus | string }) {
  const config: Record<
    string,
    {
      variant: "default" | "success" | "warning" | "error" | "secondary" | "info" | "purple" | "outline";
      icon: React.ElementType;
      label: string;
    }
  > = {
    DRAFT: { variant: "outline", icon: Clock, label: "Draft" },
    APPROVED: { variant: "success", icon: CheckCircle2, label: "Approved" },
    REJECTED: { variant: "error", icon: XCircle, label: "Rejected" },
  };
  const c = config[status] || { variant: "outline" as const, icon: Clock, label: status };
  const Icon = c.icon;
  return (
    <Badge variant={c.variant} dot>
      <Icon className="h-3 w-3 mr-1" />
      {c.label}
    </Badge>
  );
}

function compositionLines(m: ProductManufacture) {
  if (m.items && m.items.length > 0) return m.items;
  if (m.consumptions && m.consumptions.length > 0) {
    return m.consumptions.map((c) => ({
      id: c.id,
      productId: c.productId,
      batchId: c.batchId,
      quantity: c.quantity,
      unit: c.unit,
      density: c.density,
      unitCost: c.unitCost,
      totalCost: c.totalCost,
      productName: c.productName || c.product?.name,
      batchNo: c.batchNo || c.batch?.batchNo,
      product: c.product,
      batch: c.batch,
    }));
  }
  return [];
}

function ManufactureDetailModal({
  open,
  manufacture,
  branchName,
  onClose,
}: {
  open: boolean;
  manufacture: ProductManufacture | null;
  branchName: string;
  onClose: () => void;
}) {
  if (!open || !manufacture) return null;
  const lines = compositionLines(manufacture);
  const overhead = Number(manufacture.overheadCost) || 0;
  const rm =
    Number(manufacture.rmCost ?? manufacture.rawMaterialCost) ||
    Math.max(0, (manufacture.totalManufacturingCost || 0) - overhead);

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Blending — {manufacture.outputBatchNo || "Draft"}
              </h3>
              <p className="text-sm text-gray-500">
                {manufacture.outputProduct?.name || "—"} · {branchName}
              </p>
            </div>
            <ManufactureStatusBadge status={manufacture.status} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-500 uppercase">Type</p>
              <p className="font-medium text-gray-900">{manufacture.type || "BLENDING"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Output Qty</p>
              <p className="font-medium text-gray-900">
                {toFiniteNumber(manufacture.outputQuantity)} {manufacture.outputUnit}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Output density</p>
              <p className="font-medium text-gray-900 font-mono">
                {manufacture.outputDensity != null
                  ? toFiniteNumber(manufacture.outputDensity).toFixed(4)
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Created</p>
              <p className="text-gray-900">{formatDateTime(manufacture.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">RM cost</p>
              <p className="font-medium text-gray-900">{formatCurrency(rm)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Overhead</p>
              <p className="font-medium text-gray-900">{formatCurrency(overhead)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Total cost</p>
              <p className="font-medium text-gray-900">
                {formatCurrency(manufacture.totalManufacturingCost || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Unit cost</p>
              <p className="font-medium text-gray-900">
                {formatCurrency(manufacture.unitManufacturingCost || 0)} /{" "}
                {manufacture.outputUnit}
              </p>
            </div>
          </div>

          {manufacture.remarks && (
            <div>
              <p className="text-xs text-gray-500 uppercase">Remarks</p>
              <p className="text-sm text-gray-900 whitespace-pre-line">{manufacture.remarks}</p>
            </div>
          )}

          {lines.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-900 mb-2 flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-500" />
                Composition
              </p>
              <div className="border border-gray-200 rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-2 py-1.5 font-medium">Product</th>
                      <th className="text-left px-2 py-1.5 font-medium">Batch</th>
                      <th className="text-right px-2 py-1.5 font-medium">Qty</th>
                      <th className="text-right px-2 py-1.5 font-medium">Density</th>
                      <th className="text-right px-2 py-1.5 font-medium">Unit cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={line.id || `${line.productId}-${line.batchId}-${idx}`} className="border-t border-gray-100">
                        <td className="px-2 py-1.5 text-gray-900">
                          {line.productName || line.product?.name || line.productId}
                        </td>
                        <td className="px-2 py-1.5 font-mono text-gray-600">
                          {line.batchNo || line.batch?.batchNo || line.batchId}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {toFiniteNumber(line.quantity)} {line.unit}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {line.density != null ? toFiniteNumber(line.density) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {line.unitCost != null ? formatCurrency(line.unitCost) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {manufacture.status === "APPROVED" && manufacture.voucher && (
            <div className="bg-green-50 border border-green-200 rounded-md p-3 text-sm space-y-1">
              <p className="font-medium text-green-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Voucher created
              </p>
              <p className="text-green-800">
                Voucher No:{" "}
                <span className="font-mono">{manufacture.voucher.voucherNo}</span>
              </p>
              <p className="text-green-800">Type: {manufacture.voucher.voucherType}</p>
            </div>
          )}

          {manufacture.status === "DRAFT" && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
              <AlertTriangle className="h-3.5 w-3.5 inline -mt-0.5 mr-1" />
              Draft documents do not change inventory or accounting until approved.
            </p>
          )}

          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ApproveModal({
  open,
  manufacture,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  manufacture: ProductManufacture | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open || !manufacture) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full">
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-full">
              <ShieldCheck className="h-6 w-6 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Approve Blending</h3>
          </div>
          <p className="text-sm text-gray-600">
            Approving will consume selected batches, create output batch{" "}
            <span className="font-mono">{manufacture.outputBatchNo || "BLD-…"}</span>, update
            output density, and post inventory + journal.
          </p>
          <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
            <p>
              <span className="text-gray-500">Output: </span>
              <span className="font-medium">
                {toFiniteNumber(manufacture.outputQuantity)} {manufacture.outputUnit} of{" "}
                {manufacture.outputProduct?.name || "—"}
              </span>
            </p>
            <p>
              <span className="text-gray-500">Unit cost: </span>
              <span className="font-medium">
                {formatCurrency(manufacture.unitManufacturingCost || 0)}
              </span>
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              loading={loading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Yes, Approve
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RejectModal({
  open,
  manufacture,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  manufacture: ProductManufacture | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: (remarks: string) => void;
}) {
  const [remarks, setRemarks] = React.useState("");
  React.useEffect(() => {
    if (open) setRemarks("");
  }, [open, manufacture?.id]);
  if (!open || !manufacture) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-full">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Reject Blending</h3>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reject-remarks">Reason</Label>
            <Textarea
              id="reject-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              placeholder="Why is this blending rejected?"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
            <Button
              onClick={() => onConfirm(remarks.trim())}
              loading={loading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Yes, Reject
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ManufacturesPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { permissions } = useAppSelector((state) => state.auth);
  const { canView, canWrite } = usePermissions("PRODUCT");

  const [manufactures, setManufactures] = React.useState<ProductManufacture[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<ProductManufactureStatus | "">("");
  const [viewing, setViewing] = React.useState<ProductManufacture | null>(null);
  const [approving, setApproving] = React.useState<ProductManufacture | null>(null);
  const [rejecting, setRejecting] = React.useState<ProductManufacture | null>(null);

  const branchName = React.useCallback(
    (id: string, m?: ProductManufacture) =>
      m?.branch?.name || branches.find((b) => b.id === id)?.name || id,
    [branches]
  );

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [mfgRes, branchRes] = await Promise.all([
        manufacturingApi.listManufactures(
          statusFilter ? { status: statusFilter } : undefined
        ),
        branchApi.getActive().catch(() => ({ success: false, message: "", data: undefined })),
      ]);
      if (mfgRes.success && mfgRes.data?.manufactures) {
        setManufactures(mfgRes.data.manufactures);
      } else {
        setManufactures([]);
        if (mfgRes.message) addToast(mfgRes.message, "error");
      }
      if (branchRes.success && branchRes.data?.branches) {
        setBranches(branchRes.data.branches);
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to load blending documents", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast, statusFilter]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApprove = async () => {
    if (!approving) return;
    setSubmitting(true);
    try {
      const res = await manufacturingApi.approveManufacture(approving.id);
      if (res.success) {
        addToast(
          `Blending ${res.data?.manufacture?.outputBatchNo || ""} approved`,
          "success"
        );
        setApproving(null);
        await loadAll();
      } else {
        addToast(res.message || "Failed to approve blending", "error");
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to approve blending", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (remarks: string) => {
    if (!rejecting) return;
    setSubmitting(true);
    try {
      const res = await manufacturingApi.rejectManufacture(rejecting.id, { remarks });
      if (res.success) {
        addToast("Blending rejected", "success");
        setRejecting(null);
        await loadAll();
      } else {
        addToast(res.message || "Failed to reject blending", "error");
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to reject blending", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return manufactures;
    return manufactures.filter(
      (m) =>
        m.outputBatchNo?.toLowerCase().includes(q) ||
        m.outputProduct?.name?.toLowerCase().includes(q) ||
        m.outputProduct?.sku?.toLowerCase().includes(q) ||
        m.remarks?.toLowerCase().includes(q) ||
        m.id?.toLowerCase().includes(q)
    );
  }, [manufactures, search]);

  if (!canView && !hasModulePermission(permissions, "PRODUCT", "VIEW")) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            You do not have permission to view manufacturing documents.
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Button
        variant="ghost"
        className="gap-2 mb-4"
        onClick={() => router.push("/dashboard")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      <PageHeader
        title="Manufacturing"
        description="Blending drafts — create, approve, or reject composition runs"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={loadAll} disabled={loading}>
              <RefreshCcw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="outline"
                  onClick={() => router.push("/manufacturing/manufactures/pending")}
                  className="border-amber-300 text-amber-700 hover:bg-amber-50"
                >
                  <ShieldCheck className="h-4 w-4 mr-2" />
                  Pending Approvals
                </Button>
                <Button onClick={() => router.push("/manufacturing/manufactures/new")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Blending
                </Button>
              </>
            )}
          </div>
        }
      />

      <Card className="mt-4">
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by batch, product, SKU, or remarks"
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter((e.target.value || "") as ProductManufactureStatus | "")
              }
              className="h-10 border border-gray-200 rounded-md px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Factory className="h-10 w-10 mx-auto text-gray-300 mb-3" />
              <p className="text-sm">No blending documents found</p>
              {canWrite && (
                <Button
                  className="mt-4"
                  onClick={() => router.push("/manufacturing/manufactures/new")}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Blending
                </Button>
              )}
            </div>
          ) : (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Batch</th>
                    <th className="text-left px-3 py-2 font-medium">Output</th>
                    <th className="text-left px-3 py-2 font-medium">Branch</th>
                    <th className="text-right px-3 py-2 font-medium">Qty</th>
                    <th className="text-right px-3 py-2 font-medium">Overhead</th>
                    <th className="text-right px-3 py-2 font-medium">Unit cost</th>
                    <th className="text-left px-3 py-2 font-medium">Status</th>
                    <th className="text-left px-3 py-2 font-medium">Created</th>
                    <th className="text-right px-3 py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-3 py-2 font-mono text-gray-900">
                        {m.outputBatchNo || "—"}
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-medium text-gray-900">
                          {m.outputProduct?.name || "—"}
                        </p>
                        <p className="text-xs text-gray-500 font-mono">
                          {m.outputProduct?.sku || "—"}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-gray-700">{branchName(m.branchId, m)}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-700">
                        {toFiniteNumber(m.outputQuantity)} {m.outputUnit}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-gray-700">
                        {formatCurrency(Number(m.overheadCost) || 0)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-gray-700">
                        {formatCurrency(m.unitManufacturingCost || 0)}
                      </td>
                      <td className="px-3 py-2">
                        <ManufactureStatusBadge status={m.status} />
                      </td>
                      <td className="px-3 py-2 text-gray-600 text-xs">
                        {formatDateTime(m.createdAt)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewing(m)}
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {canWrite && m.status === "DRAFT" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-green-700"
                                onClick={() => setApproving(m)}
                                title="Approve"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600"
                                onClick={() => setRejecting(m)}
                                title="Reject"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ManufactureDetailModal
        open={!!viewing}
        manufacture={viewing}
        branchName={viewing ? branchName(viewing.branchId, viewing) : ""}
        onClose={() => setViewing(null)}
      />
      <ApproveModal
        open={!!approving}
        manufacture={approving}
        loading={submitting}
        onCancel={() => setApproving(null)}
        onConfirm={handleApprove}
      />
      <RejectModal
        open={!!rejecting}
        manufacture={rejecting}
        loading={submitting}
        onCancel={() => setRejecting(null)}
        onConfirm={handleReject}
      />

      <ToastContainer />
    </div>
  );
}
