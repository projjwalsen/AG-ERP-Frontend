"use client";
import { useDensityFieldError } from "@/lib/use-density-field-error";
import { densityError } from "@/lib/form-validation";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  RefreshCcw,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Factory,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { distillationApi } from "@/app/services/distillation.service";
import { productApi } from "@/app/services/product.service";
import { journalCategoryApi } from "@/app/services/journal.service";
import { JournalCategory } from "@/app/types/journal";
import { formatDateTime } from "@/lib/utils";
import {
  Distillation,
  DistillationStatus,
  WastagePayloadLine,
  formatCountdown,
  remainingMs,
} from "@/app/types/distillation";
import { Product, ProductUnit } from "@/app/types/product";
import { productAssignedToBranch } from "@/components/branch-picker";

function StatusBadge({ status }: { status: DistillationStatus | string }) {
  const config: Record<
    string,
    { variant: "default" | "success" | "warning" | "error" | "secondary" | "info" | "outline"; label: string }
  > = {
    PROCESSING: { variant: "info", label: "Processing" },
    AWAITING_APPROVAL: { variant: "warning", label: "Awaiting approval" },
    TERMINATED: { variant: "secondary", label: "Terminated" },
    APPROVED: { variant: "success", label: "Approved" },
    REJECTED: { variant: "error", label: "Rejected" },
  };
  const c = config[status] || { variant: "outline" as const, label: status };
  return (
    <Badge variant={c.variant} dot>
      {c.label}
    </Badge>
  );
}

function money(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function qtyText(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-medium text-gray-900">{value || "—"}</p>
    </div>
  );
}

function DistillationDetailModal({
  distillation,
  onClose,
}: {
  distillation: Distillation | null;
  onClose: () => void;
}) {
  if (!distillation) return null;
  const materialCost = (distillation.inputs || []).reduce(
    (sum, line) => sum + Number(line.totalCost || 0),
    0
  );
  const overheadCost = (distillation.overheads || []).reduce(
    (sum, line) => sum + Number(line.cost || 0),
    0
  );
  const totalCost = materialCost + overheadCost;
  const outputQty = Number(distillation.outputQuantity) || 0;
  const unitCost = outputQty > 0 ? totalCost / outputQty : 0;
  const basePrice = Number(distillation.basePrice) || 0;
  const hasOutput = outputQty > 0;
  const profitPerUnit = hasOutput ? basePrice - unitCost : 0;
  const profitAmount = profitPerUnit * outputQty;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <CardContent className="pt-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {distillation.outputProductName}
              </h3>
              <p className="text-sm text-gray-500">
                {distillation.branch?.name || distillation.branchId}
                {distillation.outputProduct?.sku ? ` · ${distillation.outputProduct.sku}` : ""}
              </p>
            </div>
            <StatusBadge status={distillation.status} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <DetailField label="Processing time" value={`${distillation.processingMinutes} min`} />
            <DetailField label="Started" value={formatDateTime(distillation.startedAt)} />
            <DetailField label="Ends" value={formatDateTime(distillation.endsAt)} />
            <DetailField
              label="Approved"
              value={distillation.approvedAt ? formatDateTime(distillation.approvedAt) : "—"}
            />
            <DetailField label="Created by" value={distillation.createdBy?.name} />
            <DetailField label="Approved by" value={distillation.approvedBy?.name} />
            <DetailField
              label="Output quantity"
              value={
                hasOutput
                  ? `${qtyText(outputQty)} ${distillation.outputUnit || "KG"}`
                  : "—"
              }
            />
            <DetailField
              label="Output batch"
              value={distillation.outputBatchNo || "—"}
            />
            <DetailField
              label="Density"
              value={
                distillation.outputDensity != null
                  ? Number(distillation.outputDensity).toFixed(4)
                  : "—"
              }
            />
            <DetailField
              label="Base price"
              value={distillation.basePrice != null ? money(basePrice) : "—"}
            />
            <div className="md:col-span-2">
              <DetailField label="Remarks" value={distillation.remarks || "—"} />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-gray-900">Materials</p>
            {(distillation.inputs || []).length === 0 ? (
              <p className="text-sm text-gray-500">No materials recorded.</p>
            ) : (
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Product</th>
                      <th className="text-left px-3 py-2 font-medium">Batch</th>
                      <th className="text-right px-3 py-2 font-medium">Purchase price</th>
                      <th className="text-right px-3 py-2 font-medium">Quantity</th>
                      <th className="text-right px-3 py-2 font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {distillation.inputs?.map((line) => (
                      <tr key={line.id} className="border-t">
                        <td className="px-3 py-2">
                          <p>{line.productName || line.product?.name || "—"}</p>
                          {line.product?.sku && (
                            <p className="text-xs text-gray-500 font-mono">{line.product.sku}</p>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {line.batchNo || line.batch?.batchNo || "—"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {money(Number(line.batch?.purchasePrice ?? line.unitCost) || 0)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {qtyText(Number(line.quantity) || 0)} {line.unit}
                        </td>
                        <td className="px-3 py-2 text-right">{money(Number(line.totalCost) || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-gray-900">Wastage</p>
            {(distillation.wastages || []).length === 0 ? (
              <p className="text-sm text-gray-500">No wastage recorded.</p>
            ) : (
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Product</th>
                      <th className="text-left px-3 py-2 font-medium">Batch</th>
                      <th className="text-right px-3 py-2 font-medium">Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {distillation.wastages?.map((line, index) => (
                      <tr key={line.id || index} className="border-t">
                        <td className="px-3 py-2">
                          {line.productName || line.product?.name || line.newProductName || "—"}
                          {(line.product?.sku || line.newProductSku) && (
                            <span className="block text-xs text-gray-500 font-mono">
                              {line.product?.sku || line.newProductSku}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono">{line.batchNo || "—"}</td>
                        <td className="px-3 py-2 text-right">
                          {qtyText(Number(line.quantity) || 0)} {line.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-gray-900">Overhead expenses</p>
            {(distillation.overheads || []).length === 0 ? (
              <p className="text-sm text-gray-500">No overhead expenses.</p>
            ) : (
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Ledger</th>
                      <th className="text-left px-3 py-2 font-medium">Journal</th>
                      <th className="text-right px-3 py-2 font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {distillation.overheads?.map((line, index) => (
                      <tr key={line.id || index} className="border-t">
                        <td className="px-3 py-2">{line.description || "—"}</td>
                        <td className="px-3 py-2 font-mono text-xs">
                          {line.journalId ? "Approved" : "—"}
                        </td>
                        <td className="px-3 py-2 text-right">{money(Number(line.cost) || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="border rounded-lg p-3 bg-gray-50 grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            <DetailField label="Material cost" value={money(materialCost)} />
            <DetailField label="Overhead" value={money(overheadCost)} />
            <DetailField label="Total cost" value={money(totalCost)} />
            <DetailField label="Unit cost" value={hasOutput ? money(unitCost) : "—"} />
            <DetailField label="Profit / unit" value={hasOutput ? money(profitPerUnit) : "—"} />
            <DetailField label="Profit amount" value={hasOutput ? money(profitAmount) : "—"} />
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Countdown({ endsAt, status }: { endsAt: string; status: string }) {
  const [left, setLeft] = React.useState(() => remainingMs(endsAt));
  React.useEffect(() => {
    if (status !== "PROCESSING") return;
    const id = window.setInterval(() => setLeft(remainingMs(endsAt)), 1000);
    return () => window.clearInterval(id);
  }, [endsAt, status]);
  if (status !== "PROCESSING") return <span className="text-xs text-gray-500">—</span>;
  if (left <= 0) return <span className="text-amber-700 font-medium text-sm">Ready</span>;
  return (
    <span className="font-mono text-sm text-blue-700 inline-flex items-center gap-1">
      <Clock className="h-3.5 w-3.5" />
      {formatCountdown(left)}
    </span>
  );
}

type WastageDraft = {
  id: string;
  mode: "existing" | "new";
  productId: string;
  newProductName: string;
  newProductSku: string;
  quantity: string;
  unit: ProductUnit;
};

function emptyWastage(): WastageDraft {
  return {
    id: `w-${Math.random().toString(36).slice(2, 8)}`,
    mode: "existing",
    productId: "",
    newProductName: "",
    newProductSku: "",
    quantity: "",
    unit: "KG",
  };
}

function toWastagePayload(rows: WastageDraft[]): WastagePayloadLine[] {
  return rows.map((row) => ({
    productId: row.mode === "existing" ? row.productId : undefined,
    isNewProduct: row.mode === "new",
    newProductName: row.mode === "new" ? row.newProductName : undefined,
    newProductSku: row.mode === "new" ? row.newProductSku || undefined : undefined,
    quantity: Number(row.quantity) || 0,
    unit: row.unit,
  }));
}

function WastageEditor({
  rows,
  setRows,
  products,
}: {
  rows: WastageDraft[];
  setRows: React.Dispatch<React.SetStateAction<WastageDraft[]>>;
  products: Product[];
}) {
  const wastageProducts = products.filter(
    (p) => p.isActive !== false && String(p.usageType || "").toUpperCase() === "WASTAGE"
  );
  const productOptions = wastageProducts.map<DataSelectOption>((p) => ({
    value: p.id,
    label: `${p.name}${p.sku ? ` (${p.sku})` : ""}`,
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Wastage products</Label>
        <Button type="button" variant="outline" size="sm" onClick={() => setRows((r) => [...r, emptyWastage()])}>
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add
        </Button>
      </div>
      {rows.map((row, idx) => (
        <div key={row.id} className="border rounded-lg p-3 space-y-2 bg-gray-50">
          <div className="flex gap-2">
            <select
              value={row.mode}
              onChange={(e) =>
                setRows((all) =>
                  all.map((x, i) =>
                    i === idx ? { ...x, mode: e.target.value as "existing" | "new" } : x
                  )
                )
              }
              className="h-9 border rounded-md px-2 text-sm bg-white"
            >
              <option value="existing">Scrap Product</option>
              <option value="new">Create new scrap product</option>
            </select>
            {rows.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600"
                onClick={() => setRows((all) => all.filter((_, i) => i !== idx))}
              >
                Remove
              </Button>
            )}
          </div>
          {row.mode === "existing" ? (
            <DataSelect
              value={row.productId}
              onChange={(v) =>
                setRows((all) => all.map((x, i) => (i === idx ? { ...x, productId: v } : x)))
              }
              options={productOptions}
              openBelow
              placeholder={
                wastageProducts.length === 0
                  ? "No wastage products in Product Management"
                  : "Select wastage product"
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <Input
                placeholder="New product name"
                value={row.newProductName}
                onChange={(e) =>
                  setRows((all) =>
                    all.map((x, i) => (i === idx ? { ...x, newProductName: e.target.value } : x))
                  )
                }
              />
              <Input
                placeholder="SKU (optional)"
                value={row.newProductSku}
                onChange={(e) =>
                  setRows((all) =>
                    all.map((x, i) => (i === idx ? { ...x, newProductSku: e.target.value } : x))
                  )
                }
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min="0"
              step="0.001"
              placeholder="Quantity"
              value={row.quantity}
              onChange={(e) =>
                setRows((all) =>
                  all.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                )
              }
            />
            <select
              value={row.unit}
              onChange={(e) =>
                setRows((all) =>
                  all.map((x, i) =>
                    i === idx ? { ...x, unit: e.target.value as ProductUnit } : x
                  )
                )
              }
              className="h-10 border rounded-md px-2 text-sm bg-white"
            >
              <option value="KG">KG</option>
              <option value="LTR">LTR</option>
              <option value="MT">MT</option>
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DistillationPanel({
  canWrite,
  canApprove,
  onToast,
}: {
  canWrite: boolean;
  canApprove: boolean;
  onToast: (message: string, type?: "success" | "error" | "info") => void;
}) {
  const router = useRouter();
  const [rows, setRows] = React.useState<Distillation[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<DistillationStatus | "">("");
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [terminating, setTerminating] = React.useState<Distillation | null>(null);
  const [rejecting, setRejecting] = React.useState<Distillation | null>(null);
  const [approving, setApproving] = React.useState<Distillation | null>(null);
  const [viewing, setViewing] = React.useState<Distillation | null>(null);
  const [wastages, setWastages] = React.useState<WastageDraft[]>([emptyWastage()]);
  const [remarks, setRemarks] = React.useState("");

  const [expenseLedgers, setExpenseLedgers] = React.useState<JournalCategory[]>([]);
  const [newLedgerName, setNewLedgerName] = React.useState("");
  const [creatingLedger, setCreatingLedger] = React.useState(false);
  const [approveForm, setApproveForm] = React.useState({
    outputProductName: "",
    outputQuantity: "",
    outputUnit: "KG" as ProductUnit,
    outputDensity: "",
    basePrice: "",
    sku: "",
    overheads: [{ id: "oh-1", categoryId: "", cost: "" }],
  });

  const densityField = useDensityFieldError(approveForm.outputDensity);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, allRes, activeRes, expenseRes] = await Promise.all([
        distillationApi.list(),
        productApi.getAll({ page: 1, limit: 1000 }).catch(() => ({ success: false, data: undefined })),
        productApi.getActive().catch(() => ({ success: false, data: undefined })),
        journalCategoryApi.listExpense().catch(() => ({ success: false, data: undefined })),
      ]);
      if (dRes.success && dRes.data?.distillations) {
        setRows(dRes.data.distillations);
      } else {
        setRows([]);
        if (dRes.message) onToast(dRes.message, "error");
      }
      const listed = allRes.success && allRes.data?.products ? allRes.data.products : [];
      const active = activeRes.success && activeRes.data?.products ? activeRes.data.products : [];
      setProducts(listed.length > 0 ? listed : active);
      if (expenseRes.success && expenseRes.data?.categories) {
        setExpenseLedgers(expenseRes.data.categories);
      }
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to load distillations", "error");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    const hasProcessing = rows.some((r) => r.status === "PROCESSING");
    if (!hasProcessing) return;
    const id = window.setInterval(() => {
      load();
    }, 15000);
    return () => window.clearInterval(id);
  }, [rows, load]);

  const openTerminate = (d: Distillation) => {
    setTerminating(d);
    setWastages([emptyWastage()]);
    setRemarks("");
  };
  const openReject = (d: Distillation) => {
    setRejecting(d);
    setWastages([emptyWastage()]);
    setRemarks("");
  };
  const openApprove = (d: Distillation) => {
    setApproving(d);
    setWastages([emptyWastage()]);
    setRemarks("");
    setApproveForm({
      outputProductName: d.outputProductName,
      outputQuantity: "",
      outputUnit: d.outputUnit || "KG",
      outputDensity: d.outputDensity != null ? String(d.outputDensity) : "",
      basePrice: d.outputProduct?.sellPricePerUnit
        ? String(d.outputProduct.sellPricePerUnit)
        : "",
      sku: "",
      overheads: [{ id: "oh-1", categoryId: "", cost: "" }],
    });
  };

  const handleTerminate = async () => {
    if (!terminating) return;
    setSubmitting(true);
    try {
      const res = await distillationApi.terminate(terminating.id, {
        wastages: toWastagePayload(wastages),
        remarks: remarks || undefined,
      });
      if (res.success) {
        onToast("Distillation terminated", "success");
        setTerminating(null);
        await load();
      } else {
        onToast(res.message || "Terminate failed", "error");
      }
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Terminate failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!rejecting) return;
    setSubmitting(true);
    try {
      const res = await distillationApi.reject(rejecting.id, {
        wastages: toWastagePayload(wastages),
        remarks: remarks || undefined,
      });
      if (res.success) {
        onToast("Distillation rejected", "success");
        setRejecting(null);
        await load();
      } else {
        onToast(res.message || "Reject failed", "error");
      }
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Reject failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateExpenseLedger = async () => {
    const name = newLedgerName.trim();
    if (!name) {
      onToast("Enter a ledger name", "error");
      return;
    }
    setCreatingLedger(true);
    try {
      const res = await journalCategoryApi.createExpenseLedger(name);
      const category = res.data?.category;
      if (!res.success || !category) {
        onToast(res.message || "Could not create ledger", "error");
        return;
      }
      setExpenseLedgers((current) =>
        [...current.filter((row) => row.id !== category.id), category].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setApproveForm((form) => {
        const emptyIndex = form.overheads.findIndex((line) => !line.categoryId);
        const index = emptyIndex >= 0 ? emptyIndex : form.overheads.length - 1;
        return {
          ...form,
          overheads: form.overheads.map((line, i) =>
            i === index ? { ...line, categoryId: category.id } : line
          ),
        };
      });
      setNewLedgerName("");
      onToast(`${category.name} added under Direct Expenses`, "success");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not create ledger", "error");
    } finally {
      setCreatingLedger(false);
    }
  };

  const filteredRows = React.useMemo(() => {
    if (!statusFilter) return rows;
    return rows.filter((row) => row.status === statusFilter);
  }, [rows, statusFilter]);

  const handleApprove = async () => {
    if (!approving) return;
    const error = densityError(approveForm.outputDensity);
    if (error) { onToast(error, "error"); return; }
    setSubmitting(true);
    try {
      const res = await distillationApi.approve(approving.id, {
        outputProductName: approveForm.outputProductName,
        outputQuantity: Number(approveForm.outputQuantity) || 0,
        outputUnit: approveForm.outputUnit,
        outputDensity: approveForm.outputDensity
          ? Number(approveForm.outputDensity)
          : undefined,
        basePrice: Number(approveForm.basePrice) || 0,
        sku: approving.outputProductId ? undefined : approveForm.sku || undefined,
        wastages: toWastagePayload(wastages),
        overheads: approveForm.overheads
          .filter((o) => o.categoryId && Number(o.cost) > 0)
          .map((o) => ({
            categoryId: o.categoryId,
            description: expenseLedgers.find((ledger) => ledger.id === o.categoryId)?.name,
            cost: Number(o.cost) || 0,
          })),
        remarks: remarks || undefined,
      });
      if (res.success) {
        onToast("Distillation approved — product & inventory updated", "success");
        setApproving(null);
        await load();
      } else {
        densityField.report(res.message);
        onToast(res.message || "Approve failed", "error");
      }
    } catch (err: unknown) {
      densityField.report(err);
      onToast(err instanceof Error ? err.message : "Approve failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          Start a distillation, then approve it from pending. Inventory is deducted only after approval.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCcw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={() => router.push("/manufacturing/distillations/new")}>
              <Plus className="h-4 w-4 mr-2" />
              Create Distillation
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter((e.target.value || "") as DistillationStatus | "")
              }
              className="h-10 border border-gray-200 rounded-md px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">All statuses</option>
              <option value="PROCESSING">Processing</option>
              <option value="AWAITING_APPROVAL">Awaiting approval</option>
              <option value="TERMINATED">Terminated</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Factory className="h-10 w-10 mx-auto text-gray-300 mb-3" />
              <p className="text-sm">No distillations yet</p>
              {canWrite && (
                <Button
                  className="mt-4"
                  onClick={() => router.push("/manufacturing/distillations/new")}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Distillation
                </Button>
              )}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Factory className="h-10 w-10 mx-auto text-gray-300 mb-3" />
              <p className="text-sm">No distillations match this status</p>
            </div>
          ) : (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Output name</th>
                    <th className="text-left px-3 py-2 font-medium">Branch</th>
                    <th className="text-left px-3 py-2 font-medium">Materials</th>
                    <th className="text-left px-3 py-2 font-medium">Countdown</th>
                    <th className="text-left px-3 py-2 font-medium">Status</th>
                    <th className="text-left px-3 py-2 font-medium">Started</th>
                    <th className="text-right px-3 py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((d) => (
                    <tr key={d.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium text-gray-900">{d.outputProductName}</td>
                      <td className="px-3 py-2 text-gray-700">{d.branch?.name || d.branchId}</td>
                      <td className="px-3 py-2 text-gray-700">{d.inputs?.length || 0} lines</td>
                      <td className="px-3 py-2">
                        <Countdown endsAt={d.endsAt} status={d.status} />
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-600">
                        {formatDateTime(d.startedAt)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewing(d)}
                            title="View details"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          {canWrite && d.status === "PROCESSING" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-amber-700"
                              onClick={() => openTerminate(d)}
                              title="Terminate"
                            >
                              <Ban className="h-4 w-4" />
                            </Button>
                          )}
                          {canApprove && d.status === "AWAITING_APPROVAL" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-green-700"
                                onClick={() => openApprove(d)}
                                title="Approve"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                          )}
                          {canWrite && d.status === "AWAITING_APPROVAL" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-amber-700"
                                onClick={() => openTerminate(d)}
                                title="Terminate"
                              >
                                <Ban className="h-4 w-4" />
                              </Button>
                          )}
                          {canApprove && d.status === "AWAITING_APPROVAL" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600"
                                onClick={() => openReject(d)}
                                title="Reject"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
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

      <DistillationDetailModal distillation={viewing} onClose={() => setViewing(null)} />

      {(terminating || rejecting) && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-full">
                  <AlertTriangle className="h-6 w-6 text-amber-700" />
                </div>
                <h3 className="text-lg font-semibold">
                  {terminating ? "Terminate distillation" : "Reject distillation"}
                </h3>
              </div>
              <p className="text-sm text-gray-600">
                {rejecting
                  ? "Rejecting leaves inventory unchanged."
                  : "Record wastage only when input stock was already deducted."}
              </p>
              {terminating && terminating.inputsDeducted !== false && (
                <WastageEditor
                  rows={wastages}
                  setRows={setWastages}
                  products={products.filter((p) => productAssignedToBranch(p, terminating.branchId))}
                />
              )}
              <div className="space-y-2">
                <Label>Remarks</Label>
                <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setTerminating(null);
                    setRejecting(null);
                  }}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  className={terminating ? "bg-amber-600 hover:bg-amber-700 text-white" : "bg-red-600 hover:bg-red-700 text-white"}
                  loading={submitting}
                  onClick={terminating ? handleTerminate : handleReject}
                >
                  {terminating ? "Terminate" : "Reject"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {approving && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardContent className="pt-6 space-y-4">
              <h3 className="text-lg font-semibold">Approve distillation</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2 md:col-span-2">
                  <Label>Output product name</Label>
                  <Input
                    value={approveForm.outputProductName}
                    onChange={(e) =>
                      setApproveForm((f) => ({ ...f, outputProductName: e.target.value }))
                    }
                  />
                </div>
                {!approving.outputProductId && (
                  <div className="space-y-2">
                    <Label>SKU (optional)</Label>
                    <Input
                      value={approveForm.sku}
                      onChange={(e) => setApproveForm((f) => ({ ...f, sku: e.target.value }))}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Output quantity</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    value={approveForm.outputQuantity}
                    onChange={(e) =>
                      setApproveForm((f) => ({ ...f, outputQuantity: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Output unit *</Label>
                  <select
                    value={approveForm.outputUnit}
                    onChange={(e) =>
                      setApproveForm((f) => ({ ...f, outputUnit: e.target.value as ProductUnit }))
                    }
                    className="w-full h-10 border rounded-md px-2 text-sm bg-white"
                  >
                    <option value="KG">KG</option>
                    <option value="LTR">LTR</option>
                    <option value="MT">MT</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Density</Label>
                  <Input
                    density
                    error={densityField.error}
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={approveForm.outputDensity}
                    onChange={(e) =>
                      setApproveForm((f) => ({ ...f, outputDensity: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Base price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={approveForm.basePrice}
                    onChange={(e) =>
                      setApproveForm((f) => ({ ...f, basePrice: e.target.value }))
                    }
                  />
                </div>
              </div>

              <WastageEditor
                rows={wastages}
                setRows={setWastages}
                products={products.filter((p) => productAssignedToBranch(p, approving?.branchId))}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Overhead expenses</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setApproveForm((f) => ({
                        ...f,
                        overheads: [
                          ...f.overheads,
                          { id: `oh-${Date.now()}`, categoryId: "", cost: "" },
                        ],
                      }))
                    }
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="New ledger under Direct Expenses"
                    value={newLedgerName}
                    onChange={(e) => setNewLedgerName(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={creatingLedger}
                    onClick={handleCreateExpenseLedger}
                  >
                    Create ledger
                  </Button>
                </div>
                {approveForm.overheads.map((oh, idx) => (
                  <div key={oh.id} className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <select
                      className="md:col-span-2 h-10 border rounded-md px-2 text-sm bg-white"
                      value={oh.categoryId}
                      onChange={(e) =>
                        setApproveForm((f) => ({
                          ...f,
                          overheads: f.overheads.map((x, i) =>
                            i === idx ? { ...x, categoryId: e.target.value } : x
                          ),
                        }))
                      }
                    >
                      <option value="">Select direct expense ledger</option>
                      {expenseLedgers.map((ledger) => (
                        <option key={ledger.id} value={ledger.id}>
                          {ledger.name}
                          {ledger.journalHead?.name ? ` (${ledger.journalHead.name})` : ""}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cost"
                      value={oh.cost}
                      onChange={(e) =>
                        setApproveForm((f) => ({
                          ...f,
                          overheads: f.overheads.map((x, i) =>
                            i === idx ? { ...x, cost: e.target.value } : x
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>

              {(() => {
                const materialCost = (approving.inputs || []).reduce(
                  (sum, line) => sum + Number(line.totalCost || 0),
                  0
                );
                const overheadCost = approveForm.overheads.reduce(
                  (sum, line) => sum + (Number(line.cost) || 0),
                  0
                );
                const totalCost = materialCost + overheadCost;
                const qty = Number(approveForm.outputQuantity) || 0;
                const unitCost = qty > 0 ? totalCost / qty : 0;
                const basePrice = Number(approveForm.basePrice) || 0;
                const profitPerUnit = basePrice - unitCost;
                const profitAmount = profitPerUnit * qty;
                const money = (value: number) =>
                  value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return (
                  <div className="border rounded-lg p-3 bg-gray-50 grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">Material cost</p>
                      <p className="font-medium">{money(materialCost)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Overhead</p>
                      <p className="font-medium">{money(overheadCost)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Total cost</p>
                      <p className="font-medium">{money(totalCost)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Unit cost</p>
                      <p className="font-medium">{money(unitCost)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Profit / unit</p>
                      <p className="font-medium">{money(profitPerUnit)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Profit amount</p>
                      <p className="font-medium">{money(profitAmount)}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-2">
                <Label>Remarks</Label>
                <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setApproving(null)} disabled={submitting}>
                  Cancel
                </Button>
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white"
                  loading={submitting}
                  disabled={Boolean(densityError(approveForm.outputDensity))}
                  onClick={handleApprove}
                >
                  Approve
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
