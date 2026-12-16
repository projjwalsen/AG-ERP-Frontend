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

type MaterialRow = {
  id: string;
  productId: string;
  batchId: string;
  quantity: string;
  unit: ProductUnit;
  batches: AvailableBatch[];
  batchesLoading: boolean;
};

function emptyRow(): MaterialRow {
  return {
    id: `m-${Math.random().toString(36).slice(2, 8)}`,
    productId: "",
    batchId: "",
    quantity: "",
    unit: "KG",
    batches: [],
    batchesLoading: false,
  };
}

export default function NewDistillationPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { canWrite } = usePermissions("PRODUCT");

  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [branchId, setBranchId] = React.useState("");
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
          r.id === rowId ? { ...r, batches: [], batchId: "", batchesLoading: false } : r
        )
      );
      return;
    }
    setMaterials((rows) =>
      rows.map((r) => (r.id === rowId ? { ...r, batchesLoading: true, batchId: "" } : r))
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
        rows.map((r) => (r.id === rowId ? { ...r, batches: [], batchesLoading: false } : r))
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
    if (!outputProductName.trim()) {
      addToast("Enter output product name", "error");
      return;
    }
    const minutes = Number(processingMinutes);
    if (!(minutes > 0)) {
      addToast("Processing time must be greater than 0 minutes", "error");
      return;
    }
    const items = materials
      .filter((m) => m.productId && m.batchId && Number(m.quantity) > 0)
      .map((m) => ({
        productId: m.productId,
        batchId: m.batchId,
        quantity: Number(m.quantity),
        unit: m.unit,
      }));
    if (items.length === 0) {
      addToast("Add at least one material with product, batch and quantity", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await distillationApi.create({
        branchId,
        outputProductName: outputProductName.trim(),
        processingMinutes: minutes,
        remarks: remarks.trim() || undefined,
        items,
      });
      if (res.success) {
        addToast("Distillation started — inventory deducted", "success");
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

  const productOptions = products.map<DataSelectOption>((p) => ({
    value: p.id,
    label: `${p.name}${p.sku ? ` (${p.sku})` : ""}`,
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
        description="Add materials, set output name and processing time. Stock is deducted on submit."
      />

      <Card className="mt-4 max-w-4xl">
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
                  onValueChange={(v) => {
                    setBranchId(v);
                    setMaterials((rows) =>
                      rows.map((r) => ({ ...r, batchId: "", batches: [] }))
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
              <div className="space-y-2 md:col-span-2">
                <Label>Output product name *</Label>
                <Input
                  value={outputProductName}
                  onChange={(e) => setOutputProductName(e.target.value)}
                  placeholder="Name for the distilled product (created on approve)"
                  required
                />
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

              {materials.map((row, idx) => {
                const batchOptions = row.batches.map<DataSelectOption>((b) => ({
                  value: b.id,
                  label: `${b.batchNo} · KG ${Number(b.availableQtyKG).toFixed(3)} / LTR ${Number(b.availableQtyLTR).toFixed(3)}`,
                }));
                return (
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-2 md:col-span-2">
                        <Label>Product *</Label>
                        <DataSelect
                          value={row.productId}
                          onValueChange={(v) => {
                            setMaterials((rows) =>
                              rows.map((r) =>
                                r.id === row.id ? { ...r, productId: v, batchId: "" } : r
                              )
                            );
                            loadBatches(row.id, v);
                          }}
                          options={productOptions}
                          placeholder="Select product"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Batch *</Label>
                        <DataSelect
                          value={row.batchId}
                          onValueChange={(v) =>
                            setMaterials((rows) =>
                              rows.map((r) => (r.id === row.id ? { ...r, batchId: v } : r))
                            )
                          }
                          options={batchOptions}
                          placeholder={
                            row.batchesLoading
                              ? "Loading batches…"
                              : row.productId
                                ? "Select batch"
                                : "Select product first"
                          }
                          disabled={!row.productId || row.batchesLoading || !branchId}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-2">
                          <Label>Quantity *</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.001"
                            value={row.quantity}
                            onChange={(e) =>
                              setMaterials((rows) =>
                                rows.map((r) =>
                                  r.id === row.id ? { ...r, quantity: e.target.value } : r
                                )
                              )
                            }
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
                                    ? { ...r, unit: e.target.value as ProductUnit }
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
                      </div>
                    </div>
                  </div>
                );
              })}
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
