"use client";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { ArrowLeft, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { useAppDispatch } from "@/app/store/hooks";
import { createPurchaseOrder } from "@/app/store/purchaseOrdersSlice";
import { agencyApi } from "@/app/services/agency.service";
import { branchApi } from "@/app/services/branch.service";
import { productApi } from "@/app/services/product.service";
import { ledgerApi } from "@/app/services/ledger.service";
import { AssetOrderLines } from "@/components/orders/asset-order-lines";
import type { Agency } from "@/app/types/agency";
import type { Branch } from "@/app/types/branch";
import type { Product } from "@/app/types/product";
import {
  childGroupOptions,
  emptyAssetLine,
  parseGstPercent,
  readApplicableGst,
  type AssetOrderLine,
  type SubGroupOption,
} from "@/lib/asset-order";
import { negativeGstError } from "@/lib/validation";
import { toStockQuantity } from "@/lib/order-units";
import { useOrderUnits } from "@/lib/use-order-units";
import { formatCurrency } from "@/lib/utils";
import { agencyAssignedToBranch, productAssignedToBranch } from "@/components/branch-picker";

interface PurchaseOrderFormItem {
  id: string;
  productId: string;
  quantity: number;
  /** KG, LTR, NOS or the symbol of a unit from Unit Master. */
  unit: string;
  purchasePrice: number;
  gstPercent: number;
}

function branchStateCode(branch?: { gstin?: string | null; stateCode?: string | null } | null) {
  const fromGstin = branch?.gstin?.trim().slice(0, 2);
  if (fromGstin && /^\d{2}$/.test(fromGstin)) return fromGstin;
  return branch?.stateCode?.trim() || "";
}

export default function CreatePurchaseOrderPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { addToast } = useToast();

  const [agencies, setAgencies] = React.useState<Agency[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [orderType, setOrderType] = React.useState<"INVENTORY" | "ASSET">("INVENTORY");
  const [subGroups, setSubGroups] = React.useState<SubGroupOption[]>([]);
  const [groupsLoading, setGroupsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState({
    agencyId: "",
    branchId: "",
    remarks: "",
  });

  useDefaultBranch(branches, formData.branchId, (branchId) => setFormData((prev) => ({ ...prev, branchId })));
  const [items, setItems] = React.useState<PurchaseOrderFormItem[]>([
    { id: "1", productId: "", quantity: 0, unit: "KG", purchasePrice: 0, gstPercent: 0 },
  ]);
  const [assetLines, setAssetLines] = React.useState<AssetOrderLine[]>([emptyAssetLine("1")]);
  const isAsset = orderType === "ASSET";
  const units = useOrderUnits(addToast);

  React.useEffect(() => {
    const fetchFormData = async () => {
      setLoading(true);
      try {
        // Ask the API for VENDOR and BOTH agencies directly, across all
        // pages. Fetching the unfiltered list first (one page, newest
        // first) and filtering in the browser dropped older vendors
        // whenever the agency master grew past that page.
        const [branchesRes, vendorRes, bothRes, productsRes] = await Promise.all([
          branchApi.getActive(),
          agencyApi.getAllPages({ type: "VENDOR" }),
          agencyApi.getAllPages({ type: "BOTH" }),
          productApi.getActive(),
        ]);

        if (branchesRes.success && branchesRes.data) setBranches(branchesRes.data.branches || []);
        const vendorAgencies = [
          ...(vendorRes.success && vendorRes.data ? vendorRes.data.agencies || [] : []),
          ...(bothRes.success && bothRes.data ? bothRes.data.agencies || [] : []),
        ].filter(
          (agency: Agency) => agency.type === "VENDOR" || agency.type === "BOTH"
        );
        setAgencies(
          [...new Map(vendorAgencies.map((agency) => [agency.id, agency])).values()].sort(
            (a, b) => a.name.localeCompare(b.name)
          )
        );
        if (productsRes.success && productsRes.data) {
          setProducts(Array.isArray(productsRes.data.products) ? productsRes.data.products : []);
        }
      } catch (error: unknown) {
        addToast(error instanceof Error ? error.message : "Failed to load form data", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchFormData();
  }, [addToast]);

  React.useEffect(() => {
    if (!isAsset) return;
    let cancelled = false;
    const loadGroups = async () => {
      setGroupsLoading(true);
      try {
        const groupsRes = await ledgerApi.getGroups();
        if (cancelled) return;
        if (groupsRes.success && groupsRes.data) setSubGroups(childGroupOptions(groupsRes.data));
        else addToast(groupsRes.message || "Failed to load ledger groups", "error");
      } catch (error: unknown) {
        if (!cancelled) {
          addToast(error instanceof Error ? error.message : "Failed to load ledger groups", "error");
        }
      } finally {
        if (!cancelled) setGroupsLoading(false);
      }
    };
    loadGroups();
    return () => {
      cancelled = true;
    };
  }, [addToast, isAsset]);

  const handleAddItem = () => {
    setItems((prev) => {
      const nextId = String(Math.max(0, ...prev.map((item) => Number(item.id) || 0)) + 1);
      return [...prev, { id: nextId, productId: "", quantity: 0, unit: "KG", purchasePrice: 0, gstPercent: 0 }];
    });
  };

  const handleRemoveItem = (id: string) => {
    if (items.length === 1) {
      addToast("At least one item is required", "error");
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleItemChange = <K extends keyof PurchaseOrderFormItem>(
    id: string,
    field: K,
    value: PurchaseOrderFormItem[K]
  ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const handleProductSelect = (id: string, productId: string) => {
    const product = products.find((entry) => entry.id === productId);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              productId,
              unit:
                product?.baseUnit === "KG" || product?.baseUnit === "LTR" || product?.baseUnit === "NOS"
                  ? product.baseUnit
                  : item.unit,
              gstPercent: readApplicableGst(product?.applicableGST),
            }
          : item
      )
    );
  };

  const productStock = (product: Product): string | undefined => {
    const unit = product.operationalUnit || product.baseUnit;
    const quantity =
      unit === "LTR"
        ? product.availableStockLTR
        : unit === "MT"
          ? product.availableStockMT
          : unit === "NOS"
            ? product.availableStockNOS
            : product.availableStockKG;
    if (quantity === undefined || quantity === null) return undefined;
    return `Stock: ${quantity} ${unit}`;
  };

  const productDescription = (product: Product): string | undefined => {
    const sku = product.sku?.trim();
    const showSku = sku && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(sku);
    return [
      showSku ? `SKU: ${sku}` : "",
      productStock(product),
      `GST ${readApplicableGst(product.applicableGST)}%`,
    ].filter(Boolean).join(" · ") || undefined;
  };

  const selectedAgency = agencies.find((agency) => agency.id === formData.agencyId);
  const selectedBranch = branches.find((branch) => branch.id === formData.branchId);
  const branchAgencies = agencies.filter((agency) => agencyAssignedToBranch(agency, formData.branchId));
  const branchProducts = products.filter((product) => productAssignedToBranch(product, formData.branchId));
  const sameState = Boolean(
    branchStateCode(selectedBranch) &&
      selectedAgency?.stateCode?.trim() &&
      branchStateCode(selectedBranch) === selectedAgency.stateCode.trim()
  );
  const gstSummary = React.useMemo(() => {
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    const rows = isAsset
      ? assetLines.map((line) => ({
          quantity: line.quantity,
          unit: line.unit,
          purchasePrice: line.price,
          gstPercent: parseGstPercent(line.gstPercent),
        }))
      : items;
    for (const item of rows) {
      const { quantity } = toStockQuantity(item.quantity, item.unit, units);
      const amount = quantity * Number(item.purchasePrice || 0);
      const gst = (amount * Number(item.gstPercent || 0)) / 100;
      taxable += amount;
      if (sameState) {
        cgst += gst / 2;
        sgst += gst / 2;
      } else {
        igst += gst;
      }
    }
    return { taxable, cgst, sgst, igst, grand: taxable + cgst + sgst + igst };
  }, [assetLines, isAsset, items, sameState, units]);

  /** Orders are stored in the stock unit, e.g. 5 drums as 1000 KG. */
  const stockLine = (line: { quantity: number; unit: string }) => {
    const { quantity, unit } = toStockQuantity(line.quantity, line.unit, units);
    return { quantity, unit };
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.agencyId || !formData.branchId) {
      addToast("Please select vendor and branch", "error");
      return;
    }
    if (selectedAgency && !agencyAssignedToBranch(selectedAgency, formData.branchId)) {
      addToast(`${selectedAgency.name} is not assigned to the selected branch`, "error");
      return;
    }
    const unassignedProduct = isAsset
      ? undefined
      : products.find(
          (product) =>
            items.some((item) => item.productId === product.id) &&
            !productAssignedToBranch(product, formData.branchId)
        );
    if (unassignedProduct) {
      addToast(`${unassignedProduct.name} is not assigned to the selected branch`, "error");
      return;
    }

    if (isAsset) {
      const prepared = assetLines.filter((line) => line.assetName.trim());
      if (!prepared.length) {
        addToast("Please add at least one asset", "error");
        return;
      }
      for (const line of prepared) {
        if (toStockQuantity(line.quantity, line.unit, units).quantity <= 0) {
          addToast(`Quantity must be greater than zero for ${line.assetName.trim()}`, "error");
          return;
        }
        if (!line.subGroupId) {
          addToast(`Select a sub group for ${line.assetName.trim()}`, "error");
          return;
        }
        const gstError = negativeGstError(parseGstPercent(line.gstPercent));
        if (gstError) {
          addToast(`${gstError} for ${line.assetName.trim()}`, "error");
          return;
        }
      }
      const names = prepared.map((line) => line.assetName.trim().toLowerCase());
      if (new Set(names).size !== names.length) {
        addToast("The same asset cannot be added twice in one purchase order", "error");
        return;
      }

      setSubmitting(true);
      try {
        await dispatch(
          createPurchaseOrder({
            orderType: "ASSET",
            agencyId: formData.agencyId,
            branchId: formData.branchId,
            remarks: formData.remarks.trim() || undefined,
            items: prepared.map((line) => ({
              assetName: line.assetName.trim(),
              ...stockLine(line),
              purchasePrice: Number(line.price),
              ...(parseGstPercent(line.gstPercent) > 0
                ? { gstPercent: parseGstPercent(line.gstPercent) }
                : {}),
              subGroupId: line.subGroupId,
            })),
          })
        ).unwrap();
        addToast("Purchase order created successfully", "success");
        router.push("/purchase-order");
      } catch (error: unknown) {
        addToast(error instanceof Error ? error.message : String(error || "Failed to create purchase order"), "error");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const validItems = items.filter((item) => item.productId && stockLine(item).quantity > 0 && item.purchasePrice >= 0);
    if (!validItems.length) {
      addToast("Please add at least one valid item", "error");
      return;
    }
    for (const item of validItems) {
      const gstError = negativeGstError(item.gstPercent);
      if (gstError) {
        addToast(gstError, "error");
        return;
      }
    }

    const productIds = validItems.map((item) => item.productId);
    if (new Set(productIds).size !== productIds.length) {
      addToast("Same product cannot be added twice in one purchase order", "error");
      return;
    }

    setSubmitting(true);
    try {
      await dispatch(
        createPurchaseOrder({
          agencyId: formData.agencyId,
          branchId: formData.branchId,
          remarks: formData.remarks.trim() || undefined,
          items: validItems.map((item) => ({
            productId: item.productId,
            ...stockLine(item),
            purchasePrice: Number(item.purchasePrice),
            gstPercent: Number(item.gstPercent || 0),
          })),
        })
      ).unwrap();
      addToast("Purchase order created successfully", "success");
      router.push("/purchase-order");
    } catch (error: unknown) {
      addToast(error instanceof Error ? error.message : String(error || "Failed to create purchase order"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <Button variant="ghost" className="mb-4 gap-2" onClick={() => router.push("/purchase-order")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Purchase Order
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">Create Purchase Order</h1>
        <p className="mt-1 text-gray-500">Raise a vendor PO for approval before invoice entry</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-blue-600" />
            Purchase Order Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="branch">Branch *</Label>
                <DataSelect
                  id="branch"
                  value={formData.branchId}
                  onChange={(value) => setFormData({ ...formData, branchId: value })}
                  placeholder={loading ? "Loading branches..." : "Select Branch"}
                  required
                  searchable
                  clearable
                  options={branches.map<DataSelectOption>((branch) => ({
                    value: branch.id,
                    label: branch.name,
                    description: [branch.code, branch.city, branch.state].filter(Boolean).join(" - "),
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="agency">Vendor *</Label>
                <DataSelect
                  id="agency"
                  value={formData.agencyId}
                  onChange={(value) => setFormData({ ...formData, agencyId: value })}
                  placeholder={loading ? "Loading vendors..." : "Select Vendor"}
                  required
                  searchable
                  clearable
                  panelClassName="w-[420px]"
                  options={branchAgencies.map<DataSelectOption>((agency) => ({
                    value: agency.id,
                    label: agency.name,
                    description: [agency.contactPerson, agency.email, agency.gstin].filter(Boolean).join(" - "),
                    badge: agency.type,
                  }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Order type</Label>
              <div className="flex w-fit rounded-lg bg-gray-100 p-1">
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${!isAsset ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                  onClick={() => setOrderType("INVENTORY")}
                >
                  Inventory
                </button>
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${isAsset ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                  onClick={() => setOrderType("ASSET")}
                >
                  Asset
                </button>
              </div>
            </div>

            {isAsset ? (
              <AssetOrderLines
                lines={assetLines}
                onChange={setAssetLines}
                subGroups={subGroups}
                priceLabel="Purchase price"
                units={units}
                groupsLoading={groupsLoading}
              />
            ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Order Items</h2>
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={handleAddItem}>
                  <Plus className="h-4 w-4" />
                  Add Item
                </Button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr className="border-b">
                      <th className="min-w-[360px] px-4 py-3 text-left font-semibold">Product</th>
                      <th className="px-4 py-3 text-right font-semibold">Qty</th>
                      <th className="px-4 py-3 text-left font-semibold">Unit</th>
                      <th className="px-4 py-3 text-right font-semibold">Price</th>
                      <th className="px-4 py-3 text-right font-semibold">GST %</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 text-center font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {items.map((item) => {
                      const stock = toStockQuantity(item.quantity, item.unit, units);
                      const amount = stock.quantity * Number(item.purchasePrice || 0);
                      return (
                        <tr key={item.id} className="hover:bg-gray-50">
                          <td className="min-w-[360px] px-2 py-3">
                            <DataSelect
                              value={item.productId}
                              onChange={(value) => handleProductSelect(item.id, value)}
                              placeholder="Select Product"
                              required
                              searchable
                              showDescriptionInTrigger={false}
                              triggerClassName="h-10 px-2 text-base"
                              panelClassName="w-[640px]"
                              options={branchProducts.map<DataSelectOption>((product) => ({
                                value: product.id,
                                label: product.name || product.sku || product.id,
                                description: productDescription(product),
                                badge: product.baseUnit,
                              }))}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={item.quantity || ""}
                              onChange={(event) =>
                                handleItemChange(item.id, "quantity", Number(event.target.value) || 0)
                              }
                              className="text-right"
                              required
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DataSelect
                              value={item.unit}
                              onChange={(value) => handleItemChange(item.id, "unit", value)}
                              required
                              triggerClassName="h-10 min-w-24 px-2"
                              panelClassName="w-[240px]"
                              showDescriptionInTrigger={false}
                              options={units}
                            />
                            {stock.converted && (
                              <p className="mt-1 text-xs text-nowrap text-gray-500">
                                = {stock.quantity} {stock.unit}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.purchasePrice || ""}
                              onChange={(event) =>
                                handleItemChange(item.id, "purchasePrice", Number(event.target.value) || 0)
                              }
                              className="text-right"
                              required
                            />
                            {stock.converted && (
                              <p className="mt-1 text-right text-xs text-nowrap text-gray-500">
                                Price per {stock.unit}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.productId ? String(item.gstPercent) : item.gstPercent || ""}
                              onChange={(event) =>
                                handleItemChange(item.id, "gstPercent", Number(event.target.value) || 0)
                              }
                              className="text-right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-green-700">
                            {formatCurrency(amount)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => handleRemoveItem(item.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            )}

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-gray-600">Taxable amount</p>
                <p className="text-lg font-semibold">{formatCurrency(gstSummary.taxable)}</p>
              </div>
              {sameState ? (
                <>
                  <div>
                    <p className="text-gray-600">CGST</p>
                    <p className="text-lg font-semibold">{formatCurrency(gstSummary.cgst)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">SGST</p>
                    <p className="text-lg font-semibold">{formatCurrency(gstSummary.sgst)}</p>
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-gray-600">IGST</p>
                  <p className="text-lg font-semibold">{formatCurrency(gstSummary.igst)}</p>
                </div>
              )}
              <div>
                <p className="text-gray-600">Grand total</p>
                <p className="text-2xl font-semibold text-green-700">{formatCurrency(gstSummary.grand)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea
                id="remarks"
                value={formData.remarks}
                onChange={(event) => setFormData({ ...formData, remarks: event.target.value })}
                rows={3}
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => router.push("/purchase-order")}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Create Purchase Order
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}
