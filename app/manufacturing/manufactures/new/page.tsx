"use client";
import { useDensityFieldError } from "@/lib/use-density-field-error";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { densityError } from "@/lib/form-validation";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Factory,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Save,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { PageHeader } from "@/components/layout";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission, usePermissions } from "@/lib/usePermissions";
import { cn, formatCurrency } from "@/lib/utils";
import { branchApi } from "@/app/services/branch.service";
import { defaultAssignedBranchId, isSingleBranchUser } from "@/lib/branch-access";
import { productApi } from "@/app/services/product.service";
import { inventoryApi } from "@/app/services/inventory.service";
import { manufacturingApi } from "@/app/services/manufacturing.service";
import { Branch } from "@/app/types/branch";
import { Product, ProductUnit } from "@/app/types/product";
import { productAssignedToBranch } from "@/components/branch-picker";
import { AvailableBatch } from "@/app/types/inventory";
import {
  ManufacturePreview,
  ProductManufacture,
  calcOutputDensity,
  calcRmCost,
  calcTotalCost,
  calcUnitCost,
  previewRmCost,
  previewShortages,
  previewTotalCost,
  previewUnitCost,
  quantitiesMatch,
  sumQuantities,
  formatManufactureQty,
  toFiniteNumber,
} from "@/app/types/manufacturing";

interface BatchAllocation {
  batchId: string;
  batchNo: string;
  availableQtyKG: number;
  availableQtyLTR: number;
  purchasePrice: number;
  density: number | null;
  quantity: string;
  createdAt?: string;
  /** Saved on the draft, but absent from the current available-batch list. */
  unavailable?: boolean;
}

/** One product card with its available batches listed underneath (sales-style). */
interface CompositionMaterial {
  rowId: string;
  productId: string;
  /** Label used when the product is not in the active list yet. */
  productName?: string;
  unit: ProductUnit;
  /** Product density shown beside the product picker. */
  density: string;
  allocations: BatchAllocation[];
  batchesLoading: boolean;
  /** Target / allocated total shown beside the FIFO button. */
  targetQty: string;
  fifoApplied: boolean;
}

function makeMaterial(unit: ProductUnit = "KG"): CompositionMaterial {
  return {
    rowId: `row-${Math.random().toString(36).slice(2, 9)}`,
    productId: "",
    unit,
    density: "",
    allocations: [],
    batchesLoading: false,
    targetQty: "",
    fifoApplied: false,
  };
}

function availableForUnit(
  alloc: Pick<BatchAllocation, "availableQtyKG" | "availableQtyLTR">,
  unit: ProductUnit
): number {
  if (unit === "LTR") return Number(alloc.availableQtyLTR) || 0;
  return Number(alloc.availableQtyKG) || 0;
}

/** Keep saved quantities, and keep a saved batch visible when stock no longer lists it. */
function mergeBatchAllocations(
  loaded: BatchAllocation[],
  previous: BatchAllocation[]
): BatchAllocation[] {
  const saved = previous.filter((p) => (Number(p.quantity) || 0) > 0);
  const merged = loaded.map((a) => {
    const prev = saved.find((p) => p.batchId === a.batchId);
    if (!prev) return a;
    return {
      ...a,
      quantity: prev.quantity,
      purchasePrice: a.purchasePrice || prev.purchasePrice,
      density: a.density ?? prev.density,
    };
  });
  for (const prev of saved) {
    if (!merged.some((a) => a.batchId === prev.batchId)) {
      merged.push({ ...prev, unavailable: true });
    }
  }
  return merged;
}

function materialFromConsumption(line: {
  productId: string;
  productName?: string;
  product?: { name?: string };
  batchId: string;
  batchNo?: string;
  batch?: { batchNo?: string };
  quantity: string | number;
  unit: ProductUnit;
  density?: string | number | null;
  unitCost?: number;
  purchasePrice?: number;
}): CompositionMaterial {
  const qty = toFiniteNumber(line.quantity);
  const density =
    line.density != null && line.density !== "" ? toFiniteNumber(line.density) : null;
  const price = toFiniteNumber(line.purchasePrice ?? line.unitCost);
  return {
    rowId: `row-${Math.random().toString(36).slice(2, 9)}`,
    productId: line.productId,
    productName: line.productName || line.product?.name || "",
    unit: line.unit,
    density: density != null ? String(density) : "",
    batchesLoading: true,
    allocations: [
      {
        batchId: String(line.batchId),
        batchNo: String(line.batchNo || line.batch?.batchNo || line.batchId),
        availableQtyKG: 0,
        availableQtyLTR: 0,
        purchasePrice: price,
        density,
        quantity: qty > 0 ? formatManufactureQty(qty) : "",
        unavailable: true,
      },
    ],
    targetQty: qty > 0 ? formatManufactureQty(qty) : "",
    fifoApplied: false,
  };
}

function compositionSources(doc: ProductManufacture) {
  if (doc.consumptions && doc.consumptions.length > 0) return doc.consumptions;
  return doc.items || [];
}

function toAllocations(batches: AvailableBatch[]): BatchAllocation[] {
  return batches
    .filter((b) => b.isActive !== false)
    .filter((b) => (Number(b.availableQtyKG) || 0) > 0 || (Number(b.availableQtyLTR) || 0) > 0)
    .map((b) => ({
      batchId: String(b.id),
      batchNo: String(b.batchNo ?? b.id),
      availableQtyKG: Number(b.availableQtyKG) || 0,
      availableQtyLTR: Number(b.availableQtyLTR) || 0,
      purchasePrice: Number(b.purchasePrice) || 0,
      density: b.product?.density != null ? Number(b.product.density) : null,
      quantity: "",
      createdAt: b.createdAt,
    }));
}

function allocatedTotal(allocations: BatchAllocation[]): number {
  return allocations.reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
}

function fifoAllocate(
  allocations: BatchAllocation[],
  unit: ProductUnit,
  target: number
): BatchAllocation[] {
  const sorted = [...allocations].sort((a, b) => {
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return aTime - bTime;
  });
  let remaining = target;
  const qtyByBatch = new Map<string, string>();
  for (const batch of sorted) {
    if (remaining <= 1e-9) break;
    const take = Math.min(availableForUnit(batch, unit), remaining);
    if (take > 0) {
      qtyByBatch.set(batch.batchId, formatManufactureQty(take));
      remaining -= take;
    }
  }
  return allocations.map((a) => ({
    ...a,
    quantity: qtyByBatch.get(a.batchId) || "",
  }));
}

/** Visible rows before the list becomes a scroll panel. */
const BATCH_ROLL_THRESHOLD = 4;
const BATCH_ROLL_MAX_HEIGHT = 360;

/** Simple scroll panel for long batch lists — no fade overlays. */
function BatchScrollRoll({
  itemCount,
  children,
}: {
  itemCount: number;
  children: React.ReactNode;
}) {
  if (itemCount <= BATCH_ROLL_THRESHOLD) {
    return <div className="space-y-2">{children}</div>;
  }

  return (
    <div
      className={cn(
        "w-full space-y-2 overflow-y-auto overscroll-contain scroll-smooth",
        "rounded-md border border-gray-200 bg-white p-3",
        "[scrollbar-width:thin] [scrollbar-color:rgb(209_213_219)_transparent]",
        "[&::-webkit-scrollbar]:w-1.5",
        "[&::-webkit-scrollbar-track]:bg-transparent",
        "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300"
      )}
      style={{ maxHeight: BATCH_ROLL_MAX_HEIGHT }}
    >
      {children}
    </div>
  );
}

export function BlendingForm({ manufactureId }: { manufactureId?: string }) {
  const isEdit = Boolean(manufactureId);
  const router = useRouter();
  const { addToast } = useToast();
  const { permissions, user } = useAppSelector((state) => state.auth);
  const { canView, canWrite } = usePermissions("BLENDING");

  const isSingleBranch = isSingleBranchUser(user);
  const defaultBranchId = defaultAssignedBranchId(user);

  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [branchId, setBranchId] = React.useState(defaultBranchId);
  useDefaultBranch(branches, branchId, setBranchId);
  const [remarks, setRemarks] = React.useState("");
  const [overheadCost, setOverheadCost] = React.useState("0");
  const [materials, setMaterials] = React.useState<CompositionMaterial[]>([
    makeMaterial(),
  ]);
  const [outputProductId, setOutputProductId] = React.useState("");
  const [outputUnit, setOutputUnit] = React.useState<ProductUnit>("KG");
  const [preview, setPreview] = React.useState<ManufacturePreview | null>(null);
  const [previewing, setPreviewing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [loadingMeta, setLoadingMeta] = React.useState(true);
  const [loadingDoc, setLoadingDoc] = React.useState(isEdit);
  const [docReady, setDocReady] = React.useState(!isEdit);
  const [readOnly, setReadOnly] = React.useState(false);
  const [lockMessage, setLockMessage] = React.useState<string | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [outputProductName, setOutputProductName] = React.useState("");
  const [branchLabel, setBranchLabel] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingMeta(true);
      try {
        const [branchRes, productRes] = await Promise.all([
          branchApi.getActive().catch(() => ({ success: false, data: undefined })),
          productApi.getActive().catch(() => ({ success: false, data: undefined })),
        ]);
        if (cancelled) return;
        setBranches(branchRes.data?.branches || []);
        setProducts(productRes.data?.products || []);
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const branchProducts = React.useMemo(
    () => products.filter((p) => productAssignedToBranch(p, branchId)),
    [products, branchId]
  );

  const inputProducts = React.useMemo(
    () => branchProducts.filter((p) => p.id !== outputProductId),
    [branchProducts, outputProductId]
  );

  const outputProducts = React.useMemo(
    () =>
      branchProducts.filter(
        (p) => p.productType === "MANUFACTURED" || p.productType === "BOTH"
      ),
    [branchProducts]
  );

  const branchOptions: DataSelectOption[] = React.useMemo(
    () => branches.map((b) => ({ value: b.id, label: b.name, description: b.code })),
    [branches]
  );

  const productOptions = React.useCallback(
    (list: Product[]): DataSelectOption[] =>
      list.map((p) => {
        const sell = Number(p.sellPricePerUnit) || 0;
        return {
          value: p.id,
          label: p.name,
          description: [
            p.density != null ? `dens ${p.density}` : null,
            sell > 0 ? `sell ${formatCurrency(sell)}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          badge: p.productType,
        };
      }),
    []
  );

  const loadBatchesForMaterial = React.useCallback(
    async (
      rowId: string,
      productId: string,
      nextBranchId: string,
      options?: { keepDensity?: boolean }
    ) => {
      if (!productId || !nextBranchId) {
        setMaterials((prev) =>
          prev.map((m) =>
            m.rowId === rowId
              ? { ...m, allocations: [], batchesLoading: false }
              : m
          )
        );
        return;
      }
      setMaterials((prev) =>
        prev.map((m) =>
          m.rowId === rowId ? { ...m, batchesLoading: true } : m
        )
      );
      try {
        const res = await inventoryApi.getAvailableBatches({
          branchId: nextBranchId,
          productId,
          isActive: true,
        });
        const allocations = toAllocations(res.data || []);
        setMaterials((prev) =>
          prev.map((m) => {
            if (m.rowId !== rowId) return m;
            // Prefer density from first batch product payload when present.
            const densFromBatch = allocations.find((a) => a.density != null)?.density;
            const merged = mergeBatchAllocations(allocations, m.allocations);
            const allocated = allocatedTotal(merged);
            return {
              ...m,
              allocations: merged,
              batchesLoading: false,
              targetQty:
                allocated > 0
                  ? formatManufactureQty(allocated)
                  : m.targetQty,
              density:
                options?.keepDensity && m.density
                  ? m.density
                  : densFromBatch != null
                    ? String(densFromBatch)
                    : m.density,
            };
          })
        );
      } catch {
        setMaterials((prev) =>
          prev.map((m) =>
            m.rowId === rowId ? { ...m, batchesLoading: false } : m
          )
        );
      }
    },
    []
  );

  React.useEffect(() => {
    if (!manufactureId) return;
    let cancelled = false;
    (async () => {
      setLoadingDoc(true);
      setLoadError(null);
      try {
        const res = await manufacturingApi.getManufacture(manufactureId);
        if (cancelled) return;
        const doc = res.data?.manufacture;
        if (!res.success || !doc) {
          setLoadError(res.message || "Failed to load blending document");
          setDocReady(false);
          return;
        }
        const locked = doc.status !== "DRAFT";
        setReadOnly(locked);
        setLockMessage(
          locked ? "Only draft manufacturing documents can be edited" : null
        );
        setBranchId(doc.branchId);
        setBranchLabel(doc.branch?.name || "");
        setOutputProductId(doc.outputProductId);
        setOutputProductName(doc.outputProduct?.name || "");
        setOutputUnit(doc.outputUnit || "KG");
        setOverheadCost(String(toFiniteNumber(doc.overheadCost)));
        setRemarks(doc.remarks || "");
        const lines = compositionSources(doc);
        const nextMaterials =
          lines.length > 0
            ? lines.map((line) => materialFromConsumption(line))
            : [makeMaterial(doc.outputUnit || "KG")];
        setMaterials(nextMaterials);
        setDocReady(true);
        nextMaterials.forEach((m) => {
          if (m.productId && doc.branchId) {
            void loadBatchesForMaterial(m.rowId, m.productId, doc.branchId, {
              keepDensity: true,
            });
          }
        });
      } catch (err: unknown) {
        if (cancelled) return;
        setDocReady(false);
        setLoadError(
          err instanceof Error ? err.message : "Failed to load blending document"
        );
      } finally {
        if (!cancelled) setLoadingDoc(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [manufactureId, loadBatchesForMaterial]);

  const handleProductChange = (rowId: string, productId: string) => {
    const product = products.find((p) => p.id === productId);
    setMaterials((prev) =>
      prev.map((m) =>
        m.rowId === rowId
          ? {
              ...m,
              productId,
              density: product?.density != null ? String(product.density) : "",
              allocations: [],
              targetQty: "",
              fifoApplied: false,
            }
          : m
      )
    );
    void loadBatchesForMaterial(rowId, productId, branchId);
  };

  const handleBatchQtyChange = (
    rowId: string,
    batchId: string,
    quantity: string
  ) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.rowId !== rowId) return m;
        const allocations = m.allocations.map((a) =>
          a.batchId === batchId ? { ...a, quantity } : a
        );
        const allocated = allocatedTotal(allocations);
        return {
          ...m,
          allocations,
          targetQty: allocated > 0 ? formatManufactureQty(allocated) : "",
          fifoApplied: false,
        };
      })
    );
  };

  const handleTargetQtyChange = (rowId: string, targetQty: string) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.rowId === rowId ? { ...m, targetQty, fifoApplied: false } : m
      )
    );
  };

  const handleFifo = (rowId: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.rowId !== rowId) return m;
        const allocatedNow = allocatedTotal(m.allocations);
        const target = Number(m.targetQty) || allocatedNow || 0;
        if (!(target > 0) || m.allocations.length === 0) return m;
        const allocations = fifoAllocate(m.allocations, m.unit, target);
        const allocated = allocatedTotal(allocations);
        return {
          ...m,
          allocations,
          targetQty: allocated > 0 ? formatManufactureQty(allocated) : m.targetQty,
          fifoApplied: true,
        };
      })
    );
  };

  const handleExcludeBatch = (rowId: string, batchId: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.rowId !== rowId) return m;
        const allocations = m.allocations.filter((a) => a.batchId !== batchId);
        const allocated = allocatedTotal(allocations);
        return {
          ...m,
          allocations,
          targetQty: allocated > 0 ? formatManufactureQty(allocated) : "",
          fifoApplied: false,
        };
      })
    );
  };

  const handleBranchChange = (value: string) => {
    setBranchId(value);
    setMaterials((prev) =>
      prev.map((m) => ({
        ...m,
        allocations: [],
        targetQty: "",
        fifoApplied: false,
      }))
    );
    setTimeout(() => {
      setMaterials((current) => {
        current.forEach((m) => {
          if (m.productId) void loadBatchesForMaterial(m.rowId, m.productId, value);
        });
        return current;
      });
    }, 0);
  };

  const handleOutputUnitChange = (unit: ProductUnit) => {
    setOutputUnit(unit);
    setMaterials((prev) =>
      prev.map((m) => ({ ...m, unit, fifoApplied: false }))
    );
  };

  const densityField = useDensityFieldError(materials);
  const parsedItems = React.useMemo(() => {
    const items: Array<{
      productId: string;
      batchId: string;
      quantity: number;
      unit: ProductUnit;
      density: number;
      densityOverride?: number;
      purchasePrice: number;
      available: number;
      batchNo: string;
      unavailable: boolean;
    }> = [];
    for (const m of materials) {
      if (!m.productId) continue;
      const materialDensity = m.density === "" ? null : Number(m.density);
      for (const a of m.allocations) {
        const qty = Number(a.quantity) || 0;
        if (!(qty > 0)) continue;
        items.push({
          productId: m.productId,
          batchId: a.batchId,
          quantity: qty,
          unit: m.unit,
          density: materialDensity ?? (a.density == null ? 0 : Number(a.density)),
          densityOverride: materialDensity ?? undefined,
          purchasePrice: a.purchasePrice,
          available: availableForUnit(a, m.unit),
          batchNo: a.batchNo,
          unavailable: a.unavailable === true,
        });
      }
    }
    return items;
  }, [materials]);

  const outputQty = sumQuantities(parsedItems);
  const localDensity = calcOutputDensity(parsedItems);
  const localRm = calcRmCost(parsedItems);
  const overhead = Math.max(0, Number(overheadCost) || 0);
  const localTotal = calcTotalCost(localRm, overhead);
  const localUnit = calcUnitCost(localTotal, outputQty);

  const clientErrors = React.useMemo(() => {
    const errors: string[] = [];
    for (const material of materials) {
      const error = densityError(material.density);
      if (error) errors.push(error);
      for (const allocation of material.allocations) {
        const allocationError = densityError(allocation.density);
        if (material.density === "" && allocationError) errors.push(allocationError);
      }
    }
    if (!branchId) errors.push("Branch is required");
    if (!outputProductId) errors.push("Output product is required");
    if (parsedItems.length === 0) errors.push("Add at least one composition material");
    if (parsedItems.some((i) => i.unit !== outputUnit)) {
      errors.push("All composition units must match the output unit");
    }
    if (outputProductId && parsedItems.some((i) => i.productId === outputProductId)) {
      errors.push("Output product cannot also be an input material");
    }
    const seen = new Set<string>();
    for (const item of parsedItems) {
      const key = `${item.productId}:${item.batchId}`;
      if (seen.has(key)) {
        errors.push("Duplicate product + batch pairs are not allowed");
        break;
      }
      seen.add(key);
    }
    for (const item of parsedItems) {
      if (item.unavailable) continue;
      if (item.quantity > item.available + 1e-9) {
        errors.push(
          `Quantity exceeds available stock on batch ${item.batchNo || item.batchId}`
        );
        break;
      }
    }
    if (overhead < 0) errors.push("Overhead cannot be negative");
    return errors;
  }, [branchId, outputProductId, outputUnit, parsedItems, overhead, materials]);

  const payloadBody = React.useMemo(
    () => ({
      branchId,
      outputProductId,
      outputQuantity: outputQty,
      outputUnit,
      overheadCost: overhead,
      remarks: remarks.trim() || undefined,
      items: parsedItems.map((i) => ({
        productId: i.productId,
        batchId: i.batchId,
        quantity: i.quantity,
        unit: i.unit,
        density: i.densityOverride,
      })),
    }),
    [branchId, outputProductId, outputQty, outputUnit, overhead, remarks, parsedItems]
  );

  const payloadKey = React.useMemo(() => JSON.stringify(payloadBody), [payloadBody]);

  // Debounced preview when form is complete
  React.useEffect(() => {
    if (isEdit && !docReady) {
      setPreview(null);
      return;
    }
    if (clientErrors.length > 0) {
      setPreview(null);
      return;
    }
    if (
      payloadBody.items.length === 0 ||
      !payloadBody.branchId ||
      !payloadBody.outputProductId ||
      !(payloadBody.outputQuantity > 0)
    ) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreviewing(true);
      try {
        const res = await manufacturingApi.preview(payloadBody);
        if (!cancelled && res.success && res.data) {
          setPreview(res.data);
        } else if (!cancelled) {
          setPreview(null);
          densityField.report(res.message);
          if (res.message) addToast(res.message, "error");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setPreview(null);
          densityField.report(err);
          addToast(
            err instanceof Error ? err.message : "Preview failed",
            "error"
          );
        }
      } finally {
        if (!cancelled) setPreviewing(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // payloadKey captures body changes without re-firing on identity alone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey, clientErrors.length, addToast, isEdit, docReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (clientErrors.length > 0) {
      addToast(clientErrors[0], "error");
      return;
    }
    if (!quantitiesMatch(outputQty, sumQuantities(parsedItems))) {
      addToast("Output quantity must equal the sum of composition quantities", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = isEdit
        ? await manufacturingApi.updateManufacture(manufactureId!, payloadBody)
        : await manufacturingApi.createManufacture(payloadBody);
      if (res.success && res.data?.manufacture) {
        addToast(isEdit ? "Blending draft updated" : "Blending draft created", "success");
        router.push("/manufacturing/manufactures");
      } else {
        densityField.report(res.message);
        const message = res.message || (isEdit ? "Failed to update blending" : "Failed to create blending");
        addToast(message, "error");
        if (isEdit && /only draft/i.test(message)) {
          setReadOnly(true);
          setLockMessage(message);
        }
      }
    } catch (err: unknown) {
      densityField.report(err);
      const message =
        err instanceof Error
          ? err.message
          : isEdit
            ? "Failed to update blending"
            : "Failed to create blending";
      addToast(message, "error");
      if (isEdit && /only draft/i.test(message)) {
        setReadOnly(true);
        setLockMessage(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!canView && !hasModulePermission(permissions, "BLENDING", "VIEW")) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            You do not have permission to create blending documents.
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  if (!canWrite && !hasModulePermission(permissions, "BLENDING", "WRITE")) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            You do not have write access for Manufacturing.
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  const shortages = previewShortages(preview);
  const canSave =
    !readOnly &&
    docReady &&
    clientErrors.length === 0 &&
    outputQty > 0 &&
    (!preview || preview.canManufacture !== false);

  const branchSelectOptions: DataSelectOption[] =
    branchId && !branchOptions.some((o) => o.value === branchId)
      ? [{ value: branchId, label: branchLabel || branchId }, ...branchOptions]
      : branchOptions;

  const outputSelectOptions = productOptions(outputProducts);
  const outputOptions: DataSelectOption[] =
    outputProductId && !outputSelectOptions.some((o) => o.value === outputProductId)
      ? [
          { value: outputProductId, label: outputProductName || outputProductId },
          ...outputSelectOptions,
        ]
      : outputSelectOptions;

  if (isEdit && loadingDoc) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/manufacturing/manufactures")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Manufacturing
        </Button>
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            Loading blending document…
          </CardContent>
        </Card>
        <ToastContainer />
      </div>
    );
  }

  if (isEdit && loadError) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/manufacturing/manufactures")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Manufacturing
        </Button>
        <Card>
          <CardContent className="py-12 text-center text-gray-500">{loadError}</CardContent>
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
        onClick={() => router.push("/manufacturing/manufactures")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Manufacturing
      </Button>

      <PageHeader
        title={isEdit ? "Edit Blending" : "Create Blending"}
        description={
          isEdit
            ? "Update this draft. Saving replaces the full composition."
            : "Draft a blending document with composition materials, then approve to consume batches and produce output stock."
        }
      />

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {lockMessage && (
          <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm text-amber-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {lockMessage}
          </div>
        )}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Factory className="h-5 w-5 text-blue-600" />
              Header
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Branch *</Label>
              <DataSelect
                value={branchId}
                onChange={handleBranchChange}
                options={branchSelectOptions}
                placeholder={loadingMeta ? "Loading branches…" : "Select Branch"}
                searchable
                clearable={!isSingleBranch && !readOnly}
                disabled={readOnly || isSingleBranch || loadingMeta}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Input value="BLENDING" readOnly disabled className="bg-gray-50 font-mono" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Composition (inputs)</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={readOnly}
              onClick={() =>
                setMaterials((prev) => [...prev, makeMaterial(outputUnit)])
              }
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Material
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {!branchId && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                Select a branch first so available batches can be loaded.
              </p>
            )}
            {materials.map((material, index) => {
              const allocated = material.allocations.reduce(
                (sum, a) => sum + (Number(a.quantity) || 0),
                0
              );
              const selectedProduct = products.find((p) => p.id === material.productId);
              const productSellPrice = Number(selectedProduct?.sellPricePerUnit) || 0;
              const avgBatchPrice =
                material.allocations.length > 0
                  ? material.allocations.reduce((s, a) => s + (Number(a.purchasePrice) || 0), 0) /
                    material.allocations.length
                  : 0;
              return (
                <div
                  key={material.rowId}
                  className="rounded-lg border border-gray-200 overflow-hidden"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 bg-gray-50">
                    <div className="md:col-span-3 space-y-1">
                      <Label className="text-xs text-gray-500">
                        Product {index + 1} *
                      </Label>
                      <DataSelect
                        value={material.productId}
                        onChange={(v) => handleProductChange(material.rowId, v)}
                        options={(() => {
                          const options = productOptions(inputProducts);
                          if (
                            material.productId &&
                            !options.some((o) => o.value === material.productId)
                          ) {
                            return [
                              {
                                value: material.productId,
                                label: material.productName || material.productId,
                              },
                              ...options,
                            ];
                          }
                          return options;
                        })()}
                        placeholder="Select product"
                        searchable
                        clearable={!readOnly}
                        disabled={readOnly || !branchId}
                      />
                    </div>
                    <div className="md:col-span-2 space-y-1">
                      <Label className="text-xs text-gray-500">Sell price / unit</Label>
                      <div className="h-10 px-3 inline-flex w-full items-center rounded-md border bg-white text-sm font-medium text-gray-900 tabular-nums">
                        {material.productId
                          ? productSellPrice > 0
                            ? formatCurrency(productSellPrice)
                            : "—"
                          : "—"}
                      </div>
                    </div>
                    <div className="md:col-span-2 space-y-1">
                      <Label className="text-xs text-gray-500">Density</Label>
                      <Input
                        density
                        error={densityField.error}
                        min="0.0001"
                        type="number"
                        step="0.0001"
                        value={material.density}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((m) =>
                              m.rowId === material.rowId
                                ? { ...m, density: e.target.value }
                                : m
                            )
                          )
                        }
                        placeholder="—"
                        className="h-10"
                        disabled={readOnly}
                      />
                    </div>
                    <div className="md:col-span-1 space-y-1">
                      <Label className="text-xs text-gray-500">Unit *</Label>
                      <select
                        value={material.unit}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((m) =>
                              m.rowId === material.rowId
                                ? {
                                    ...m,
                                    unit: e.target.value as ProductUnit,
                                    fifoApplied: false,
                                  }
                                : m
                            )
                          )
                        }
                        className="h-10 w-full border border-gray-200 rounded-md px-3 text-sm bg-white disabled:bg-gray-50"
                        disabled={readOnly}
                      >
                        <option value="KG">KG</option>
                        <option value="LTR">LTR</option>
                      </select>
                    </div>
                    <div className="md:col-span-3 space-y-1">
                      <Label className="text-xs text-gray-500">Total quantity</Label>
                      <div className="flex gap-1">
                        <Input
                          type="number"
                          min="0"
                          step="0.001"
                          value={
                            material.targetQty ||
                            (allocated > 0 ? formatManufactureQty(allocated) : "")
                          }
                          onChange={(e) =>
                            handleTargetQtyChange(material.rowId, e.target.value)
                          }
                          placeholder="Qty"
                          className="h-10"
                          disabled={readOnly}
                        />
                        <Button
                          type="button"
                          variant={material.fifoApplied ? "default" : "outline"}
                          className={
                            material.fifoApplied
                              ? "bg-green-600 hover:bg-green-700 text-white shrink-0"
                              : "shrink-0"
                          }
                          disabled={
                            readOnly ||
                            !material.allocations.length ||
                            !(
                              Number(
                                material.targetQty ||
                                  (allocated > 0 ? allocated : 0)
                              ) > 0
                            )
                          }
                          onClick={() => handleFifo(material.rowId)}
                        >
                          FIFO
                        </Button>
                      </div>
                    </div>
                    <div className="md:col-span-1 flex items-end justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-800 hover:bg-red-50"
                        disabled={readOnly || materials.length <= 1}
                        onClick={() =>
                          setMaterials((prev) =>
                            prev.length <= 1
                              ? prev
                              : prev.filter((m) => m.rowId !== material.rowId)
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {material.productId && material.allocations.length > 0 && (
                    <p className="px-3 pb-2 text-[11px] text-gray-500 bg-gray-50">
                      Avg batch purchase price:{" "}
                      <span className="font-medium text-gray-700 tabular-nums">
                        {formatCurrency(avgBatchPrice)}
                      </span>{" "}
                      / {material.unit}
                    </p>
                  )}

                  <div className="p-3 border-t bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Batch allocations
                      </p>
                      <span className="text-[11px] text-gray-500">
                        {material.allocations.length} batch
                        {material.allocations.length === 1 ? "" : "es"} available
                      </span>
                    </div>

                    {material.batchesLoading ? (
                      <p className="text-xs text-gray-500 italic">Loading batches…</p>
                    ) : material.productId && material.allocations.length === 0 ? (
                      <p className="text-xs text-gray-500 italic">
                        No outstanding batches for this product in the selected branch.
                      </p>
                    ) : !material.productId ? (
                      <p className="text-xs text-gray-500 italic">
                        Select a product to load its batches.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <BatchScrollRoll itemCount={material.allocations.length}>
                          {material.allocations.map((alloc, batchIndex) => {
                            const cap = availableForUnit(alloc, material.unit);
                            const dens =
                              alloc.density != null
                                ? alloc.density
                                : material.density
                                  ? Number(material.density)
                                  : null;
                            const price = Number(alloc.purchasePrice) || 0;
                            const lineQty = Number(alloc.quantity) || 0;
                            const lineCost = price * lineQty;
                            return (
                              <div
                                key={alloc.batchId}
                                className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                              >
                                <div className="md:col-span-4">
                                  {batchIndex === 0 && (
                                    <Label className="text-xs text-gray-500">Batch</Label>
                                  )}
                                  <div className="h-9 px-3 inline-flex w-full items-center justify-between gap-3 rounded-md border bg-gray-50 text-sm text-gray-700">
                                    <span className="font-mono truncate">
                                      Batch {alloc.batchNo || alloc.batchId.slice(0, 8)}
                                    </span>
                                    <span className="shrink-0 text-[11px] text-gray-500">
                                      {alloc.unavailable
                                        ? "Not in current stock"
                                        : `Avail ${formatManufactureQty(cap)} ${material.unit}`}
                                    </span>
                                  </div>
                                </div>
                                <div className="md:col-span-2">
                                  {batchIndex === 0 && (
                                    <Label className="text-xs text-gray-500">
                                      Purchase price
                                    </Label>
                                  )}
                                  <div className="h-9 px-3 inline-flex w-full items-center rounded-md border bg-gray-50 text-sm font-medium text-gray-900 tabular-nums">
                                    {price > 0 ? formatCurrency(price) : "—"}
                                  </div>
                                </div>
                                <div className="md:col-span-2">
                                  {batchIndex === 0 && (
                                    <Label className="text-xs text-gray-500">Density</Label>
                                  )}
                                  <div className="h-9 px-3 inline-flex w-full items-center rounded-md border bg-gray-50 text-sm text-gray-700 tabular-nums">
                                    {dens != null && Number.isFinite(dens) ? dens : "—"}
                                  </div>
                                </div>
                                <div className="md:col-span-2">
                                  {batchIndex === 0 && (
                                    <Label className="text-xs text-gray-500">
                                      Qty {material.unit}
                                    </Label>
                                  )}
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.001"
                                    value={alloc.quantity}
                                    onChange={(e) =>
                                      handleBatchQtyChange(
                                        material.rowId,
                                        alloc.batchId,
                                        e.target.value
                                      )
                                    }
                                    className="h-9 text-sm text-right px-2"
                                    placeholder="0"
                                    disabled={readOnly}
                                  />
                                </div>
                                <div className="md:col-span-1">
                                  {batchIndex === 0 && (
                                    <Label className="text-xs text-gray-500">Cost</Label>
                                  )}
                                  <div className="h-9 px-2 inline-flex w-full items-center justify-end rounded-md border bg-white text-xs font-medium text-gray-800 tabular-nums">
                                    {lineQty > 0 ? formatCurrency(lineCost) : "—"}
                                  </div>
                                </div>
                                <div className="md:col-span-1 flex justify-end">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      handleExcludeBatch(material.rowId, alloc.batchId)
                                    }
                                    className="text-red-600 hover:text-red-800 hover:bg-red-50"
                                    title="Exclude this batch"
                                    disabled={readOnly}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </BatchScrollRoll>
                        <div className="flex justify-end text-xs text-gray-600">
                          <span
                            className={
                              allocated > 0 ? "text-emerald-600" : "text-gray-500"
                            }
                          >
                            Total allocated:{" "}
                            <strong>
                              {formatManufactureQty(allocated)} {material.unit}
                            </strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-gray-500">
              Enter quantity on one or more batches under each product. Same product can
              use multiple batches.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Output</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label>Output product *</Label>
              <DataSelect
                value={outputProductId}
                onChange={(id) => {
                  setOutputProductId(id);
                  setOutputProductName(products.find((p) => p.id === id)?.name || "");
                }}
                options={outputOptions}
                placeholder="Select manufactured / both product"
                searchable
                clearable={!readOnly}
                disabled={readOnly}
              />
            </div>
            <div className="space-y-2">
              <Label>Output unit *</Label>
              <select
                value={outputUnit}
                onChange={(e) => handleOutputUnitChange(e.target.value as ProductUnit)}
                className="h-10 w-full border border-gray-200 rounded-md px-3 text-sm bg-white disabled:bg-gray-50"
                disabled={readOnly}
              >
                <option value="KG">KG</option>
                <option value="LTR">LTR</option>
              </select>
              <p className="text-[11px] text-gray-500">
                Changing unit syncs composition row units.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Output quantity</Label>
              <Input
                value={outputQty > 0 ? formatManufactureQty(outputQty) : ""}
                readOnly
                disabled
                className="bg-gray-50 font-mono"
              />
              <p className="text-[11px] text-gray-500">Auto-sum of composition quantities</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Additional Cost</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="overhead">Overhead / additional cost</Label>
              <Input
                id="overhead"
                type="number"
                min="0"
                step="0.01"
                value={overheadCost}
                onChange={(e) => setOverheadCost(e.target.value)}
                disabled={readOnly}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks / description</Label>
              <Textarea
                id="remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
                placeholder="Optional notes for this blending run"
                disabled={readOnly}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cost preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="rounded-md bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Output density</p>
                <p className="font-mono font-semibold">
                  {(preview?.outputDensity ?? localDensity).toFixed(4)}
                </p>
              </div>
              <div className="rounded-md bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Raw Material Cost</p>
                <p className="font-mono font-semibold">
                  {formatCurrency(preview ? previewRmCost(preview) : localRm)}
                </p>
              </div>
              <div className="rounded-md bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Total cost</p>
                <p className="font-mono font-semibold">
                  {formatCurrency(preview ? previewTotalCost(preview) : localTotal)}
                </p>
              </div>
              <div className="rounded-md bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Unit cost</p>
                <p className="font-mono font-semibold">
                  {formatCurrency(preview ? previewUnitCost(preview) : localUnit)}
                  {outputUnit ? ` / ${outputUnit}` : ""}
                </p>
              </div>
            </div>

            {previewing && (
              <p className="text-xs text-gray-500">Checking stock with preview API…</p>
            )}

            {preview && preview.canManufacture && (
              <div className="bg-green-50 border border-green-200 rounded-md p-3 text-sm text-green-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Stock looks sufficient — draft can be created.
              </div>
            )}

            {shortages.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3 text-sm space-y-1">
                <p className="font-medium text-red-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Insufficient stock
                </p>
                <ul className="list-disc pl-5 text-red-800">
                  {shortages.map((s, i) => (
                    <li key={i}>
                      {s.productName || s.productId}
                      {s.batchNo ? ` (${s.batchNo})` : ""}: need{" "}
                      {formatManufactureQty(s.requiredQuantity)} {s.unit}, have{" "}
                      {formatManufactureQty(s.availableQuantity)}, short{" "}
                      {formatManufactureQty(s.shortage)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {clientErrors.length > 0 && (
              <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 list-disc pl-5 space-y-0.5">
                {clientErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/manufacturing/manufactures")}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" loading={submitting} disabled={!canSave || submitting}>
                <Save className="h-4 w-4 mr-2" />
                {isEdit ? "Save Changes" : "Create Draft"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <ToastContainer />
    </div>
  );
}

export default function CreateBlendingPage() {
  return <BlendingForm />;
}
