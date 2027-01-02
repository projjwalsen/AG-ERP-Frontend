"use client";
import { useDensityFieldError } from "@/lib/use-density-field-error";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { productApi } from "@/app/services/product.service";
import { Product } from "@/app/types/product";
import { negativeGstError } from "@/lib/validation";
import { branchApi } from "@/app/services/branch.service";
import type { Branch } from "@/app/types/branch";
import { BranchPicker } from "@/components/branch-picker";
import { densityError } from "@/lib/form-validation";

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams() as { productId?: string };
  const productId = params?.productId || "";
  const { addToast } = useToast();

  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState("");
  const [product, setProduct] = React.useState<Product | null>(null);
  const [form, setForm] = React.useState<Record<string, unknown>>({});
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = React.useState("");
  useDefaultBranch(branches, selectedBranchId, setSelectedBranchId);

  React.useEffect(() => {
    let cancelled = false;

    const loadProduct = async () => {
      if (!productId) {
        setLoadError("Product not found");
        return;
      }

      let res;
      try {
        res = await productApi.getById(productId);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load product"
          );
        }
        return;
      }
      if (cancelled) return;

      if (!res.success || !res.data?.product) {
        setLoadError(res.message || "Product not found");
        return;
      }

      setProduct(res.data.product);
      setForm({
        name: res.data.product.name,
        category: res.data.product.category ?? "ALL",
        description: res.data.product.description || "",
        disclaimer: res.data.product.disclaimer || "",
        hsnNo: res.data.product.hsnNo || "",
        applicableGST: res.data.product.applicableGST,
        baseUnit: res.data.product.baseUnit,
        operationalUnit: res.data.product.operationalUnit,
        density: res.data.product.density,
        minimumStockKG: res.data.product.minimumStockKG,
        sellPricePerUnit: res.data.product.sellPricePerUnit,
        productType: res.data.product.productType,
      });
      setSelectedBranchId(res.data.product.branches?.[0]?.branchId || "");
    };

    loadProduct();
    branchApi.getActive()
      .then((response) => {
        if (!cancelled) setBranches(response.data?.branches || []);
      })
      .catch(() => {
        if (!cancelled) addToast("Failed to load branches", "error");
      });

    return () => {
      cancelled = true;
    };
  }, [productId, addToast]);

  const densityField = useDensityFieldError(form.density);

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!product) return;
    const densityMessage = densityError(form.density);
    if (densityMessage) { addToast(densityMessage, "error"); return; }
    const gstError = negativeGstError(form.applicableGST);
    if (gstError) {
      addToast(gstError, "error");
      return;
    }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { ...form, branchIds: [selectedBranchId] };
      for (const key of ["density", "minimumStockKG", "applicableGST", "hsnNo"]) {
        if (payload[key] === null || payload[key] === "") delete payload[key];
      }
      const updateRes = await productApi.update(product.id, payload as Parameters<typeof productApi.update>[1]);
      if (!updateRes.success) {
        throw new Error(updateRes.message || "Failed to update product");
      }

      addToast("Product updated", "success");
      router.push("/inventory");
    } catch (err: unknown) {
      densityField.report(err);
      addToast(err instanceof Error ? err.message : "Failed to update product", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            {loadError ? (
              <div className="space-y-4">
                <p className="text-red-600">{loadError}</p>
                <Button variant="outline" onClick={() => router.push("/inventory")}>
                  Back to Inventory
                </Button>
              </div>
            ) : (
              "Loading product…"
            )}
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Button variant="ghost" className="gap-2 mb-4" onClick={() => router.push("/inventory")}>
        <ArrowLeft className="h-4 w-4" />
        Back to Inventory
      </Button>

      <h1 className="text-2xl font-bold text-gray-900">Edit Product</h1>
      <p className="text-gray-500 mt-1">Update master fields. Blending composition is managed under Manufacturing.</p>

      <form onSubmit={handleSave} className="mt-6 space-y-6" noValidate>
        <Card>
          <CardContent className="pt-6 space-y-4">
            <BranchPicker
              id="edit-product-branches"
              branches={branches}
              value={selectedBranchId}
              onChange={setSelectedBranchId}
              disabled={loading}
            />

            <div className="space-y-2">
              <Label>Product Name *</Label>
              <Input
                value={String(form.name || "")}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={String(form.description || "")}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Disclaimer</Label>
              <Textarea
                value={String(form.disclaimer || "")}
                onChange={(e) => setForm({ ...form, disclaimer: e.target.value })}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>HSN Number</Label>
                <Input
                  value={String(form.hsnNo || "")}
                  onChange={(e) => setForm({ ...form, hsnNo: e.target.value.replace(/\D/g, "") })}
                  className="font-mono"
                  placeholder="27101910"
                  inputMode="numeric"
                  maxLength={8}
                />
              </div>
              <div className="space-y-2">
                <Label>GST %</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.applicableGST === undefined || form.applicableGST === null ? "" : String(form.applicableGST)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      applicableGST: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Sell Price *</Label>
                <Input
                  type="number"
                  value={form.sellPricePerUnit ? String(form.sellPricePerUnit) : ""}
                  onChange={(e) => setForm({ ...form, sellPricePerUnit: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Base Unit</Label>
                <select
                  value={String(form.baseUnit || "KG")}
                  onChange={(e) => setForm({ ...form, baseUnit: e.target.value })}
                  className="h-10 w-full border border-gray-200 rounded-md px-3 text-sm bg-white"
                >
                  <option value="KG">KG</option>
                  <option value="LTR">LTR</option>
                  <option value="MT">MT</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Operational Unit</Label>
                <select
                  value={String(form.operationalUnit || "KG")}
                  onChange={(e) => setForm({ ...form, operationalUnit: e.target.value })}
                  className="h-10 w-full border border-gray-200 rounded-md px-3 text-sm bg-white"
                >
                  <option value="KG">KG</option>
                  <option value="LTR">LTR</option>
                  <option value="MT">MT</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Density (kg/L)</Label>
              <Input
                density
                error={densityField.error}
                min="0.0001"
                type="number"
                step="0.0001"
                value={form.density === undefined || form.density === null ? "" : String(form.density)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    density: e.target.value,
                  })
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Minimum Stock (KG)</Label>
              <Input
                type="number"
                value={
                  form.minimumStockKG === undefined || form.minimumStockKG === null
                    ? ""
                    : String(form.minimumStockKG)
                }
                onChange={(e) =>
                  setForm({
                    ...form,
                    minimumStockKG: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => router.push("/inventory")}>
                Cancel
              </Button>
              <Button type="submit" loading={loading} disabled={Boolean(densityError(form.density))}>
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <ToastContainer />
    </div>
  );
}
