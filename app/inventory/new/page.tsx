"use client";
import { useDensityFieldError } from "@/lib/use-density-field-error";

import * as React from "react";
import { Package, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { productApi, CreateProductPayload } from "@/app/services/product.service";
import { ProductType, ProductUsage } from "@/app/types/product";
import { DataSelect, DataSelectOption } from "@/components/ui/data-select";
import { useRouter } from "next/navigation";
import { negativeGstError } from "@/lib/validation";
import { branchApi } from "@/app/services/branch.service";
import type { Branch } from "@/app/types/branch";
import { BranchPicker } from "@/components/branch-picker";
import { densityError } from "@/lib/form-validation";

// The product category is not user-selectable — every create payload
// sends the "ALL" enum so backend listing matches regardless of which
// category the user has active.
const DEFAULT_CATEGORY = "ALL";

// Both the base unit and the operational unit are locked to "KG" on
// create — they are shown read-only so the user can see the values
// going into the payload, but cannot change them.
const FIXED_UNIT = "KG" as const;

const DEFAULT_PRODUCT_TYPE: ProductType = "PURCHASED";

const PRODUCT_TYPE_OPTIONS: { value: ProductType; label: string }[] = [
  { value: "PURCHASED", label: "Purchased" },
  { value: "MANUFACTURED", label: "Manufactured" },
  // { value: "BOTH", label: "Both" },
];

const USAGE_TYPE_OPTIONS: { value: ProductUsage; label: string }[] = [
  { value: "NORMAL", label: "Normal" },
  { value: "WASTAGE", label: "Wastage" },
];

export default function NewProductPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [loading, setLoading] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = React.useState("");

  const [form, setForm] = React.useState<CreateProductPayload>({
    name: "",
    category: DEFAULT_CATEGORY,
    description: "",
    disclaimer: "",
    hsnNo: "",
    applicableGST: undefined,
    baseUnit: FIXED_UNIT,
    density: undefined,
    operationalUnit: FIXED_UNIT,
    minimumStockKG: undefined,
    sellPricePerUnit: 0,
    productType: DEFAULT_PRODUCT_TYPE,
    usageType: "NORMAL",
    branchIds: [],
  });

  React.useEffect(() => {
    branchApi.getActive()
      .then((response) => {
        const nextBranches = response.data?.branches || [];
        setBranches(nextBranches);
        if (nextBranches.length === 1) {
          setSelectedBranchId(nextBranches[0].id);
        }
      })
      .catch(() => addToast("Failed to load branches", "error"));
  }, [addToast]);

  const densityField = useDensityFieldError(form.density);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.category) {
      addToast("Name and category are required", "error");
      return;
    }
    if (!selectedBranchId) {
      addToast("Select a branch", "error");
      return;
    }
    if (!form.sellPricePerUnit || form.sellPricePerUnit <= 0) {
      addToast("Sell price must be greater than 0", "error");
      return;
    }
    if (!form.productType) {
      addToast("Product type is required", "error");
      return;
    }
    const densityMessage = densityError(form.density);
    if (densityMessage) { addToast(densityMessage, "error"); return; }
    const gstError = negativeGstError(form.applicableGST);
    if (gstError) {
      addToast(gstError, "error");
      return;
    }
    setShowConfirm(true);
  };

  const productTypeOptions: DataSelectOption[] = React.useMemo(
    () =>
      PRODUCT_TYPE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    []
  );

  const handleConfirmCreate = async () => {
    if (densityError(form.density)) { addToast(densityError(form.density), "error"); return; }
    setShowConfirm(false);
    setLoading(true);
    try {
      const response = await productApi.create({ ...form, branchIds: [selectedBranchId] });
      if (response && response.success) {
        setLoading(false);
        addToast("Product created successfully", "success");
        router.push("/inventory");
      } else {
        densityField.report(response?.message);
        addToast(response?.message || "Failed to create product", "error");
        setLoading(false);
      }
    } catch (err: unknown) {
      densityField.report(err);
      const errorMsg =
        err && typeof err === "object" && "response" in err &&
        err.response && typeof err.response === "object" && "data" in err.response &&
        err.response.data && typeof err.response.data === "object" && "message" in err.response.data
          ? String(err.response.data.message)
          : err instanceof Error
            ? err.message
            : "Failed to create product";
      densityField.report(errorMsg);
      addToast(errorMsg, "error");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/inventory")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Inventory
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Product</h1>
        <p className="text-gray-500 mt-1">Create a new product for inventory management</p>
      </div>

      <Card className="max-w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-purple-600" />
            Product Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <BranchPicker
              id="product-branches"
              branches={branches}
              value={selectedBranchId}
              onChange={setSelectedBranchId}
              disabled={loading}
            />

            <div className="space-y-2">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Motor Oil 4T"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <input type="hidden" name="category" value={form.category} />
              <div className="space-y-2">
                <Label htmlFor="hsnNo">HSN Number</Label>
                <Input
                  id="hsnNo"
                  value={form.hsnNo || ""}
                  onChange={(e) => setForm({ ...form, hsnNo: e.target.value })}
                  className="font-mono"
                  placeholder="27101910"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={form.description || ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief description of the product"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="productType">Product Type *</Label>
              <DataSelect
                id="productType"
                value={form.productType || DEFAULT_PRODUCT_TYPE}
                onChange={(value) =>
                  setForm({ ...form, productType: value as ProductType })
                }
                options={productTypeOptions}
                placeholder="Select product type"
                required
                disablePortal
              />
              <p className="text-xs text-gray-500">
                <span className="font-medium">Manufactured</span> products are blended under
                Manufacturing. <span className="font-medium">Purchased</span> products are
                bought from vendors only.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="usageType">Usage *</Label>
              <DataSelect
                id="usageType"
                value={form.usageType || "NORMAL"}
                onChange={(value) =>
                  setForm({ ...form, usageType: value as ProductUsage })
                }
                options={USAGE_TYPE_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                }))}
                placeholder="Select usage"
                required
                disablePortal
              />
              <p className="text-xs text-gray-500">
                Wastage products appear in the distillation wastage list.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="disclaimer">Disclaimer</Label>
              <Textarea
                id="disclaimer"
                value={form.disclaimer || ""}
                onChange={(e) => setForm({ ...form, disclaimer: e.target.value })}
                placeholder="e.g., Keep away from direct sunlight and open flame"
                rows={3}
              />
              <p className="text-xs text-gray-500">
                Short note shown alongside the product (safety, storage, or handling info).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="applicableGST">GST %</Label>
                <Input
                  id="applicableGST"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.applicableGST ?? ""}
                  onChange={(e) => setForm({ ...form, applicableGST: e.target.value ? Number(e.target.value) : undefined })}
                  placeholder="18"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sellPricePerUnit">Sell Price *</Label>
                <Input
                  id="sellPricePerUnit"
                  type="number"
                  value={form.sellPricePerUnit || ""}
                  onChange={(e) => setForm({ ...form, sellPricePerUnit: Number(e.target.value) })}
                  placeholder="100"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="baseUnit">Base Unit</Label>
                <Input
                  id="baseUnit"
                  value={form.baseUnit}
                  readOnly
                  disabled
                  className="bg-gray-50 text-gray-600 cursor-not-allowed font-mono"
                  title="Locked to KG — see inventory list unit column"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="operationalUnit">Operational Unit</Label>
                <Input
                  id="operationalUnit"
                  value={form.operationalUnit}
                  readOnly
                  disabled
                  className="bg-gray-50 text-gray-600 cursor-not-allowed font-mono"
                  title="Locked to KG — see inventory list unit column"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="density">Density (kg/L)</Label>
              <Input
                density
                error={densityField.error}
                min="0.0001"
                id="density"
                type="number"
                step="0.0001"
                value={form.density ?? ""}
                onChange={(e) => setForm({ ...form, density: e.target.value })}
                placeholder="0.85"
              />
              <p className="text-xs text-gray-500">
                For manufactured products, density is updated from blending on approve.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="minimumStockKG">Stock Threshold (KG)</Label>
              <Input
                id="minimumStockKG"
                type="number"
                value={form.minimumStockKG ?? ""}
                onChange={(e) => setForm({ ...form, minimumStockKG: e.target.value ? Number(e.target.value) : undefined })}
                placeholder="100"
              />
            </div>

            <div className="flex items-center gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push("/inventory")}>
                Cancel
              </Button>
              <Button disabled={Boolean(densityError(form.density))} type="submit" loading={loading}>
                Create Product
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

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
                <h3 className="text-lg font-semibold text-gray-900">Confirm Create Product</h3>
              </div>
              <p className="text-gray-600 mb-6">
                Are you sure you want to create product{" "}
                <span className="font-semibold text-gray-900">{form.name}</span>
                {form.productType && (
                  <>
                    {" "}as{" "}
                    <span className="font-semibold text-gray-900">
                      {PRODUCT_TYPE_OPTIONS.find((o) => o.value === form.productType)?.label ||
                        form.productType}
                    </span>
                  </>
                )}
                ?
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
                <Button onClick={handleConfirmCreate} loading={loading}>
                  Yes, Create
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
