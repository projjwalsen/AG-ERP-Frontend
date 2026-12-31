"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, FlaskConical } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { PageHeader } from "@/components/layout";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { usePermissions } from "@/lib/usePermissions";
import { branchApi } from "@/app/services/branch.service";
import { productApi } from "@/app/services/product.service";
import { inventoryApi } from "@/app/services/inventory.service";
import { distillationApi } from "@/app/services/distillation.service";
import { Branch } from "@/app/types/branch";
import { Product, ProductUnit } from "@/app/types/product";
import { AvailableBatch } from "@/app/types/inventory";
import { formatDate } from "@/lib/utils";
import { productAssignedToBranch } from "@/components/branch-picker";

type MaterialRow = {
  id: string;
  productId: string;
  unit: ProductUnit;
  targetQty: string;
  batches: AvailableBatch[];
  qtyByBatch: Record<string, string>;
  batchesLoading: boolean;
};

function emptyRow(): MaterialRow {
  return {
    id: `m-${Math.random().toString(36).slice(2, 8)}`,
    productId: "",
    unit: "KG",
    targetQty: "",
    batches: [],
    qtyByBatch: {},
    batchesLoading: false,
  };
}

function availableFor(batch: AvailableBatch, unit: ProductUnit) {
  if (unit === "LTR") return Number(batch.availableQtyLTR) || 0;
  if (unit === "MT") return (Number(batch.availableQtyKG) || 0) / 1000;
  return Number(batch.availableQtyKG) || 0;
}

function fifoQuantities(batches: AvailableBatch[], unit: ProductUnit, target: number) {
  const sorted = [...batches].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const qtyByBatch: Record<string, string> = {};
  let remaining = target;
  for (const batch of sorted) {
    if (remaining <= 1e-9) break;
    const take = Math.min(availableFor(batch, unit), remaining);
    if (take > 0) {
      qtyByBatch[batch.id] = take.toFixed(3);
      remaining -= take;
    }
  }
  return qtyByBatch;
}

export default function NewDistillationPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { canWrite } = usePermissions("PRODUCT");

  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [branchId, setBranchId] = React.useState("");
  const [outputMode, setOutputMode] = React.useState<"existing" | "new">("new");
  const [outputProductId, setOutputProductId] = React.useState("");
  const [outputProductName, setOutputProductName] = React.useState("");
  const [processingMinutes, setProcessingMinutes] = React.useState("5");
  const [remarks, setRemarks] = React.useState("");
  const [materials, setMaterials] = React.useState<MaterialRow[]>([emptyRow()]);
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    Promise.all([branchApi.getActive(), productApi.getActive()])
      .then(([bRes, pRes]) => {
        if (bRes.success && bRes.data?.branches) {
          setBranches(bRes.data.branches);
          if (bRes.data.branches.length === 1) setBranchId(bRes.data.branches[0].id);
        }
        if (pRes.success && pRes.data?.products) {
          setProducts(pRes.data.products);
        }
      })
      .catch((err: unknown) =>
        addToast(err instanceof Error ? err.message : "Failed to load form data", "error")
      )
      .finally(() => setLoading(false));
  }, [addToast]);

  const loadBatches = async (rowId: string, productId: string, nextBranchId = branchId) => {
    if (!productId || !nextBranchId) {
      setMaterials((rows) =>
        rows.map((r) =>
          r.id === rowId
            ? { ...r, batches: [], qtyByBatch: {}, batchesLoading: false }
            : r
        )
      );
      return;
    }
    setMaterials((rows) =>
      rows.map((r) =>
        r.id === rowId ? { ...r, batchesLoading: true, qtyByBatch: {} } : r
      )
    );
    try {
      const res = await inventoryApi.getAvailableBatches({
        branchId: nextBranchId,
        productId,
        isActive: true,
      });
      const batches = (res.success && res.data ? res.data : []).filter(
        (b) => Number(b.availableQtyKG) > 0 || Number(b.availableQtyLTR) > 0
      );
      setMaterials((rows) =>
        rows.map((r) =>
          r.id === rowId ? { ...r, batches, batchesLoading: false } : r
        )
      );
    } catch {
      setMaterials((rows) =>
        rows.map((r) =>
          r.id === rowId ? { ...r, batches: [], batchesLoading: false } : r
        )
      );
      addToast("Failed to load batches", "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId) {
      addToast("Select a branch", "error");
      return;
    }
    const selectedOutput = products.find((p) => p.id === outputProductId);
    if (outputMode === "existing" && !selectedOutput) {
      addToast("Select an existing output product", "error");
      return;
    }
    if (outputMode === "new" && !outputProductName.trim()) {
      addToast("Enter output product name", "error");
      return;
    }
    const minutes = Number(processingMinutes);
    if (!(minutes > 0)) {
      addToast("Processing time must be greater than 0 minutes", "error");
      return;
    }
    const items = materials.flatMap((m) =>
      Object.entries(m.qtyByBatch)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([batchId, qty]) => ({
          productId: m.productId,
          batchId,
          quantity: Number(qty),
          unit: m.unit,
        }))
    );
    if (items.length === 0) {
      addToast("Enter a quantity on at least one batch", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await distillationApi.create({
        branchId,
        outputProductName:
          outputMode === "existing" ? selectedOutput?.name : outputProductName.trim(),
        outputProductId: outputMode === "existing" ? outputProductId : undefined,
        processingMinutes: minutes,
        remarks: remarks.trim() || undefined,
        items,
      });
      if (res.success) {
        addToast("Distillation sent for approval. Inventory will be deducted after approval.", "success");
        router.push("/manufacturing/manufactures?tab=distillation");
      } else {
        addToast(res.message || "Failed to start distillation", "error");
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to start distillation", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!canWrite) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            You do not have permission to create distillations.
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  const productOptions = products
    .filter((p) => productAssignedToBranch(p, branchId))
    .map<DataSelectOption>((p) => ({
      value: p.id,
      label: p.name,
    }));
  const branchOptions = branches.map<DataSelectOption>((b) => ({
    value: b.id,
    label: `${b.name}${b.code ? ` (${b.code})` : ""}`,
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      <Button
        variant="ghost"
        className="gap-2 mb-4"
        onClick={() => router.push("/manufacturing/manufactures?tab=distillation")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      <PageHeader
        title="Create Distillation"
        description="Add materials from one or more batches, then set the output product and processing time."
      />

      <Card className="mt-4 max-w-5xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-5 w-5" />
            Distillation details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Branch *</Label>
                <DataSelect
                  value={branchId}
                  onChange={(v) => {
                    setBranchId(v);
                    setMaterials((rows) =>
                      rows.map((r) => ({ ...r, batches: [], qtyByBatch: {} }))
                    );
                  }}
                  options={branchOptions}
                  placeholder={loading ? "Loading…" : "Select branch"}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label>Processing time (minutes) *</Label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={processingMinutes}
                  onChange={(e) => setProcessingMinutes(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Output product</Label>
                <select
                  value={outputMode}
                  onChange={(e) => setOutputMode(e.target.value as "existing" | "new")}
                  className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                >
                  <option value="existing">Existing Product</option>
                  <option value="new">Create new product</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Output product name *</Label>
                {outputMode === "existing" ? (
                  <DataSelect
                    value={outputProductId}
                    onChange={setOutputProductId}
                    options={productOptions}
                    placeholder="Select product"
                  />
                ) : (
                  <Input
                    value={outputProductName}
                    onChange={(e) => setOutputProductName(e.target.value)}
                    placeholder="Name for the new distilled product"
                    required
                  />
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-gray-900">Add materials</h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMaterials((rows) => [...rows, emptyRow()])}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add product
                </Button>
              </div>

              {materials.map((row, idx) => (
                <div key={row.id} className="border rounded-lg p-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-700">Material {idx + 1}</p>
                    {materials.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600"
                        onClick={() =>
                          setMaterials((rows) => rows.filter((r) => r.id !== row.id))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="space-y-2 md:col-span-2">
                      <Label>Product *</Label>
                      <DataSelect
                        value={row.productId}
                        onChange={(v) => {
                          setMaterials((rows) =>
                            rows.map((r) =>
                              r.id === row.id ? { ...r, productId: v, qtyByBatch: {} } : r
                            )
                          );
                          loadBatches(row.id, v);
                        }}
                        options={productOptions}
                        placeholder="Select product"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Unit</Label>
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          setMaterials((rows) =>
                            rows.map((r) =>
                              r.id === row.id
                                ? { ...r, unit: e.target.value as ProductUnit, qtyByBatch: {} }
                                : r
                            )
                          )
                        }
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                      >
                        <option value="KG">KG</option>
                        <option value="LTR">LTR</option>
                        <option value="MT">MT</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label>Quantity (Unit)</Label>
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.001"
                          value={row.targetQty}
                          onChange={(e) =>
                            setMaterials((rows) =>
                              rows.map((r) =>
                                r.id === row.id ? { ...r, targetQty: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Qty"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!row.batches.length || !(Number(row.targetQty) > 0)}
                          onClick={() =>
                            setMaterials((rows) =>
                              rows.map((r) =>
                                r.id === row.id
                                  ? {
                                      ...r,
                                      qtyByBatch: fifoQuantities(
                                        r.batches,
                                        r.unit,
                                        Number(r.targetQty) || 0
                                      ),
                                    }
                                  : r
                              )
                            )
                          }
                        >
                          FIFO
                        </Button>
                      </div>
                    </div>
                  </div>

                  {row.batchesLoading && (
                    <p className="text-sm text-gray-500">Loading batches…</p>
                  )}
                  {!row.batchesLoading && row.productId && row.batches.length === 0 && (
                    <p className="text-sm text-gray-500">No stock batches for this product.</p>
                  )}
                  {row.batches.length > 0 && (
                    <div className="overflow-x-auto border rounded-md">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                          <tr>
                            <th className="text-left px-3 py-2 font-medium">Batch</th>
                            <th className="text-left px-3 py-2 font-medium">Date</th>
                            <th className="text-right px-3 py-2 font-medium">Purchase price</th>
                            <th className="text-right px-3 py-2 font-medium">Available</th>
                            <th className="text-right px-3 py-2 font-medium">Use qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...row.batches]
                            .sort(
                              (a, b) =>
                                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                            )
                            .map((batch) => (
                              <tr key={batch.id} className="border-t">
                                <td className="px-3 py-2 font-mono">{batch.batchNo}</td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  {batch.createdAt ? formatDate(batch.createdAt) : "—"}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {Number(batch.purchasePrice || 0).toFixed(2)}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {availableFor(batch, row.unit).toFixed(3)} {row.unit}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.001"
                                    className="ml-auto w-28 text-right"
                                    value={row.qtyByBatch[batch.id] || ""}
                                    onChange={(e) =>
                                      setMaterials((rows) =>
                                        rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                qtyByBatch: {
                                                  ...r.qtyByBatch,
                                                  [batch.id]: e.target.value,
                                                },
                                              }
                                            : r
                                        )
                                      )
                                    }
                                  />
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <Label>Remarks</Label>
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
                placeholder="Optional notes"
              />
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/manufacturing/manufactures?tab=distillation")}
              >
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Start Distillation
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}
