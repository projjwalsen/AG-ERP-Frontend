"use client";
import { calendarTimestamp } from "@/lib/form-validation";

import * as React from "react";
import { ShoppingCart, ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppDispatch } from "@/app/store/hooks";
import { createPurchase } from "@/app/store/purchasesSlice";
import { agencyApi } from "@/app/services/agency.service";
import { productApi } from "@/app/services/product.service";
import { branchApi } from "@/app/services/branch.service";
import { journalCategoryApi } from "@/app/services/journal.service";
import type { JournalCategory } from "@/app/types/journal";
import {
  purchaseApi,
  type PurchaseTransportDetails,
} from "@/app/services/purchase.service";
import {
  purchaseOrderApi,
  type PurchaseOrderInvoiceEntry,
} from "@/app/services/purchase-order.service";
import { Agency } from "@/app/types/agency";
import { Product } from "@/app/types/product";
import { Branch } from "@/app/types/branch";
import { useRouter } from "next/navigation";
import { ApplyAdvanceChoice } from "@/app/transactions/components/ApplyAdvanceChoice";
import { InvoiceAdvanceNote } from "@/app/transactions/components/InvoiceAdvanceNote";
import { transactionApi } from "@/app/services/transaction.service";
import type { ApplicableAdvancePreview } from "@/app/types/transaction";
import { FileDropzone } from "@/components/ui/file-dropzone";

interface PurchaseItem {
  id: string;
  productId: string;
  productName?: string;
  hsnNo?: string | null;
  batchNo: string;
  quantity: number;
  unit: "KG" | "LTR" | "MT" | "NOS";
  purchasePrice: number;
  gst: number | null;
  assetName?: string;
}

const RCM_PRODUCT_NAME = "RCM Purchase";

const emptyRcmItem = (index: number): PurchaseItem => ({
  id: `rcm-${Date.now()}-${index}`,
  productId: "",
  productName: RCM_PRODUCT_NAME,
  assetName: RCM_PRODUCT_NAME,
  batchNo: `RCM-${index}`,
  quantity: 1,
  unit: "NOS",
  purchasePrice: 0,
  gst: 0,
});

const emptyTransport: PurchaseTransportDetails = {
  purchaseOrderNo: "",
  purchaseOrderDate: "",
  receiptNoteNo: "",
  receiptNoteDate: "",
  lrNo: "",
  lrDate: "",
  dispatchThrough: "",
  destination: "",
  vehicleOrFlightNo: "",
  portOfLoading: "",
  portOfDischarge: "",
  countryTo: "",
  billOfEntryNo: "",
  billOfEntryDate: "",
  portCode: "",
};

// Convert "YYYY-MM-DD" → "2026-07-06T00:00:00.000Z" so the backend
// receives an ISO timestamp that matches its expected `invoiceDate`
// type. Returns the empty string for blank input so callers can decide
// whether to include the field in the payload.
function dateInputToIso(d: string): string {
  if (!d) return "";
  return calendarTimestamp(d);
}

const transportDateFields = new Set<keyof PurchaseTransportDetails>([
  "purchaseOrderDate",
  "receiptNoteDate",
  "lrDate",
  "billOfEntryDate",
]);

// Drop blank transport fields. A date input left empty must be omitted:
// Prisma rejects "" for DateTime columns such as lrDate.
function compactTransport(
  t: PurchaseTransportDetails
): PurchaseTransportDetails | undefined {
  const cleaned: PurchaseTransportDetails = {};
  let dirty = false;
  (Object.keys(emptyTransport) as Array<keyof PurchaseTransportDetails>).forEach(
    (k) => {
      const v = t[k];
      if (typeof v !== "string" || v.trim() === "") return;
      const value = transportDateFields.has(k)
        ? dateInputToIso(v.trim())
        : v.trim();
      if (!value) return;
      cleaned[k] = value;
      dirty = true;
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

export default function NewPurchasePage() {
  const router = useRouter();
  const { addToast } = useToast();
  const dispatch = useAppDispatch();

  const [agencies, setAgencies] = React.useState<Agency[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [purchaseOrders, setPurchaseOrders] = React.useState<{ id: string; poNo: string; poDate?: string; orderType?: string | null; agency?: { name?: string } }[]>([]);
  const [selectedPurchaseOrderId, setSelectedPurchaseOrderId] = React.useState("");
  const [invoiceEntry, setInvoiceEntry] = React.useState<PurchaseOrderInvoiceEntry | null>(null);
  const [invoiceEntryLoading, setInvoiceEntryLoading] = React.useState(false);
  const [applyAdvance, setApplyAdvance] = React.useState(false);
  const [advancePreview, setAdvancePreview] = React.useState<ApplicableAdvancePreview | null>(null);
  const [advancePreviewLoading, setAdvancePreviewLoading] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [attachmentFile, setAttachmentFile] = React.useState<File | null>(null);

  const [voucherType, setVoucherType] = React.useState<"PURCHASE" | "RCM_PURCHASE">("PURCHASE");

  const [formData, setFormData] = React.useState({
    agencyId: "",
    branchId: "",
    invoiceNo: "",
    invoiceDate: "",
    supplierInvoiceDate: "",
    otherReference: "",
    remarks: "",
  });
  const [taxFlags, setTaxFlags] = React.useState({
    isTdsApplicable: "" as "" | "yes" | "no",
    tdsPercent: 0,
    tdsCategoryId: "",
    isTcsApplicable: "" as "" | "yes" | "no",
    tcsPercent: 0,
    tcsCategoryId: "",
  });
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
    React.useState<PurchaseTransportDetails>({ ...emptyTransport });

  const [items, setItems] = React.useState<PurchaseItem[]>([]);

  const isRcmPurchase = voucherType === "RCM_PURCHASE";
  const isAssetPurchase = !isRcmPurchase && invoiceEntry?.orderType === "ASSET";
  const requiresPurchaseOrder = !isRcmPurchase;
  // RCM purchases never use a PO — agency/branch are chosen manually.
  const canSelectPartyManually = isRcmPurchase;

  async function fetchData() {
    try {
      // Agencies: page through VENDOR + BOTH (same pattern as Purchase Order
      // create). A single getAll() page + client filter silently drops vendors
      // that fall outside the first page — dropdown then looks "broken".
      const [branchesRes, vendorRes, bothRes, productsRes, purchaseOrdersRes] =
        await Promise.all([
          branchApi.getActive(),
          agencyApi.getAllPages({ type: "VENDOR" }),
          agencyApi.getAllPages({ type: "BOTH" }),
          productApi.getActive(),
          purchaseOrderApi.getAll({ status: "APPROVED", limit: 1000 }),
        ]);

      if (branchesRes.success && branchesRes.data) {
        setBranches(
          Array.isArray(branchesRes.data.branches) ? branchesRes.data.branches : []
        );
      } else if (!branchesRes.success) {
        addToast(branchesRes.message || "Failed to load branches", "error");
      }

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
      if (!vendorRes.success && !bothRes.success) {
        addToast(
          vendorRes.message || bothRes.message || "Failed to load vendors",
          "error"
        );
      }

      if (productsRes.success && productsRes.data) {
        setProducts(Array.isArray(productsRes.data.products) ? productsRes.data.products : []);
      }
      if (purchaseOrdersRes.success && purchaseOrdersRes.data) {
        setPurchaseOrders(purchaseOrdersRes.data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch data", err);
      addToast(
        err instanceof Error ? err.message : "Failed to load purchase form data",
        "error"
      );
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const formatDateInput = (value?: string | null): string => {
    if (!value) return "";
    return value.slice(0, 10);
  };

  const handlePurchaseOrderChange = async (purchaseOrderId: string) => {
    setSelectedPurchaseOrderId(purchaseOrderId);
    setInvoiceEntry(null);

    if (!purchaseOrderId) {
      setFormData((prev) => ({ ...prev, agencyId: "", branchId: "" }));
      setTransport((prev) => ({
        ...prev,
        purchaseOrderNo: "",
        purchaseOrderDate: "",
      }));
      setItems([]);
      return;
    }

    setInvoiceEntryLoading(true);
    try {
      const response = await purchaseOrderApi.getInvoiceEntry(purchaseOrderId);
      if (!response.success || !response.data) {
        addToast(response.message || "Failed to fetch purchase order details", "error");
        return;
      }

      const entry = response.data;
      setInvoiceEntry(entry);
      setFormData((prev) => ({
        ...prev,
        agencyId: entry.agency.id,
        branchId: entry.branch.id,
        remarks: prev.remarks || entry.remarks || "",
      }));
      setTransport((prev) => ({
        ...prev,
        purchaseOrderNo: entry.poNo,
        purchaseOrderDate: formatDateInput(entry.poDate),
      }));
      const assetOrder = entry.orderType === "ASSET";
      setItems(
        entry.items.map((item) => ({
          id: item.purchaseOrderItemId,
          productId: assetOrder ? "" : item.productId || "",
          productName: item.assetName || item.productName,
          assetName: item.assetName || undefined,
          hsnNo: assetOrder ? null : item.hsnNo,
          batchNo: assetOrder ? "" : item.batchNo || "",
          quantity: Number(item.quantity) || 0,
          unit: (assetOrder ? "NOS" : item.unit) as PurchaseItem["unit"],
          purchasePrice: Number(item.purchasePrice) || 0,
          gst: item.gstPercent == null ? null : Number(item.gstPercent),
        }))
      );
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : "Failed to fetch purchase order details", "error");
    } finally {
      setInvoiceEntryLoading(false);
    }
  };

  const getProductGST = (productId: string): number | null => {
    const product = products.find((p) => p.id === productId);
    return product && product.applicableGST ? Number(product.applicableGST) : null;
  };

  const calculateTotalAmount = (quantity: number, price: number): number => {
    return quantity * price;
  };

  const calculateGSTAmount = (totalAmount: number, gstPercentage: number | null): number => {
    if (!gstPercentage) return 0;
    return (totalAmount * gstPercentage) / 100;
  };

  const calculateTotalWithGST = (totalAmount: number, gstAmount: number): number => {
    return totalAmount + gstAmount;
  };

  const handleItemChange = (id: string, field: keyof PurchaseItem, value: unknown) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          if (field === "productId") {
            const product = products.find((p) => p.id === value);
            const gst = getProductGST(value as string);
            return {
              ...item,
              productId: value as string,
              productName: product?.name,
              gst: gst ?? 0,
            };
          }
          if (field === "gst" || field === "purchasePrice" || field === "quantity") {
            return { ...item, [field]: Number(value) || 0 };
          }
          return { ...item, [field]: value as never };
        }
        return item;
      })
    );
  };

  const handleTransportChange = (
    field: keyof PurchaseTransportDetails,
    value: string
  ) => {
    setTransport((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (requiresPurchaseOrder && !selectedPurchaseOrderId) {
      addToast("Please select a purchase order", "error");
      return;
    }

    if (!formData.agencyId || !formData.branchId) {
      addToast(
        selectedPurchaseOrderId
          ? "Selected purchase order does not include agency and branch"
          : "Agency and Branch are required",
        "error"
      );
      return;
    }

    if (!formData.invoiceNo.trim()) {
      addToast("Invoice number is required", "error");
      return;
    }

    const validItems = items.filter(
      (item) => item.productId && item.batchNo && item.quantity && item.purchasePrice
    );
    const validRcmItems = items.filter(
      (item) => Number(item.purchasePrice) > 0
    );
    if (isAssetPurchase && items.length === 0) {
      addToast("Selected purchase order has no asset lines", "error");
      return;
    }
    if (isRcmPurchase && validRcmItems.length === 0) {
      addToast("Please add at least one RCM purchase line with amount", "error");
      return;
    }
    if (!isRcmPurchase && !isAssetPurchase && validItems.length === 0) {
      addToast("Please add at least one valid product item", "error");
      return;
    }

    if (attachmentFile && attachmentFile.size > 10 * 1024 * 1024) {
      addToast("Attachment must be 10MB or smaller", "error");
      return;
    }

    setLoading(true);
    try {
      // Round-off is derived from the unrounded grand total below in
      // `summaryTotals`. The user doesn't fill it in — we compute and
      // send the integer-rounded amount (negative if the fraction is
      // < 0.5, positive if it's ≥ 0.5).
      const compactTransport$1 = compactTransport(transport);

      const created = await dispatch(
        createPurchase({
          agencyId: formData.agencyId,
          branchId: formData.branchId,
          purchaseOrderId: isRcmPurchase
            ? undefined
            : selectedPurchaseOrderId || undefined,
          invoiceNo: formData.invoiceNo.trim(),
          invoiceDate: dateInputToIso(formData.invoiceDate) || undefined,
          supplierInvoiceDate:
            dateInputToIso(formData.supplierInvoiceDate) || undefined,
          voucherType,
          otherReference: formData.otherReference.trim() || undefined,
          roundOffAmount: summaryTotals.roundOff,
          remarks: formData.remarks.trim() || undefined,
          applyAdvance: isRcmPurchase ? false : applyAdvance,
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
            taxFlags.isTcsApplicable === "yes" ? summaryTotals.tcsAmount : null,
          tcsCategoryId:
            taxFlags.isTcsApplicable === "yes" ? taxFlags.tcsCategoryId || null : null,
          transport: compactTransport$1,
          items: isRcmPurchase
            ? validRcmItems.map((item, index) => ({
                assetName: RCM_PRODUCT_NAME,
                batchNo: item.batchNo.trim() || `RCM-${index + 1}`,
                quantity: 1,
                unit: item.unit || "NOS",
                purchasePrice: Number(item.purchasePrice),
                taxableAmount: Number(item.purchasePrice),
                gstPercent: Number(item.gst || 0),
              }))
            : isAssetPurchase
              ? undefined
              : validItems.map((item) => ({
                productId: item.productId,
                batchNo: item.batchNo.trim(),
                quantity: item.quantity,
                unit: item.unit,
                purchasePrice: item.purchasePrice,
              })),
        })
      ).unwrap();

      if (attachmentFile && created?.id) {
        try {
          await purchaseApi.uploadAttachment(created.id, attachmentFile);
        } catch (uploadErr: unknown) {
          const uploadMsg =
            uploadErr instanceof Error
              ? uploadErr.message
              : "Attachment upload failed";
          addToast(
            `Purchase created, but attachment upload failed: ${uploadMsg}`,
            "error"
          );
          router.push("/purchase-sales");
          return;
        }
      }

      addToast("Purchase created successfully", "success");
      router.push("/purchase-sales");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "string"
          ? err
          : "Failed to create purchase";
      addToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  // GST split rule (same as backend): if the vendor's state code matches
  // the branch state code — taken from the first two digits of the branch
  // GSTIN — GST is split equally into CGST + SGST; otherwise the whole
  // GST is IGST.
  const selectedAgency = agencies.find((agency) => agency.id === formData.agencyId);
  const selectedBranch = branches.find((branch) => branch.id === formData.branchId);
  // Agency/branch come from the selected PO; fall back to the invoice-entry
  // payload in case the vendor is not on the first page of the agency list.
  const agencyStateCode =
    (selectedAgency?.stateCode || invoiceEntry?.agency.stateCode)?.trim() || undefined;
  const branchStateCode =
    getBranchStateCode(selectedBranch) || getBranchStateCode(invoiceEntry?.branch);
  const isIntraState = Boolean(
    agencyStateCode && branchStateCode && agencyStateCode === branchStateCode
  );

  // Calculate summary totals
  const summaryTotals = React.useMemo(() => {
    let totalAmount = 0;
    let totalGSTAmount = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isAssetPurchase && invoiceEntry) {
      totalAmount = Number(invoiceEntry.subtotalAmount) || 0;
      cgstAmount = isIntraState ? Number(invoiceEntry.cgstAmount) || 0 : 0;
      sgstAmount = isIntraState ? Number(invoiceEntry.sgstAmount) || 0 : 0;
      igstAmount = isIntraState ? 0 : Number(invoiceEntry.igstAmount) || 0;
      totalGSTAmount = cgstAmount + sgstAmount + igstAmount;
    } else items.forEach((item) => {
      const amount = calculateTotalAmount(item.quantity, item.purchasePrice);
      const gstAmount = calculateGSTAmount(amount, item.gst);
      totalAmount += amount;
      totalGSTAmount += gstAmount;
      if (isIntraState) {
        cgstAmount += gstAmount / 2;
        sgstAmount += gstAmount / 2;
      } else {
        igstAmount += gstAmount;
      }
    });

    const totalWithGST = totalAmount + totalGSTAmount;
    // Round to the nearest whole rupee: positive when the fraction is
    // ≥ 0.5, negative when it's < 0.5. e.g. 1234.43 → roundOff = -0.43,
    // roundedTotal = 1234; 1234.78 → roundOff = +0.22, roundedTotal =
    // 1235. The user never enters this — it's surfaced read-only.
    const roundedTotal = Math.round(totalWithGST);
    const roundOff = Number((roundedTotal - totalWithGST).toFixed(2));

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
      tdsAmount,
      tcsAmount,
    };
  }, [items, isIntraState, taxFlags, isAssetPurchase, invoiceEntry]);

  React.useEffect(() => {
    if (!applyAdvance || isRcmPurchase || !formData.agencyId || !formData.branchId) {
      setAdvancePreview(null);
      return;
    }
    let cancelled = false;
    setAdvancePreviewLoading(true);
    transactionApi.applicableAdvances({
      agencyId: formData.agencyId,
      branchId: formData.branchId,
      direction: "OUTWARD",
      purchaseOrderId: selectedPurchaseOrderId || undefined,
      invoiceTotal: summaryTotals.roundedTotal,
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
    isRcmPurchase,
    formData.agencyId,
    formData.branchId,
    selectedPurchaseOrderId,
    summaryTotals.roundedTotal,
  ]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/purchase-sales")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Purchase & Sales
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">New Purchase Invoice</h1>
        <p className="text-gray-500 mt-1">
          {isRcmPurchase
            ? "Create an RCM purchase invoice (no purchase order required)"
            : "Create a purchase invoice from an approved purchase order"}
        </p>
      </div>

      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-blue-600" />
            Purchase Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {!isRcmPurchase && (
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="purchaseOrder">Purchase Order *</Label>
                  <DataSelect
                    id="purchaseOrder"
                    value={selectedPurchaseOrderId}
                    onChange={handlePurchaseOrderChange}
                    placeholder="Select Purchase Order"
                    required={requiresPurchaseOrder}
                    searchable
                    clearable
                    disabled={invoiceEntryLoading}
                    panelClassName="w-[560px]"
                    options={purchaseOrders.map<DataSelectOption>((order) => ({
                      value: order.id,
                      label: order.poNo,
                      description: [order.agency?.name, formatDateInput(order.poDate)]
                        .filter(Boolean)
                        .join(" - "),
                      badge: order.orderType === "ASSET" ? "Asset" : undefined,
                    }))}
                  />
                </div>
              )}
              {!isRcmPurchase && (
                <ApplyAdvanceChoice
                  enabled={applyAdvance}
                  onChange={setApplyAdvance}
                  preview={advancePreview}
                  loading={advancePreviewLoading}
                  kind="purchase"
                />
              )}
              <div className="space-y-2">
                <Label htmlFor="invoiceNo">Invoice Number *</Label>
                <Input
                  id="invoiceNo"
                  value={formData.invoiceNo}
                  onChange={(e) =>
                    setFormData({ ...formData, invoiceNo: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="voucherType">Voucher Type</Label>
                <select
                  id="voucherType"
                  value={voucherType}
                  onChange={(e) => {
                    const nextType = e.target.value as "PURCHASE" | "RCM_PURCHASE";
                    setVoucherType(nextType);
                    if (nextType === "RCM_PURCHASE") {
                      // PO is not used for RCM — clear any prior selection.
                      setApplyAdvance(false);
                      setSelectedPurchaseOrderId("");
                      setInvoiceEntry(null);
                      setItems([emptyRcmItem(1)]);
                      setFormData((prev) => ({
                        ...prev,
                        agencyId: "",
                        branchId: "",
                      }));
                      setTransport((prev) => ({
                        ...prev,
                        purchaseOrderNo: "",
                        purchaseOrderDate: "",
                      }));
                    } else {
                      setItems([]);
                    }
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="PURCHASE">Normal Purchase</option>
                  <option value="RCM_PURCHASE">RCM Purchase</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branch">Branch *</Label>
                {canSelectPartyManually ? (
                  <DataSelect
                    id="branch"
                    value={formData.branchId}
                    onChange={(branchId) =>
                      setFormData((prev) => ({ ...prev, branchId }))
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
                ) : (
                  <Input
                    id="branch"
                    value={
                      invoiceEntry?.branch.name ||
                      branches.find((branch) => branch.id === formData.branchId)?.name ||
                      ""
                    }
                    readOnly
                    placeholder="Select a purchase order first"
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="invoiceDate">Invoice Date</Label>
                <Input
                  id="invoiceDate"
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) =>
                    setFormData({ ...formData, invoiceDate: e.target.value })
                  }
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
              {/* Round-off is computed automatically from the total
                  amount — see the Order Summary below. There's no user
                  input for it. */}
            </div>

            <div className="space-y-2">
              <Label htmlFor="agency">Vendor *</Label>
              {canSelectPartyManually ? (
                <DataSelect
                  id="agency"
                  value={formData.agencyId}
                  onChange={(agencyId) =>
                    setFormData((prev) => ({ ...prev, agencyId }))
                  }
                  placeholder={
                    agencies.length === 0 ? "No vendors available" : "Select Vendor"
                  }
                  required
                  searchable
                  clearable
                  panelClassName="w-[420px]"
                  options={agencies
                    .filter((agency) => agency.id && agency.name)
                    .map<DataSelectOption>((agency) => ({
                      value: agency.id,
                      label: agency.name,
                      description: [agency.contactPerson, agency.email, agency.gstin]
                        .filter(Boolean)
                        .join(" • "),
                      badge: agency.type,
                    }))}
                />
              ) : (
                <Input
                  id="agency"
                  value={
                    invoiceEntry?.agency.name ||
                    agencies.find((agency) => agency.id === formData.agencyId)?.name ||
                    ""
                  }
                  readOnly
                  placeholder="Select a purchase order first"
                />
              )}
            </div>

            {/* Products Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">Purchase Items</h3>
                {isRcmPurchase && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        emptyRcmItem(prev.length + 1),
                      ])
                    }
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add line
                  </Button>
                )}
              </div>

              {isRcmPurchase ? (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 border-b">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold min-w-[280px]">Product name</th>
                        <th className="px-4 py-3 text-right font-semibold text-nowrap">RCM purchase amount</th>
                        <th className="px-4 py-3 text-right font-semibold text-nowrap">GST percentage</th>
                        <th className="px-4 py-3 text-right font-semibold text-nowrap">Total with GST</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const amount = Number(item.purchasePrice) || 0;
                        const gstAmount = calculateGSTAmount(amount, item.gst);
                        const totalWithGST = calculateTotalWithGST(amount, gstAmount);
                        return (
                          <tr key={item.id} className="border-b hover:bg-gray-50">
                            <td className="px-2 py-3 min-w-[280px]">
                              <Input
                                value={RCM_PRODUCT_NAME}
                                readOnly
                                className="text-sm"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.purchasePrice || ""}
                                onChange={(e) => handleItemChange(item.id, "purchasePrice", e.target.value)}
                                className="text-sm text-right"
                                placeholder="0.00"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.gst ?? ""}
                                onChange={(e) => handleItemChange(item.id, "gst", e.target.value)}
                                className="text-sm text-right"
                                placeholder="0"
                              />
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-green-600 text-nowrap">
                              ₹ {totalWithGST.toFixed(2)}
                            </td>
                            <td className="px-2 py-3 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-red-600"
                                disabled={items.length === 1}
                                onClick={() => setItems((prev) => prev.filter((row) => row.id !== item.id))}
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
              ) : isAssetPurchase ? (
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
                        const amount = calculateTotalAmount(item.quantity, item.purchasePrice);
                        const gstAmount = calculateGSTAmount(amount, item.gst);
                        const totalWithGST = calculateTotalWithGST(amount, gstAmount);
                        return (
                          <tr key={item.id} className="border-b">
                            <td className="px-4 py-3 font-medium">{item.assetName || item.productName}</td>
                            <td className="px-4 py-3 text-right">{item.quantity}</td>
                            <td className="px-4 py-3">NOS</td>
                            <td className="px-4 py-3 text-right">₹ {Number(item.purchasePrice || 0).toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">₹ {amount.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{item.gst ? `${item.gst}%` : "0%"}</td>
                            <td className="px-4 py-3 text-right">₹ {gstAmount.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right font-semibold text-green-600">₹ {totalWithGST.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                            Select an asset purchase order to populate lines.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
              <div className="overflow-x-auto border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-nowrap min-w-[360px]">Product</th>
                      <th className="px-4 py-3 text-left font-semibold text-nowrap">HSN</th>
                      <th className="px-4 py-3 text-left font-semibold text-nowrap">Batch No</th>
                      <th className="px-4 py-3 text-right font-semibold text-nowrap">Qty</th>
                      <th className="px-4 py-3 text-left font-semibold text-nowrap">Unit</th>
                      <th className="px-4 py-3 text-right font-semibold text-nowrap">Price</th>
                      <th className="px-4 py-3 text-right font-semibold text-nowrap">Amount</th>
                      <th className="px-4 py-3 text-right font-semibold text-nowrap">GST %</th>
                      <th className="px-4 py-3 text-right font-semibold text-nowrap">Total w/ GST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const amount = calculateTotalAmount(item.quantity, item.purchasePrice);
                      const gstAmount = calculateGSTAmount(amount, item.gst);
                      const totalWithGST = calculateTotalWithGST(amount, gstAmount);

                      return (
                        <tr key={item.id} className="border-b hover:bg-gray-50">
                          <td className="px-2 py-3 min-w-[360px]">
                            <Input
                              value={item.productName || products.find((product) => product.id === item.productId)?.name || item.productId}
                              readOnly
                              className="text-sm"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input value={item.hsnNo || ""} readOnly className="text-sm" />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              value={item.batchNo}
                              onChange={(e) => handleItemChange(item.id, "batchNo", e.target.value)}
                              className="text-sm"
                              placeholder="Enter batch no"
                              required
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.quantity || ""}
                              className="text-sm text-right"
                              readOnly
                              required
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input value={item.unit} readOnly className="text-sm" />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.purchasePrice || ""}
                              className="text-sm text-right"
                              readOnly
                              required
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-nowrap">
                            ₹ {amount.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-gray-600">
                            {item.gst ? `${item.gst}%` : "N/A"}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-green-600 text-nowrap">
                            ₹ {totalWithGST.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                          {isRcmPurchase
                            ? "Inventory items are not used for RCM Purchase."
                            : "Select a purchase order to populate items."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </div>

            {/* Summary Section */}
            <div className="bg-gray-50 rounded-lg p-4 space-y-3 border border-gray-200">
              <h4 className="font-semibold text-gray-900">Order Summary</h4>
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
                  kind="purchase"
                  tdsAmount={summaryTotals.tdsAmount}
                  tcsAmount={summaryTotals.tcsAmount}
                />
              )}
            </div>

            {/* Transport Details */}
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900">Transport & Reference</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* <div className="space-y-2">
                  <Label htmlFor="purchaseOrderNo">
                    Purchase Order No <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="purchaseOrderNo"
                    value={transport.purchaseOrderNo ?? ""}
                    readOnly
                    required
                  />
                </div> */}
                {!isRcmPurchase && (
                  <div className="space-y-2">
                    <Label htmlFor="purchaseOrderDate">Purchase Order Date</Label>
                    <Input
                      id="purchaseOrderDate"
                      type="date"
                      value={transport.purchaseOrderDate ?? ""}
                      readOnly
                    />
                  </div>
                )}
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
                  <Label htmlFor="lrNo">LR No</Label>
                  <Input
                    id="lrNo"
                    value={transport.lrNo ?? ""}
                    onChange={(e) => handleTransportChange("lrNo", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lrDate">LR Date</Label>
                  <Input
                    id="lrDate"
                    type="date"
                    value={transport.lrDate ?? ""}
                    onChange={(e) => handleTransportChange("lrDate", e.target.value)}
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
                  <Label htmlFor="destination">Destination</Label>
                  <Input
                    id="destination"
                    value={transport.destination ?? ""}
                    onChange={(e) =>
                      handleTransportChange("destination", e.target.value)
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

            <div className="space-y-4 border rounded-lg p-4">
              <h4 className="font-semibold text-gray-900">TDS / TCS</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="purchase-tds">Is TDS applicable</Label>
                  <select
                    id="purchase-tds"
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
                      <Label htmlFor="purchase-tds-percent">TDS %</Label>
                      <Input
                        id="purchase-tds-percent"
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
                      <Label htmlFor="purchase-tds-ledger">TDS Ledger *</Label>
                      <select
                        id="purchase-tds-ledger"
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
                  <Label htmlFor="purchase-tcs">Is TCS applicable</Label>
                  <select
                    id="purchase-tcs"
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
                      <Label htmlFor="purchase-tcs-percent">TCS %</Label>
                      <Input
                        id="purchase-tcs-percent"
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
                      <Label htmlFor="purchase-tcs-ledger">TCS Ledger *</Label>
                      <select
                        id="purchase-tcs-ledger"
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

            <div className="space-y-2">
              <Label htmlFor="purchaseAttachment">Invoice Attachment (PDF / Excel)</Label>
              <FileDropzone
                id="purchaseAttachment"
                value={attachmentFile}
                onChange={setAttachmentFile}
                onError={(message) => addToast(message, "error")}
                helperText="Optional. Max 10MB. Uploaded after the invoice is created."
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push("/purchase-sales")}>
                Cancel
              </Button>
              <Button type="submit" loading={loading}>
                Create Purchase
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}
