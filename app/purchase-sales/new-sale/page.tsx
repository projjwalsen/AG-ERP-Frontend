"use client";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { Receipt, ArrowLeft, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppDispatch } from "@/app/store/hooks";
import { createSale } from "@/app/store/salesSlice";
import { agencyApi } from "@/app/services/agency.service";
import { productApi } from "@/app/services/product.service";
import { branchApi } from "@/app/services/branch.service";
import { bankApi, type BankAccount } from "@/app/services/bank.service";
import { inventoryApi } from "@/app/services/inventory.service";
import { journalCategoryApi } from "@/app/services/journal.service";
import {
  salesApi,
  type SaleTransportDetails,
} from "@/app/services/sales.service";
import {
  salesOrderApi,
  type SalesOrderInvoiceEntry,
} from "@/app/services/sales-order.service";
import { Agency } from "@/app/types/agency";
import { Product, type ProductUnit } from "@/app/types/product";
import { Branch } from "@/app/types/branch";
import type { JournalCategory } from "@/app/types/journal";
import { useRouter } from "next/navigation";
import { ApplyAdvanceChoice } from "@/app/transactions/components/ApplyAdvanceChoice";
import { InvoiceAdvanceNote } from "@/app/transactions/components/InvoiceAdvanceNote";
import { transactionApi } from "@/app/services/transaction.service";
import type { ApplicableAdvancePreview } from "@/app/types/transaction";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ReverseChargeSection } from "@/components/reverse-charge";
import { agencyAssignedToBranch, productAssignedToBranch } from "@/components/branch-picker";
import { agencyAddressOptions, defaultAddressId } from "@/lib/agency-address";
import {
  allocateBatches,
  allocatedQuantity,
  availableInUnit,
  formatQuantity,
  type SaleBatchAllocation,
} from "@/lib/sale-allocation";

interface SaleItem {
  id: string;
  productId: string;
  unit: ProductUnit;
  /** Display-only: name of the currently selected product. */
  productName?: string;
  /** Sale price per unit; sent to the backend as the optional
   * `unitPrice` override. */
  salePrice: number;
  /** Backend-computed; we keep it on the UI for the summary totals. */
  gst: number | null;
  batches: SaleBatchAllocation[];
  /** What the sales order asked for, to compare with the allocated quantity. */
  ordered?: { quantity: number; unit: ProductUnit };
  assetName?: string;
  quantity?: number;
}

const emptyTransport: SaleTransportDetails = {
  purchaseOrderNo: "",
  purchaseOrderDate: "",
  receiptNoteNo: "",
  receiptNoteDate: "",
  lrNo: "",
  dispatchThrough: "",
  destination: "",
  vehicleOrFlightNo: "",
  transporterId: "",
  transporterName: "",
  billOfLadingNo: "",
  portOfLoading: "",
  portOfDischarge: "",
  countryTo: "",
  billOfEntryNo: "",
  billOfEntryDate: "",
  portCode: "",
};

function compactTransport(
  t: SaleTransportDetails
): SaleTransportDetails | undefined {
  const cleaned: SaleTransportDetails = {};
  let dirty = false;
  (Object.keys(emptyTransport) as Array<keyof SaleTransportDetails>).forEach(
    (k) => {
      const v = t[k];
      if (typeof v === "string" && v.trim() !== "") {
        cleaned[k] = v.trim();
        dirty = true;
      } else if (typeof v === "string") {
        cleaned[k] = "";
      }
    }
  );
  return dirty ? cleaned : undefined;
}

// The branch state code is read from the first two digits of the branch
// GSTIN (e.g. "27..." = Maharashtra) — it is never assumed or hardcoded.
// Only when the branch has no usable GSTIN do we fall back to its stored
// stateCode.
function getBranchStateCode(branch?: {
  gstin?: string | null;
  stateCode?: string | null;
} | null): string | undefined {
  const fromGstin = branch?.gstin?.trim().slice(0, 2);
  if (fromGstin && /^\d{2}$/.test(fromGstin)) return fromGstin;
  return branch?.stateCode?.trim() || undefined;
}

export default function NewSalePage() {
  const router = useRouter();
  const { addToast } = useToast();
  const dispatch = useAppDispatch();

  const [agencies, setAgencies] = React.useState<Agency[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [loadingBatches, setLoadingBatches] = React.useState<{
    [key: string]: boolean;
  }>({});
  const [loading, setLoading] = React.useState(false);
  const [attachmentFile, setAttachmentFile] = React.useState<File | null>(null);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccount[]>([]);
  const [salesOrders, setSalesOrders] = React.useState<
    { id: string; soNo: string; soDate?: string; orderType?: string | null; agency?: { name?: string } }[]
  >([]);
  const [selectedSalesOrderId, setSelectedSalesOrderId] = React.useState("");
  const [invoiceEntry, setInvoiceEntry] = React.useState<SalesOrderInvoiceEntry | null>(null);
  const [invoiceEntryLoading, setInvoiceEntryLoading] = React.useState(false);
  const [applyAdvance, setApplyAdvance] = React.useState(false);
  const [advancePreview, setAdvancePreview] = React.useState<ApplicableAdvancePreview | null>(null);
  const [advancePreviewLoading, setAdvancePreviewLoading] = React.useState(false);
  // Addresses the user picked. They only count for the customer they were picked for.
  const [pickedAddresses, setPickedAddresses] = React.useState<{
    agencyId: string;
    billing?: string;
    shipping?: string;
  }>({ agencyId: "" });

  const [formData, setFormData] = React.useState({
    agencyId: "",
    branchId: "",
    remarks: "",
    deliveryNote: "",
    suppliersRef: "",
    otherReference: "",
    buyerOrderNo: "",
    buyerOrderDate: "",
    despatchDocNo: "",
    despatchDocDate: "",
    despatchThrough: "",
    destination: "",
    invoiceDate: "",
    supplierInvoiceDate: "",
    irn: "",
    ackNo: "",
    ackDate: "",
    qrCodeImage: "",
    modeOfPayment: "",
    referenceNo: "",
    referenceDate: "",
    bankAccountId: "",
  });

  useDefaultBranch(branches, formData.branchId, (branchId) => setFormData((prev) => ({ ...prev, branchId })));
  const [taxFlags, setTaxFlags] = React.useState({
    isTdsApplicable: "" as "" | "yes" | "no",
    tdsPercent: 0,
    tdsCategoryId: "",
    isTcsApplicable: "" as "" | "yes" | "no",
    tcsPercent: 0,
    tcsCategoryId: "",
  });
  const [isRcm, setIsRcm] = React.useState(false);
  const [tdsLedgers, setTdsLedgers] = React.useState<JournalCategory[]>([]);
  const [tcsLedgers, setTcsLedgers] = React.useState<JournalCategory[]>([]);

  React.useEffect(() => {
    if (taxFlags.isTdsApplicable !== "yes") return;
    journalCategoryApi.listTax("TDS").then((res) => {
      if (res.success) setTdsLedgers(res.data?.categories || []);
    }).catch(() => addToast("Failed to load TDS ledgers", "error"));
  }, [taxFlags.isTdsApplicable, addToast]);

  React.useEffect(() => {
    if (taxFlags.isTcsApplicable !== "yes") return;
    journalCategoryApi.listTax("TCS").then((res) => {
      if (res.success) setTcsLedgers(res.data?.categories || []);
    }).catch(() => addToast("Failed to load TCS ledgers", "error"));
  }, [taxFlags.isTcsApplicable, addToast]);

  const [transport, setTransport] =
    React.useState<SaleTransportDetails>({ ...emptyTransport });

  const [items, setItems] = React.useState<SaleItem[]>([
    {
      id: "1",
      productId: "",
      productName: "",
      unit: "KG",
      salePrice: 0,
      gst: null,
      batches: [],
    },
  ]);

  React.useEffect(() => {
    if (!formData.branchId) {
      setBankAccounts([]);
      return;
    }
    let cancelled = false;
    bankApi
      .getByBranch(formData.branchId)
      .then((response) => {
        if (!cancelled) setBankAccounts(response.success ? response.data || [] : []);
      })
      .catch(() => {
        if (!cancelled) setBankAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [formData.branchId]);

  React.useEffect(() => {
    fetchData();
  }, []);

  const formatDateInput = (value?: string | null): string => {
    if (!value) return "";
    return value.slice(0, 10);
  };

  const fetchData = async () => {
    try {
      // Customers: page through CLIENT + BOTH (same pattern as Sales Order
      // create). A single getAll() page + client filter silently drops
      // customers outside the first page — dropdown then looks empty/broken.
      const [branchesRes, clientRes, bothRes, productsRes, openOrders] =
        await Promise.all([
          branchApi.getActive(),
          agencyApi.getAllPages({ type: "CLIENT" }),
          agencyApi.getAllPages({ type: "BOTH" }),
          productApi.getActive(),
          salesOrderApi.getInvoiceable().catch((err) => {
            addToast(err instanceof Error ? err.message : "Failed to load orders", "error");
            return [];
          }),
        ]);

      if (branchesRes.success && branchesRes.data) {
        setBranches(
          Array.isArray(branchesRes.data.branches) ? branchesRes.data.branches : []
        );
      } else if (!branchesRes.success) {
        addToast(branchesRes.message || "Failed to load branches", "error");
      }

      const customerAgencies = [
        ...(clientRes.success && clientRes.data ? clientRes.data.agencies || [] : []),
        ...(bothRes.success && bothRes.data ? bothRes.data.agencies || [] : []),
      ].filter(
        (agency: Agency) => agency.type === "CLIENT" || agency.type === "BOTH"
      );
      setAgencies(
        [...new Map(customerAgencies.map((agency) => [agency.id, agency])).values()].sort(
          (a, b) => a.name.localeCompare(b.name)
        )
      );
      if (!clientRes.success && !bothRes.success) {
        addToast(
          clientRes.message || bothRes.message || "Failed to load customers",
          "error"
        );
      }

      if (productsRes.success && productsRes.data) {
        setProducts(Array.isArray(productsRes.data.products) ? productsRes.data.products : []);
      }
      setSalesOrders(openOrders);
    } catch (err) {
      console.error("Failed to fetch data", err);
      addToast(
        err instanceof Error ? err.message : "Failed to load sales form data",
        "error"
      );
    }
  };

  const handleSalesOrderChange = async (salesOrderId: string) => {
    setSelectedSalesOrderId(salesOrderId);
    setInvoiceEntry(null);

    if (!salesOrderId) {
      setFormData((prev) => ({
        ...prev,
        agencyId: "",
        branchId: "",
        bankAccountId: "",
        buyerOrderNo: "",
        buyerOrderDate: "",
      }));
      setTransport((prev) => ({
        ...prev,
        buyerOrderNo: "",
        buyerOrderDate: "",
        purchaseOrderNo: "",
        purchaseOrderDate: "",
      }));
      setItems([
        {
          id: "1",
          productId: "",
          productName: "",
          unit: "KG",
          salePrice: 0,
          gst: null,
          batches: [],
        },
      ]);
      return;
    }

    setInvoiceEntryLoading(true);
    try {
      const response = await salesOrderApi.getInvoiceEntry(salesOrderId);
      if (!response.success || !response.data) {
        addToast(response.message || "Failed to fetch sales order details", "error");
        return;
      }

      const entry = response.data;
      setInvoiceEntry(entry);
      setFormData((prev) => ({
        ...prev,
        agencyId: entry.agency.id,
        branchId: entry.branch.id,
        bankAccountId: "",
        remarks: prev.remarks || entry.remarks || "",
        buyerOrderNo: entry.soNo,
        buyerOrderDate: formatDateInput(entry.soDate),
      }));
      setTransport((prev) => ({
        ...prev,
        buyerOrderNo: entry.soNo,
        buyerOrderDate: formatDateInput(entry.soDate),
        purchaseOrderNo: entry.soNo,
        purchaseOrderDate: formatDateInput(entry.soDate),
      }));

      if (entry.orderType === "ASSET") {
        setItems(
          entry.items.map((item) => ({
            id: item.salesOrderItemId,
            productId: "",
            productName: item.assetName || item.productName,
            assetName: item.assetName || item.productName,
            unit: "KG" as const,
            salePrice: Number(item.sellingPrice) || 0,
            gst: item.gstPercent == null ? null : Number(item.gstPercent),
            quantity: Number(item.quantity) || Number(item.orderedQuantity) || 0,
            batches: [],
          }))
        );
        return;
      }

      const nextItems: SaleItem[] = entry.items.map((item) => ({
        id: item.salesOrderItemId,
        productId: item.productId || "",
        productName: item.productName,
        unit: item.unit,
        salePrice: Number(item.sellingPrice) || 0,
        gst: Number(item.gstPercent) || null,
        batches: [],
        ordered: {
          quantity: Number(item.quantity) || Number(item.orderedQuantity) || 0,
          unit: item.unit,
        },
      }));
      setItems(
        nextItems.length
          ? nextItems
          : [
              {
                id: "1",
                productId: "",
                productName: "",
                unit: "KG",
                salePrice: 0,
                gst: null,
                batches: [],
              },
            ]
      );
      nextItems.forEach((item) => {
        if (item.productId && entry.branch.id) {
          void fetchAvailableBatches(
            entry.branch.id,
            item.productId,
            item.id,
            item.ordered?.quantity
          );
        }
      });
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to fetch sales order details", "error");
    } finally {
      setInvoiceEntryLoading(false);
    }
  };

  /**
   * Loads the product's stock into its line and fills `wanted` from the oldest
   * batch onwards. The user can change the quantities or remove batches.
   */
  const fetchAvailableBatches = async (
    branchId: string,
    productId: string,
    itemId: string,
    wanted = 0
  ) => {
    if (!productId || !branchId) return;
    setLoadingBatches((prev) => ({ ...prev, [itemId]: true }));
    try {
      const response = await inventoryApi.getAvailableBatches({ productId, branchId });
      if (response.success) {
        const stock = response.data || [];
        setItems((prev) =>
          prev.map((item) =>
            // The user may have picked another product in the meantime.
            item.id === itemId && item.productId === productId
              ? { ...item, batches: allocateBatches(stock, item.unit, wanted) }
              : item
          )
        );
      } else {
        addToast(response.message || "Failed to load batches", "error");
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to load batches", "error");
    } finally {
      setLoadingBatches((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  // Pick the right price for the chosen unit. The Product type carries
  // `sellPricePerUnit` (KG price) and `sellPriceLTR` (litre price); fall
  // back to `sellPricePerUnit` if the per-litre price hasn't been set.
  const getProductPrice = (productId: string, unit: ProductUnit): number => {
    const product = products.find((p) => p.id === productId);
    if (!product) return 0;
    if (unit === "LTR") {
      const ltr = Number(product.sellPriceLTR);
      if (Number.isFinite(ltr) && ltr > 0) return ltr;
    }
    const price = Number(product.sellPricePerUnit) || 0;
    return unit === "MT" ? price * 1000 : price;
  };

  const getProductGST = (productId: string): number | null => {
    const product = products.find((p) => p.id === productId);
    return product && product.applicableGST ? Number(product.applicableGST) : null;
  };

  // GST split rule (same as backend): if the client's state code matches
  // the branch state code — taken from the first two digits of the branch
  // GSTIN — GST is split equally into CGST + SGST; otherwise the whole
  // GST is IGST.
  const selectedAgency = agencies.find((agency) => agency.id === formData.agencyId);
  const selectedBranch = branches.find((branch) => branch.id === formData.branchId);
  // Agency/branch come from the selected SO; fall back to the invoice-entry
  // payload in case the client is not on the first page of the agency list.
  const agencyStateCode =
    (selectedAgency?.stateCode || invoiceEntry?.agency.stateCode)?.trim() || undefined;
  const branchStateCode =
    getBranchStateCode(selectedBranch) || getBranchStateCode(invoiceEntry?.branch);
  const isIntraState = Boolean(
    agencyStateCode && branchStateCode && agencyStateCode === branchStateCode
  );
  const soLocked = Boolean(selectedSalesOrderId);
  const isAssetSale = invoiceEntry?.orderType === "ASSET";

  const billingOptions = agencyAddressOptions(selectedAgency, "BILLING");
  const shippingOptions = agencyAddressOptions(selectedAgency, "SHIPPING");
  const picked = pickedAddresses.agencyId === formData.agencyId ? pickedAddresses : undefined;
  const billingAddressId = picked?.billing ?? defaultAddressId(billingOptions, "BILLING");
  const shippingAddressId = picked?.shipping ?? defaultAddressId(shippingOptions, "SHIPPING");
  const pickAddress = (patch: { billing?: string; shipping?: string }) =>
    setPickedAddresses({ ...picked, ...patch, agencyId: formData.agencyId });

  const splitGst = (
    gst: number | null
  ): { cgst: number; sgst: number; igst: number } => {
    if (!gst) return { cgst: 0, sgst: 0, igst: 0 };
    if (isIntraState) return { cgst: gst / 2, sgst: gst / 2, igst: 0 };
    return { cgst: 0, sgst: 0, igst: gst };
  };

  const handleAddItem = () => {
    const newId = String(Math.max(...items.map((i) => parseInt(i.id) || 0)) + 1);
    setItems([
      ...items,
      {
        id: newId,
        productId: "",
        productName: "",
        unit: "KG",
        salePrice: 0,
        gst: null,
        batches: [],
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length === 1) {
      addToast("At least one item is required", "error");
      return;
    }
    setItems(items.filter((item) => item.id !== id));
  };

  const handleItemChange = (
    id: string,
    field: keyof SaleItem | "batches",
    value: unknown
  ) => {
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id !== id) return item;

        if (field === "productId") {
          const next = value as string;
          const price = getProductPrice(next, item.unit);
          const gst = getProductGST(next);
          const product = products.find((p) => p.id === next);
          if (formData.branchId) {
            fetchAvailableBatches(formData.branchId, next, id);
          }
          return {
            ...item,
            productId: next,
            productName: product?.name ?? "",
            salePrice: price,
            gst,
            batches: [],
            ordered: undefined,
          };
        }
        if (field === "unit") {
          const nextUnit = value as ProductUnit;
          const price = item.productId
            ? getProductPrice(item.productId, nextUnit)
            : item.salePrice;
          return { ...item, unit: nextUnit, salePrice: price };
        }
        if (field === "batches") {
          return { ...item, batches: value as SaleBatchAllocation[] };
        }
        return { ...item, [field]: value as never };
      })
    );
  };

  const handleRemoveBatch = (itemId: string, allocId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, batches: item.batches.filter((b) => b.batchId !== allocId) }
          : item
      )
    );
  };

  /**
   * Distribute a single quantity total across all currently-visible
   * batch allocations equally. Handy when the user types the line
   * total once and wants the backend to split FIFO-wise — we ignore
   * availability caps (the form does too, backend may reject if the
   * per-batch stock is insufficient).
   */
  const distributeTotalAcrossBatches = (itemId: string, total: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        if (item.batches.length === 0) return item;
        // Allocate round-robin until the total is fully distributed.
        let remaining = total;
        const cap = Math.max(1, item.batches.length);
        return {
          ...item,
          batches: item.batches.map((b) => {
            if (remaining <= 0) return { ...b, quantity: 0 };
            const each = Math.floor((remaining / cap) * 100) / 100;
            const take = Math.min(each, remaining);
            remaining = Math.max(0, +(remaining - take).toFixed(2));
            return { ...b, quantity: take };
          }),
        };
      })
    );
  };

  const handleBatchChange = (
    itemId: string,
    allocId: string,
    patch: Partial<SaleBatchAllocation>
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              batches: item.batches.map((b) =>
                b.batchId === allocId ? { ...b, ...patch } : b
              ),
            }
          : item
      )
    );
  };

  const handleTransportChange = (
    field: keyof SaleTransportDetails,
    value: string
  ) => {
    setTransport((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.agencyId || !formData.branchId) {
      addToast("Please select agency and branch", "error");
      return;
    }

    if (!formData.invoiceDate) {
      addToast("Please select an invoice date", "error");
      return;
    }

    /**
     * Flatten the per-card (product + N batches) model down to the
     * backend's flat "one item per (product, batch)" shape. Empty
     * allocations (qty 0) are dropped — the backend would reject
     * them on insufficient stock.
     */
    let saleLines:
      | {
          productId: string;
          batchId: string;
          quantity: number;
          unit: ProductUnit;
          unitPrice?: number;
        }[]
      | undefined;
    if (!isAssetSale) {
      const lineAllocations: {
        productId: string;
        batchId: string;
        quantity: number;
        unit: ProductUnit;
        salePrice: number;
      }[] = [];
      for (const item of items) {
        if (!item.productId) continue;
        for (const b of item.batches) {
          const qty = Number(b.quantity) || 0;
          if (qty <= 0) continue;
          lineAllocations.push({
            productId: item.productId,
            batchId: b.batchId,
            quantity: qty,
            unit: item.unit,
            salePrice: item.salePrice,
          });
        }
      }

      if (lineAllocations.length === 0) {
        addToast(
          "Each line needs at least one batch with a quantity greater than zero.",
          "error"
        );
        return;
      }
      saleLines = lineAllocations.map((l) => ({
        productId: l.productId,
        batchId: l.batchId,
        quantity: l.quantity,
        unit: l.unit,
        ...(l.salePrice && l.salePrice > 0 ? { unitPrice: l.salePrice } : {}),
      }));
    }

    if (isAssetSale && items.length === 0) {
      addToast("Selected sales order has no asset lines", "error");
      return;
    }

    if (attachmentFile && attachmentFile.size > 10 * 1024 * 1024) {
      addToast("Attachment must be 10MB or smaller", "error");
      return;
    }

    setLoading(true);
    try {
      // Round-off is computed from the unrounded grand total in
      // `summaryTotals` — the user doesn't fill it in. We always send
      // the auto-derived value to the backend.

      const created = await dispatch(
        createSale({
          salesOrderId: selectedSalesOrderId || undefined,
          billingAddressId: billingAddressId || undefined,
          shippingAddressId: shippingAddressId || undefined,
          agencyId: formData.agencyId,
          branchId: formData.branchId,
          invoiceDate: formData.invoiceDate,
          otherReference: formData.otherReference.trim() || undefined,
          irn: formData.irn.trim() || undefined,
          ackNo: formData.ackNo.trim() || undefined,
          ackDate: formData.ackDate || undefined,
          qrCodeImage: formData.qrCodeImage.trim() || undefined,
          modeOfPayment: formData.modeOfPayment.trim() || undefined,
          applyAdvance,
          isRcm,
          referenceNo: formData.referenceNo.trim() || undefined,
          referenceDate: formData.referenceDate || undefined,
          roundOffAmount: summaryTotals.roundOff,
          isTdsApplicable:
            taxFlags.isTdsApplicable === "" ? null : taxFlags.isTdsApplicable === "yes",
          tdsPercent:
            taxFlags.isTdsApplicable === "yes" ? taxFlags.tdsPercent : null,
          tdsAmount:
            taxFlags.isTdsApplicable === "yes" ? summaryTotals.tdsAmount : null,
          tdsCategoryId:
            taxFlags.isTdsApplicable === "yes" ? taxFlags.tdsCategoryId || null : null,
          isTcsApplicable:
            taxFlags.isTcsApplicable === "" ? null : taxFlags.isTcsApplicable === "yes",
          tcsPercent:
            taxFlags.isTcsApplicable === "yes" ? taxFlags.tcsPercent : null,
          tcsAmount:
            taxFlags.isTcsApplicable === "yes" ? summaryTotals.tcsAmount : 0,
          tcsCategoryId:
            taxFlags.isTcsApplicable === "yes" ? taxFlags.tcsCategoryId || null : null,
          bankAccountId: formData.bankAccountId || undefined,
          remarks: formData.remarks.trim() || undefined,
          deliveryNote: formData.deliveryNote.trim() || undefined,
          suppliersRef: formData.suppliersRef.trim() || undefined,
          buyerOrderNo: formData.buyerOrderNo.trim() || undefined,
          buyerOrderDate: formData.buyerOrderDate || undefined,
          despatchDocNo: formData.despatchDocNo.trim() || undefined,
          despatchDocDate: formData.despatchDocDate || undefined,
          despatchThrough: formData.despatchThrough.trim() || undefined,
          destination: formData.destination.trim() || undefined,
          transport: compactTransport(transport),
          items: saleLines,
        })
      ).unwrap();

      if (attachmentFile && created?.id) {
        try {
          await salesApi.uploadAttachment(created.id, attachmentFile);
        } catch (uploadErr: unknown) {
          const uploadMsg =
            uploadErr instanceof Error
              ? uploadErr.message
              : "Attachment upload failed";
          addToast(
            `Sales invoice created, but attachment upload failed: ${uploadMsg}`,
            "error"
          );
          router.push("/purchase-sales?tab=sale");
          return;
        }
      }

      addToast("Sales invoice created successfully", "success");
      router.push("/purchase-sales?tab=sale");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "string"
          ? err
          : "Failed to create sales invoice";
      addToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const summaryTotals = React.useMemo(() => {
    let totalAmount = 0;
    let totalGSTAmount = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isAssetSale && invoiceEntry) {
      totalAmount = Number(invoiceEntry.subtotalAmount) || 0;
      cgstAmount = isIntraState ? Number(invoiceEntry.cgstAmount) || 0 : 0;
      sgstAmount = isIntraState ? Number(invoiceEntry.sgstAmount) || 0 : 0;
      igstAmount = isIntraState ? 0 : Number(invoiceEntry.igstAmount) || 0;
      totalGSTAmount = cgstAmount + sgstAmount + igstAmount;
    } else items.forEach((item) => {
      if (!item.productId) return;
      const itemTotal = item.batches.reduce(
        (sum, b) => sum + (Number(b.quantity) || 0),
        0
      );
      const amount = itemTotal * item.salePrice;
      const { cgst, sgst, igst } = splitGst(item.gst);
      const gstAmount = (amount * (cgst + sgst + igst)) / 100;
      totalAmount += amount;
      totalGSTAmount += gstAmount;
      cgstAmount += (amount * cgst) / 100;
      sgstAmount += (amount * sgst) / 100;
      igstAmount += (amount * igst) / 100;
    });

    const totalWithGST = totalAmount + totalGSTAmount;
    // Auto round-off to the nearest whole rupee. Negative when the
    // fraction is < 0.5, positive when ≥ 0.5 (e.g. 1234.43 → -0.43,
    // 1234.78 → +0.22). Surfaced read-only in the summary.
    // A reverse-charge bill is exactly the taxable value, so it is not rounded.
    const roundedTotal = isRcm ? Number(totalWithGST.toFixed(2)) : Math.round(totalWithGST);
    const roundOff = isRcm ? 0 : Number((roundedTotal - totalWithGST).toFixed(2));
    // What the customer owes. Under reverse charge the GST goes to the government.
    const billValue = isRcm ? Number(totalAmount.toFixed(2)) : roundedTotal;
    const tdsAmount =
      taxFlags.isTdsApplicable === "yes"
        ? Number(((totalWithGST * (taxFlags.tdsPercent || 0)) / 100).toFixed(2))
        : 0;
    const tcsAmount =
      taxFlags.isTcsApplicable === "yes"
        ? Number(((totalWithGST * (taxFlags.tcsPercent || 0)) / 100).toFixed(2))
        : 0;

    return {
      totalAmount,
      totalGSTAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalWithGST,
      roundOff,
      roundedTotal,
      billValue,
      tdsAmount,
      tcsAmount,
    };
    // splitGst closes over isIntraState, so it is a dependency via that flag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, isIntraState, isRcm, taxFlags, isAssetSale, invoiceEntry]);

  React.useEffect(() => {
    if (!applyAdvance || !formData.agencyId || !formData.branchId) {
      setAdvancePreview(null);
      return;
    }
    let cancelled = false;
    setAdvancePreviewLoading(true);
    transactionApi.applicableAdvances({
      agencyId: formData.agencyId,
      branchId: formData.branchId,
      direction: "INWARD",
      salesOrderId: selectedSalesOrderId || undefined,
      invoiceTotal: summaryTotals.billValue,
      applyAdvance: true,
    }).then((response) => {
      if (!cancelled) setAdvancePreview(response.data ?? null);
    }).catch(() => {
      if (!cancelled) setAdvancePreview(null);
    }).finally(() => {
      if (!cancelled) setAdvancePreviewLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [
    applyAdvance,
    formData.agencyId,
    formData.branchId,
    selectedSalesOrderId,
    summaryTotals.billValue,
  ]);

  return (
    <div className="p-6 min-h-screen bg-gray-50">
      <div className="mb-6">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/purchase-sales")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Purchase & Sales
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">New Sales Invoice</h1>
        <p className="text-gray-500 mt-1">
          Create a sales invoice from an approved sales order, or enter details manually
        </p>
      </div>

      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-green-600" />
            Sales Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header Section */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="salesOrder">Sales Order</Label>
                <DataSelect
                  id="salesOrder"
                  value={selectedSalesOrderId}
                  onChange={handleSalesOrderChange}
                  placeholder="Select approved Sales Order (optional)"
                  searchable
                  clearable
                  disabled={invoiceEntryLoading}
                  panelClassName="w-[560px]"
                  options={salesOrders.map<DataSelectOption>((order) => ({
                    value: order.id,
                    label: order.soNo,
                    description: [order.agency?.name, formatDateInput(order.soDate)]
                      .filter(Boolean)
                      .join(" - "),
                    badge: order.orderType === "ASSET" ? "Asset" : undefined,
                  }))}
                />
              </div>
              <div className="md:col-span-3">
                <ApplyAdvanceChoice
                  enabled={applyAdvance}
                  onChange={setApplyAdvance}
                  preview={advancePreview}
                  loading={advancePreviewLoading}
                  kind="sale"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branch">Branch *</Label>
                {soLocked ? (
                  <Input
                    id="branch"
                    value={
                      invoiceEntry?.branch.name ||
                      branches.find((branch) => branch.id === formData.branchId)?.name ||
                      ""
                    }
                    readOnly
                  />
                ) : (
                  <DataSelect
                    id="branch"
                    value={formData.branchId}
                    onChange={(v) =>
                      setFormData((prev) => ({
                        ...prev,
                        branchId: v,
                        bankAccountId: "",
                      }))
                    }
                    placeholder={
                      branches.length === 0 ? "No branches available" : "Select Branch"
                    }
                    required
                    searchable
                    clearable
                    options={branches
                      .filter((branch) => branch.id && branch.name)
                      .map<DataSelectOption>((branch) => ({
                        value: branch.id,
                        label: branch.name,
                        description: [branch.code, branch.city, branch.state]
                          .filter(Boolean)
                          .join(" • "),
                      }))}
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="bankAccount">Bank Account</Label>
                <DataSelect
                  id="bankAccount"
                  value={formData.bankAccountId}
                  onChange={(v) =>
                    setFormData((prev) => ({ ...prev, bankAccountId: v }))
                  }
                  placeholder={
                    formData.branchId
                      ? "Select bank account"
                      : "Select a branch first"
                  }
                  searchable
                  clearable
                  disabled={!formData.branchId}
                  options={bankAccounts.map<DataSelectOption>((account) => ({
                    value: account.id,
                    label: account.bankName,
                    description: [account.accountNumber, account.ifscCode, account.bankBranchName]
                      .filter(Boolean)
                      .join(" • "),
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="agency">Customer *</Label>
                {soLocked ? (
                  <Input
                    id="agency"
                    value={
                      invoiceEntry?.agency.name ||
                      agencies.find((agency) => agency.id === formData.agencyId)?.name ||
                      ""
                    }
                    readOnly
                  />
                ) : (
                  <DataSelect
                    id="agency"
                    value={formData.agencyId}
                    onChange={(v) =>
                      setFormData((prev) => ({ ...prev, agencyId: v }))
                    }
                    placeholder={
                      agencies.length === 0 ? "No customers available" : "Select Customer"
                    }
                    required
                    searchable
                    clearable
                    panelClassName="w-[420px]"
                    options={agencies
                      .filter(
                        (agency) =>
                          agency.id &&
                          agency.name &&
                          agencyAssignedToBranch(agency, formData.branchId)
                      )
                      .map<DataSelectOption>((agency) => ({
                        value: agency.id,
                        label: agency.name,
                        description: [agency.contactPerson, agency.email, agency.gstin]
                          .filter(Boolean)
                          .join(" • "),
                        badge: agency.type,
                      }))}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:col-span-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="billingAddress">Billing Address</Label>
                  <DataSelect
                    id="billingAddress"
                    value={billingAddressId}
                    onChange={(billing) => pickAddress({ billing })}
                    placeholder={
                      !formData.agencyId
                        ? "Select a customer first"
                        : billingOptions.length
                          ? "Select billing address"
                          : "No address saved for this customer"
                    }
                    searchable
                    disabled={billingOptions.length === 0}
                    options={billingOptions}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shippingAddress">Shipping Address</Label>
                  <DataSelect
                    id="shippingAddress"
                    value={shippingAddressId}
                    onChange={(shipping) => pickAddress({ shipping })}
                    placeholder={
                      !formData.agencyId
                        ? "Select a customer first"
                        : shippingOptions.length
                          ? "Select shipping address"
                          : "No address saved for this customer"
                    }
                    searchable
                    clearable
                    disabled={shippingOptions.length === 0}
                    options={shippingOptions}
                  />
                  {shippingOptions.length > 0 && !shippingAddressId && (
                    <p className="text-xs text-gray-500">
                      Without one, the invoice shows your branch under &quot;Ship to&quot;.
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invoiceDate">Invoice Date *</Label>
                <Input
                  id="invoiceDate"
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) =>
                    setFormData({ ...formData, invoiceDate: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplierInvoiceDate">Supplier Invoice Date</Label>
                <Input
                  id="supplierInvoiceDate"
                  type="date"
                  value={formData.supplierInvoiceDate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      supplierInvoiceDate: e.target.value,
                    })
                  }
                />
              </div>
              {/* Round-off is computed automatically from the total
                  amount — see the Invoice Summary below. There's no
                  user input for it. */}
              <div className="space-y-2">
                <Label htmlFor="otherReference">Other Reference</Label>
                <Input
                  id="otherReference"
                  value={formData.otherReference}
                  onChange={(e) =>
                    setFormData({ ...formData, otherReference: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Sales Items Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">Sales Items</h3>
                {!isAssetSale && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddItem}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </Button>
                )}
              </div>

              {isAssetSale ? (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 border-b">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold">Asset</th>
                        <th className="px-4 py-3 text-right font-semibold">Qty</th>
                        <th className="px-4 py-3 text-left font-semibold">Unit</th>
                        <th className="px-4 py-3 text-right font-semibold">Price</th>
                        <th className="px-4 py-3 text-right font-semibold">Amount</th>
                        <th className="px-4 py-3 text-right font-semibold">GST %</th>
                        <th className="px-4 py-3 text-right font-semibold">GST amount</th>
                        <th className="px-4 py-3 text-right font-semibold">Total w/ GST</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const amount = (Number(item.quantity) || 0) * (Number(item.salePrice) || 0);
                        const gstAmount = (amount * (Number(item.gst) || 0)) / 100;
                        return (
                          <tr key={item.id} className="border-b">
                            <td className="px-4 py-3 font-medium">{item.assetName || item.productName}</td>
                            <td className="px-4 py-3 text-right">{item.quantity}</td>
                            <td className="px-4 py-3">NOS</td>
                            <td className="px-4 py-3 text-right">₹ {Number(item.salePrice || 0).toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">₹ {amount.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{item.gst ? `${item.gst}%` : "0%"}</td>
                            <td className="px-4 py-3 text-right">₹ {gstAmount.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right font-semibold text-green-600">
                              ₹ {(amount + gstAmount).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                            Select an asset sales order to populate lines.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
              <div className="space-y-4">
                {items.map((item) => {
                  const allocated = allocatedQuantity(item.batches);
                  const ordered = item.ordered?.unit === item.unit ? item.ordered : undefined;
                  const isLoading =
                    item.productId && loadingBatches[item.id];

                  return (
                    <div
                      key={item.id}
                      className="border rounded-lg overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 bg-gray-50">
                        <div className="md:col-span-4">
                          <Label className="text-xs text-gray-500">Product</Label>
                          <DataSelect
                            value={item.productId}
                            onChange={(v) =>
                              handleItemChange(item.id, "productId", v)
                            }
                            placeholder="Select Product"
                            required
                            searchable
                            triggerClassName="h-10 px-2 text-base"
                            panelClassName="w-[640px]"
                            options={products
                              .filter((product) => productAssignedToBranch(product, formData.branchId))
                              .map<DataSelectOption>((product) => ({
                              value: product.id,
                              label: product.name,
                              badge: product.baseUnit,
                            }))}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label className="text-xs text-gray-500">Unit</Label>
                          <DataSelect
                            value={item.unit}
                            onChange={(v) =>
                              handleItemChange(item.id, "unit", v)
                            }
                            required
                            triggerClassName="h-10 px-2"
                            panelClassName="w-[140px]"
                            options={[
                              { value: "KG", label: "KG" },
                              { value: "LTR", label: "LTR" },
                              { value: "MT", label: "MT" },
                              { value: "NOS", label: "NOS" },
                            ]}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label className="text-xs text-gray-500">
                            Sale Price / {item.unit}
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.salePrice || ""}
                            onChange={(e) =>
                              handleItemChange(
                                item.id,
                                "salePrice",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="h-10 text-sm text-right px-2"
                            required
                          />
                        </div>
                        <div className="md:col-span-2 flex items-end gap-2">
                          <div className="flex-1">
                            <Label className="text-xs text-gray-500">
                              GST %
                            </Label>
                            <div className="h-10 px-3 inline-flex items-center rounded-md border bg-white text-sm text-gray-700">
                              {item.gst ? `${item.gst}%` : "N/A"}
                            </div>
                          </div>
                        </div>
                        <div className="md:col-span-2 flex items-end gap-2">
                          <div className="flex-1 text-xs text-gray-600">
                            <Label className="text-xs text-gray-500">
                              Allocated
                            </Label>
                            <div className="h-10 px-3 inline-flex items-center rounded-md border bg-white text-sm text-gray-900 tabular-nums">
                              {formatQuantity(allocated)} {item.unit}
                            </div>
                            {ordered && (
                              <p className="mt-1">
                                Ordered: {formatQuantity(ordered.quantity)} {ordered.unit}
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveItem(item.id)}
                            className="text-red-600 hover:text-red-800 hover:bg-red-50 self-end"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Batch allocations — auto-populated once the
                          available batches response arrives for this
                          product. The user only enters a quantity per
                          row (or removes the row entirely). */}
                      <div className="p-3 border-t bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Batch allocations
                          </p>
                          <span className="text-[11px] text-gray-500">
                            {item.batches.length} batch
                            {item.batches.length === 1 ? "" : "es"} available
                          </span>
                        </div>
                        {isLoading ? (
                          <p className="text-xs text-gray-500 italic">
                            Loading batches…
                          </p>
                        ) : item.productId && item.batches.length === 0 ? (
                          <p className="text-xs text-gray-500 italic">
                            No outstanding batches for this product in
                            the selected branch. Pick a different branch
                            or product.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {item.batches.map((alloc) => {
                              const cap = availableInUnit(alloc, item.unit);
                              return (
                                <div
                                  key={alloc.batchId}
                                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
                                >
                                  <div className="md:col-span-7">
                                    <Label className="text-xs text-gray-500">
                                      Batch
                                    </Label>
                                    <div className="h-9 px-3 inline-flex w-full items-center justify-between rounded-md border bg-gray-50 text-sm text-gray-700">
                                      <span className="font-mono">
                                        Batch{" "}
                                        {alloc.batchNo || alloc.batchId.slice(0, 8)}
                                      </span>
                                      <span className="text-[11px] text-gray-500">
                                        Available:{" "}
                                        {cap > 0
                                          ? `${formatQuantity(cap)} ${item.unit}`
                                          : "0"}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="md:col-span-4">
                                    <Label className="text-xs text-gray-500">
                                      Quantity {item.unit}
                                    </Label>
                                    <Input
                                      type="number"
                                      min="0"
                                      step="0.001"
                                      aria-label={`Quantity from batch ${alloc.batchNo}`}
                                      value={alloc.quantity || ""}
                                      onChange={(e) =>
                                        handleBatchChange(item.id, alloc.batchId, {
                                          quantity:
                                            parseFloat(e.target.value) || 0,
                                        })
                                      }
                                      className="h-9 text-sm text-right px-2"
                                    />
                                  </div>
                                  <div className="md:col-span-1 flex justify-end">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        handleRemoveBatch(item.id, alloc.batchId)
                                      }
                                      className="text-red-600 hover:text-red-800 hover:bg-red-50"
                                      title="Exclude this batch"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}

                            <div className="flex justify-end text-xs text-gray-600">
                              <span
                                className={
                                  allocated > 0
                                    ? "text-emerald-600"
                                    : "text-gray-500"
                                }
                              >
                                Total allocated:{" "}
                                <strong>
                                  {formatQuantity(allocated)} {item.unit}
                                </strong>
                              </span>
                            </div>
                          </div>
                        )}
                        {!isLoading && ordered && allocated < ordered.quantity && (
                          <p role="status" className="text-xs text-amber-700">
                            {formatQuantity(ordered.quantity - allocated)} {ordered.unit} of the
                            ordered quantity is not allocated.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>

            {/* Summary Section */}
            <div className="bg-gray-50 rounded-lg p-4 space-y-3 border border-gray-200">
              <h4 className="font-semibold text-gray-900">Invoice Summary</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Subtotal Amount</p>
                  <p className="text-lg font-semibold text-gray-900">
                    ₹ {summaryTotals.totalAmount.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Total GST</p>
                  <p className="text-lg font-semibold text-blue-600">
                    ₹ {summaryTotals.totalGSTAmount.toFixed(2)}
                  </p>
                </div>
                {formData.agencyId && formData.branchId ? (
                  isIntraState ? (
                    <>
                      <div>
                        <p className="text-gray-600">CGST</p>
                        <p className="text-lg font-semibold text-blue-600">
                          ₹ {summaryTotals.cgstAmount.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600">SGST</p>
                        <p className="text-lg font-semibold text-blue-600">
                          ₹ {summaryTotals.sgstAmount.toFixed(2)}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div>
                      <p className="text-gray-600">IGST</p>
                      <p className="text-lg font-semibold text-blue-600">
                        ₹ {summaryTotals.igstAmount.toFixed(2)}
                      </p>
                    </div>
                  )
                ) : null}
                <div>
                  <p className="text-gray-600">Total Amount (with GST)</p>
                  <p className="text-lg font-semibold text-green-600">
                    ₹ {summaryTotals.totalWithGST.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Round Off</p>
                  <p
                    className={
                      "text-lg font-semibold " +
                      (summaryTotals.roundOff < 0
                        ? "text-rose-600"
                        : summaryTotals.roundOff > 0
                        ? "text-emerald-600"
                        : "text-gray-500")
                    }
                    title="Auto-calculated from the total amount with GST"
                  >
                    {summaryTotals.roundOff > 0 ? "+" : ""}
                    {summaryTotals.roundOff.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Amount After Round Off</p>
                  <p className="text-lg font-semibold text-indigo-700">
                    ₹ {summaryTotals.roundedTotal.toFixed(2)}
                  </p>
                </div>
              </div>
              {applyAdvance && advancePreview && !advancePreviewLoading && (
                <InvoiceAdvanceNote
                  adjustment={{ ...advancePreview, applyAdvance: true }}
                  kind="sale"
                  tdsAmount={summaryTotals.tdsAmount}
                  tcsAmount={summaryTotals.tcsAmount}
                />
              )}
            </div>

            <div className="space-y-4 border rounded-lg p-4">
              <h4 className="font-semibold text-gray-900">TDS / TCS</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sale-tds">Is TDS applicable</Label>
                  <select
                    id="sale-tds"
                    value={taxFlags.isTdsApplicable}
                    onChange={(e) =>
                      setTaxFlags({
                        ...taxFlags,
                        isTdsApplicable: e.target.value as "" | "yes" | "no",
                        tdsPercent: e.target.value === "yes" ? taxFlags.tdsPercent : 0,
                        tdsCategoryId: e.target.value === "yes" ? taxFlags.tdsCategoryId : "",
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                {taxFlags.isTdsApplicable === "yes" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="sale-tds-percent">TDS %</Label>
                      <Input
                        id="sale-tds-percent"
                        type="number"
                        min="0"
                        step="0.01"
                        value={taxFlags.tdsPercent || ""}
                        onChange={(e) =>
                          setTaxFlags({
                            ...taxFlags,
                            tdsPercent: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>TDS Amount</Label>
                      <Input
                        value={summaryTotals.tdsAmount.toFixed(2)}
                        readOnly
                        className="bg-gray-50"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="sale-tds-ledger">TDS Ledger *</Label>
                      <select
                        id="sale-tds-ledger"
                        value={taxFlags.tdsCategoryId}
                        onChange={(e) =>
                          setTaxFlags({ ...taxFlags, tdsCategoryId: e.target.value })
                        }
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                        required
                      >
                        <option value="">Select TDS ledger under TDS subheads</option>
                        {tdsLedgers.map((ledger) => (
                          <option key={ledger.id} value={ledger.id}>
                            {ledger.name}
                            {ledger.journalHead?.name ? ` (${ledger.journalHead.name})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sale-tcs">Is TCS applicable</Label>
                  <select
                    id="sale-tcs"
                    value={taxFlags.isTcsApplicable}
                    onChange={(e) =>
                      setTaxFlags({
                        ...taxFlags,
                        isTcsApplicable: e.target.value as "" | "yes" | "no",
                        tcsPercent: e.target.value === "yes" ? taxFlags.tcsPercent : 0,
                        tcsCategoryId: e.target.value === "yes" ? taxFlags.tcsCategoryId : "",
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                {taxFlags.isTcsApplicable === "yes" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="sale-tcs-percent">TCS %</Label>
                      <Input
                        id="sale-tcs-percent"
                        type="number"
                        min="0"
                        step="0.01"
                        value={taxFlags.tcsPercent || ""}
                        onChange={(e) =>
                          setTaxFlags({
                            ...taxFlags,
                            tcsPercent: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>TCS Amount</Label>
                      <Input
                        value={summaryTotals.tcsAmount.toFixed(2)}
                        readOnly
                        className="bg-gray-50"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="sale-tcs-ledger">TCS Ledger *</Label>
                      <select
                        id="sale-tcs-ledger"
                        value={taxFlags.tcsCategoryId}
                        onChange={(e) =>
                          setTaxFlags({ ...taxFlags, tcsCategoryId: e.target.value })
                        }
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                        required
                      >
                        <option value="">Select TCS ledger under TCS subheads</option>
                        {tcsLedgers.map((ledger) => (
                          <option key={ledger.id} value={ledger.id}>
                            {ledger.name}
                            {ledger.journalHead?.name ? ` (${ledger.journalHead.name})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>

            <ReverseChargeSection
              kind="sale"
              checked={isRcm}
              onChange={setIsRcm}
              taxable={summaryTotals.totalAmount}
              cgst={summaryTotals.cgstAmount}
              sgst={summaryTotals.sgstAmount}
              igst={summaryTotals.igstAmount}
              tcs={summaryTotals.tcsAmount}
            />

            {/* Transport & Reference */}
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900">Transport & Reference</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="purchaseOrderNo">Purchase Order No</Label>
                  <Input
                    id="purchaseOrderNo"
                    value={transport.purchaseOrderNo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("purchaseOrderNo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="purchaseOrderDate">Purchase Order Date</Label>
                  <Input
                    id="purchaseOrderDate"
                    type="date"
                    value={transport.purchaseOrderDate ?? ""}
                    onChange={(e) =>
                      handleTransportChange("purchaseOrderDate", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="receiptNoteNo">Receipt Note No</Label>
                  <Input
                    id="receiptNoteNo"
                    value={transport.receiptNoteNo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("receiptNoteNo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="receiptNoteDate">Receipt Note Date</Label>
                  <Input
                    id="receiptNoteDate"
                    type="date"
                    value={transport.receiptNoteDate ?? ""}
                    onChange={(e) =>
                      handleTransportChange("receiptNoteDate", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="billOfLadingNo">Bill of Lading / LR No</Label>
                  <Input
                    id="billOfLadingNo"
                    value={transport.billOfLadingNo ?? transport.lrNo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("billOfLadingNo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dispatchThrough">Dispatch Through</Label>
                  <Input
                    id="dispatchThrough"
                    value={transport.dispatchThrough ?? ""}
                    onChange={(e) =>
                      handleTransportChange("dispatchThrough", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transporterId">Transporter ID</Label>
                  <Input
                    id="transporterId"
                    value={transport.transporterId ?? ""}
                    onChange={(e) =>
                      handleTransportChange("transporterId", e.target.value)
                    }
                    placeholder="Transporter GSTIN or ID"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transporterName">Transporter Name</Label>
                  <Input
                    id="transporterName"
                    value={transport.transporterName ?? ""}
                    onChange={(e) =>
                      handleTransportChange("transporterName", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vehicleOrFlightNo">Vehicle / Flight No</Label>
                  <Input
                    id="vehicleOrFlightNo"
                    value={transport.vehicleOrFlightNo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("vehicleOrFlightNo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="portOfLoading">Port of Loading</Label>
                  <Input
                    id="portOfLoading"
                    value={transport.portOfLoading ?? ""}
                    onChange={(e) =>
                      handleTransportChange("portOfLoading", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="portOfDischarge">Port of Discharge</Label>
                  <Input
                    id="portOfDischarge"
                    value={transport.portOfDischarge ?? ""}
                    onChange={(e) =>
                      handleTransportChange("portOfDischarge", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="countryTo">Country (To)</Label>
                  <Input
                    id="countryTo"
                    value={transport.countryTo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("countryTo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="billOfEntryNo">Bill of Entry No</Label>
                  <Input
                    id="billOfEntryNo"
                    value={transport.billOfEntryNo ?? ""}
                    onChange={(e) =>
                      handleTransportChange("billOfEntryNo", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="billOfEntryDate">Bill of Entry Date</Label>
                  <Input
                    id="billOfEntryDate"
                    type="date"
                    value={transport.billOfEntryDate ?? ""}
                    onChange={(e) =>
                      handleTransportChange("billOfEntryDate", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="portCode">Port Code</Label>
                  <Input
                    id="portCode"
                    value={transport.portCode ?? ""}
                    onChange={(e) =>
                      handleTransportChange("portCode", e.target.value)
                    }
                  />
                </div>
              </div>
            </div>

            {/* Reference Details */}
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900">Reference Details</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="modeOfPayment">Mode/Terms of Payment</Label>
                  <Input
                    id="modeOfPayment"
                    value={formData.modeOfPayment}
                    onChange={(e) =>
                      setFormData({ ...formData, modeOfPayment: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="referenceNo">Reference No</Label>
                  <Input
                    id="referenceNo"
                    value={formData.referenceNo}
                    onChange={(e) =>
                      setFormData({ ...formData, referenceNo: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="referenceDate">Reference Date</Label>
                  <Input
                    id="referenceDate"
                    type="date"
                    value={formData.referenceDate}
                    onChange={(e) =>
                      setFormData({ ...formData, referenceDate: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="irn">IRN</Label>
                  <Input
                    id="irn"
                    value={formData.irn}
                    onChange={(e) =>
                      setFormData({ ...formData, irn: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ackNo">Acknowledgement No</Label>
                  <Input
                    id="ackNo"
                    value={formData.ackNo}
                    onChange={(e) =>
                      setFormData({ ...formData, ackNo: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ackDate">Acknowledgement Date</Label>
                  <Input
                    id="ackDate"
                    type="date"
                    value={formData.ackDate}
                    onChange={(e) =>
                      setFormData({ ...formData, ackDate: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="qrCodeImage">e-Invoice QR Image URL/Data URI</Label>
                  <Input
                    id="qrCodeImage"
                    value={formData.qrCodeImage}
                    onChange={(e) =>
                      setFormData({ ...formData, qrCodeImage: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="buyerOrderNo">Buyer Order No</Label>
                  <Input
                    id="buyerOrderNo"
                    value={formData.buyerOrderNo}
                    onChange={(e) =>
                      setFormData({ ...formData, buyerOrderNo: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="buyerOrderDate">Buyer Order Date</Label>
                  <Input
                    id="buyerOrderDate"
                    type="date"
                    value={formData.buyerOrderDate}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        buyerOrderDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="despatchDocNo">Dispatch Doc No</Label>
                  <Input
                    id="despatchDocNo"
                    value={formData.despatchDocNo}
                    onChange={(e) =>
                      setFormData({ ...formData, despatchDocNo: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="despatchDocDate">Dispatch Doc Date</Label>
                  <Input
                    id="despatchDocDate"
                    type="date"
                    value={formData.despatchDocDate}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        despatchDocDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="suppliersRef">Suppliers Ref</Label>
                  <Input
                    id="suppliersRef"
                    value={formData.suppliersRef}
                    onChange={(e) =>
                      setFormData({ ...formData, suppliersRef: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="despatchThrough">Dispatch Through</Label>
                  <Input
                    id="despatchThrough"
                    value={formData.despatchThrough}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        despatchThrough: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="destination">Destination</Label>
                  <Input
                    id="destination"
                    value={formData.destination}
                    onChange={(e) =>
                      setFormData({ ...formData, destination: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            {/* Delivery Note */}
            <div className="space-y-2">
              <Label htmlFor="deliveryNote">Delivery Note</Label>
              <Textarea
                id="deliveryNote"
                value={formData.deliveryNote}
                onChange={(e) =>
                  setFormData({ ...formData, deliveryNote: e.target.value })
                }
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="saleAttachment">Invoice Attachment (PDF / Excel)</Label>
              <FileDropzone
                id="saleAttachment"
                value={attachmentFile}
                onChange={setAttachmentFile}
                onError={(message) => addToast(message, "error")}
                helperText="Optional. Max 10MB. Uploaded after the invoice is created."
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/purchase-sales")}
              >
                Cancel
              </Button>
              <Button type="submit" loading={loading}>
                Create Invoice
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}
