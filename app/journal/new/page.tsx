"use client";
import { calendarTimestamp } from "@/lib/form-validation";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, BookOpen, FileText, Save, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout";
import { branchApi } from "@/app/services/branch.service";
import { journalApi, journalHeadApi, journalCategoryApi } from "@/app/services/journal.service";
import {
  JournalHead,
  JournalHeadType,
  JournalCategory,
  PaymentMode,
  PaymentType,
  getJournalHeadPath,
} from "@/app/types/journal";
import { Branch } from "@/app/types/branch";
import { formatCurrency } from "@/lib/utils";
import { journalCategoryVisibleForBranch } from "@/lib/journal-category-branch";
import {
  JournalGstFields,
  emptyJournalGst,
  journalGstPayload,
  journalGstTotals,
  type JournalGst,
} from "../components/JournalGstFields";
import { PaymentAccountSelect, paymentAccountKind } from "../components/PaymentAccountSelect";

const paymentModeOptions: PaymentMode[] = ["ONLINE", "OFFLINE"];
const paymentThroughOptions: PaymentType[] = [
  "CASH",
  "NEFT",
  "RTGS",
  "UPI",
  "CHEQUE",
  "DD",
  "BANK_DEPOSIT",
];

const paymentThroughLabels: Record<string, string> = {
  CASH: "Cash",
  NEFT: "NEFT",
  RTGS: "RTGS",
  UPI: "UPI",
  CHEQUE: "Cheque",
  DD: "DD",
  BANK_DEPOSIT: "Bank Deposit",
};

// Convert "YYYY-MM-DD" → ISO timestamp the backend expects.
function dateInputToIso(d: string): string {
  if (!d) return "";
  return calendarTimestamp(d);
}

interface FormState {
  branchId: string;
  type: "" | "INWARD" | "OUTWARD";
  journalHeadId: string;
  categoryId: string;
  amount: number;
  paymentMode: PaymentMode;
  paymentThrough: PaymentType;
  paymentAccountId: string;
  remarks: string;
  journalDate: string;
  isTdsApplicable: "" | "yes" | "no";
  tdsPercent: number;
  tdsCategoryId: string;
  isTcsApplicable: "" | "yes" | "no";
  tcsPercent: number;
  tcsCategoryId: string;
}

const initialForm: FormState = {
  branchId: "",
  type: "",
  journalHeadId: "",
  categoryId: "",
  amount: 0,
  paymentMode: "OFFLINE",
  paymentThrough: "CASH",
  paymentAccountId: "",
  remarks: "",
  journalDate: "",
  isTdsApplicable: "",
  tdsPercent: 0,
  tdsCategoryId: "",
  isTcsApplicable: "",
  tcsPercent: 0,
  tcsCategoryId: "",
};

export default function NewJournalPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [loading, setLoading] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [journalHeads, setJournalHeads] = React.useState<JournalHead[]>([]);
  const [categories, setCategories] = React.useState<JournalCategory[]>([]);
  const [tdsLedgers, setTdsLedgers] = React.useState<JournalCategory[]>([]);
  const [tcsLedgers, setTcsLedgers] = React.useState<JournalCategory[]>([]);
  const [loadingBranches, setLoadingBranches] = React.useState(true);
  const [loadingHeads, setLoadingHeads] = React.useState(true);
  const [form, setForm] = React.useState<FormState>(initialForm);
  const [gst, setGst] = React.useState<JournalGst>(emptyJournalGst);
  const gstTotals = journalGstTotals(form.amount, gst);
  // What is paid or received: with GST, except under reverse charge.
  const payableAmount = gst.isRcm ? Number(form.amount) || 0 : gstTotals.total;
  useDefaultBranch(branches, form.branchId, (branchId) => setForm((prev) => ({ ...prev, branchId })));

  React.useEffect(() => {
    fetchBranches();
    fetchJournalHeads();
    journalCategoryApi.list({ isActive: true }).then((res) => {
      if (res.success) {
        setCategories(
          (res.data?.categories || []).map((category) => ({
            ...category,
            branchId: category.branchId || null,
          }))
        );
      }
    }).catch(() => addToast("Failed to load journal categories", "error"));
  }, []);

  React.useEffect(() => {
    if (form.isTdsApplicable !== "yes") return;
    journalCategoryApi.listTax("TDS").then((res) => {
      if (res.success) setTdsLedgers(res.data?.categories || []);
    }).catch(() => addToast("Failed to load TDS ledgers", "error"));
  }, [form.isTdsApplicable, addToast]);

  React.useEffect(() => {
    if (form.isTcsApplicable !== "yes") return;
    journalCategoryApi.listTax("TCS").then((res) => {
      if (res.success) setTcsLedgers(res.data?.categories || []);
    }).catch(() => addToast("Failed to load TCS ledgers", "error"));
  }, [form.isTcsApplicable, addToast]);

  const fetchBranches = async () => {
    setLoadingBranches(true);
    try {
      const res = await branchApi.getActive();
      if (res.success && res.data) {
        setBranches(res.data.branches || []);
      } else {
        addToast(res.message || "Failed to load branches", "error");
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to load branches", "error");
    } finally {
      setLoadingBranches(false);
    }
  };

  const fetchJournalHeads = async () => {
    setLoadingHeads(true);
    try {
      const res = await journalHeadApi.list();
      if (res.success && res.data) {
        setJournalHeads(res.data.journalHeads || []);
      } else {
        addToast(res.message || "Failed to load journal heads", "error");
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to load journal heads", "error");
    } finally {
      setLoadingHeads(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.branchId) {
      addToast("Branch is required", "error");
      return;
    }
    if (!form.type) {
      addToast("Type (INWARD / OUTWARD) is required", "error");
      return;
    }
    if (!form.journalHeadId) {
      addToast("Journal Head is required", "error");
      return;
    }

    if (!form.amount || form.amount <= 0) {
      addToast("Amount must be greater than 0", "error");
      return;
    }
    if (!form.paymentAccountId) {
      addToast(`Select a ${paymentAccountKind(form.paymentThrough) === "CASH" ? "cash" : "bank"} account`, "error");
      return;
    }
    if (gst.isRcm && gstTotals.gst <= 0) {
      addToast("Enter the GST % to use reverse charge", "error");
      return;
    }
    if (form.isTdsApplicable === "yes" && !form.tdsCategoryId) {
      addToast("Select a TDS ledger", "error");
      return;
    }
    if (form.isTcsApplicable === "yes" && !form.tcsCategoryId) {
      addToast("Select a TCS ledger", "error");
      return;
    }

    setShowConfirm(true);
  };

  const handleConfirmCreate = async () => {
    setShowConfirm(false);
    setLoading(true);
    try {
      const tdsAmount =
        form.isTdsApplicable === "yes"
          ? Number(((Number(form.amount) || 0) * (form.tdsPercent || 0)) / 100).toFixed(2)
          : null;
      const tcsAmount =
        form.isTcsApplicable === "yes"
          ? Number(((Number(form.amount) || 0) * (form.tcsPercent || 0)) / 100).toFixed(2)
          : null;

      const res = await journalApi.create({
        branchId: form.branchId,
        journalHeadId: form.journalHeadId,
        categoryId: form.categoryId || null,
        direction: form.type as "INWARD" | "OUTWARD",
        amount: Number(form.amount),
        ...journalGstPayload(form.amount, gst),
        paymentMode:
          form.paymentThrough === "CASH" || form.paymentThrough === "BANK_DEPOSIT"
            ? "OFFLINE"
            : form.paymentMode,
        paymentThrough: form.paymentThrough,
        paymentAccountId: form.paymentAccountId,
        remarks: form.remarks.trim() || undefined,
        journalDate: dateInputToIso(form.journalDate) || undefined,
        isTdsApplicable: form.isTdsApplicable === "" ? null : form.isTdsApplicable === "yes",
        tdsPercent: form.isTdsApplicable === "yes" ? form.tdsPercent : null,
        tdsAmount: tdsAmount !== null ? Number(tdsAmount) : null,
        tdsCategoryId: form.isTdsApplicable === "yes" ? form.tdsCategoryId || null : null,
        isTcsApplicable: form.isTcsApplicable === "" ? null : form.isTcsApplicable === "yes",
        tcsPercent: form.isTcsApplicable === "yes" ? form.tcsPercent : null,
        tcsAmount: tcsAmount !== null ? Number(tcsAmount) : null,
        tcsCategoryId: form.isTcsApplicable === "yes" ? form.tcsCategoryId || null : null,
      });

      if (res.success) {
        addToast("Journal created successfully", "success");
        // Brief delay so the user sees the success toast before navigation.
        setTimeout(() => {
          router.push("/journal");
        }, 1200);
      } else {
        addToast(res.message || "Failed to create journal", "error");
        setLoading(false);
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to create journal", "error");
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm(initialForm);
    setGst(emptyJournalGst);
  };

  // Direction (inward/outward) does not filter heads — every head is available.
  const headOptions: DataSelectOption[] = React.useMemo(() => {
    if (!form.type) return [];
    return [...journalHeads]
      .sort((a, b) =>
        getJournalHeadPath(a, journalHeads).localeCompare(
          getJournalHeadPath(b, journalHeads)
        )
      )
      .map((h) => {
        const headType = String(h.type || "").toUpperCase().trim();
        const path = getJournalHeadPath(h, journalHeads);
        return {
          value: h.id,
          label: headType ? `${path} (${headType})` : path,
          description: h.ledger
            ? `${h.ledger.code ?? ""}${h.ledger.name ? " • " + h.ledger.name : ""}`
            : undefined,
          badge: headType || undefined,
        };
      });
  }, [form.type, journalHeads]);

  // Only categories linked to the selected journal head.
  const categoryOptions = React.useMemo(() => {
    if (!form.journalHeadId) return [];
    return categories.filter(
      (category) =>
        (category.journalHeadId || category.journalHead?.id) ===
          form.journalHeadId &&
        journalCategoryVisibleForBranch(
          category.id,
          form.branchId,
          category.branchId
        )
    );
  }, [categories, form.journalHeadId, form.branchId]);

  const visibleTdsLedgers = React.useMemo(
    () =>
      tdsLedgers.filter((ledger) =>
        journalCategoryVisibleForBranch(ledger.id, form.branchId, ledger.branchId)
      ),
    [tdsLedgers, form.branchId]
  );

  const visibleTcsLedgers = React.useMemo(
    () =>
      tcsLedgers.filter((ledger) =>
        journalCategoryVisibleForBranch(ledger.id, form.branchId, ledger.branchId)
      ),
    [tcsLedgers, form.branchId]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-6">
        <PageHeader
          title="Create Journal Entry"
          description="Post a manual inward or outward journal entry"
          breadcrumbs={[
            { label: "Journals", href: "/journal" },
            { label: "Create" },
          ]}
          actions={
            <Link href="/journal">
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Journals
              </Button>
            </Link>
          }
        />

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Branch + Journal Head */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                Journal Head
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="journal-branch">Branch *</Label>
                  <DataSelect
                    id="journal-branch"
                    value={form.branchId}
                    onChange={(v) => {
                      // The bank and cash accounts belong to the branch.
                      setForm({
                        ...form,
                        branchId: v,
                        paymentAccountId: v === form.branchId ? form.paymentAccountId : "",
                      });
                      // The reference invoice belongs to the branch.
                      if (v !== form.branchId) setGst((prev) => ({ ...prev, reference: null }));
                    }}
                    placeholder={
                      loadingBranches ? "Loading branches..." : "Select Branch"
                    }
                    required
                    searchable
                    clearable
                    // The route renders inside the standard page layout (no
                    // Radix dialog overlay), but the inline-render style is
                    // still useful so the panel never collides with the
                    // page's overflow-y-auto scrollable content.
                    disablePortal
                    panelClassName="w-full"
                    options={branches.map<DataSelectOption>((b) => ({
                      value: b.id,
                      label: b.name,
                      description: [b.code, b.city, b.state]
                        .filter(Boolean)
                        .join(" • "),
                    }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Type *</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["INWARD", "OUTWARD"] as const).map((t) => {
                      const active = form.type === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              type: t,
                            })
                          }
                          className={
                            "h-10 rounded-lg border text-sm font-medium transition-colors " +
                            (active
                              ? t === "INWARD"
                                ? "border-green-500 bg-green-50 text-green-700"
                                : "border-red-500 bg-red-50 text-red-700"
                              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50")
                          }
                        >
                          {t === "INWARD"
                            ? "Inward (money in)"
                            : "Outward (money out)"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="journal-head">Journal Head *</Label>
                <DataSelect
                  id="journal-head"
                  value={form.journalHeadId}
                  onChange={(v) =>
                    setForm({ ...form, journalHeadId: v, categoryId: "" })
                  }
                  placeholder={
                    !form.type
                      ? "Select type first"
                      : loadingHeads
                      ? "Loading heads..."
                      : "Select journal head"
                  }
                  required
                  searchable
                  clearable
                  disablePortal
                  panelClassName="w-full"
                  options={headOptions}
                  disabled={!form.type || loadingHeads}
                />
                {form.type && !loadingHeads && (
                  <p className="text-xs text-gray-500">
                    Showing all {headOptions.length} heads for {form.type}.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="journal-category">Journal Category</Label>
                <select
                  id="journal-category"
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm"
                  disabled={loading || !form.journalHeadId}
                >
                  <option value="">
                    {!form.journalHeadId
                      ? "Select journal head first"
                      : categoryOptions.length === 0
                        ? "No categories linked to this head"
                        : "Select category (optional)"}
                  </option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {form.journalHeadId && (
                  <p className="text-xs text-gray-500">
                    Only categories linked to the selected head are listed
                    ({categoryOptions.length}).
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Amount + Date */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                Transaction Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="journal-amount">Amount *</Label>
                  <Input
                    id="journal-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount || ""}
                    onChange={(e) =>
                      setForm({ ...form, amount: Number(e.target.value) || 0 })
                    }
                    placeholder="1000"
                    required
                    disabled={loading}
                  />
                  <p className="text-xs text-gray-500">
                    Preview:{" "}
                    <span className="font-medium text-gray-900">
                      {formatCurrency(Number(form.amount) || 0)}
                    </span>
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="journal-date">Journal Date</Label>
                  <Input
                    id="journal-date"
                    type="date"
                    value={form.journalDate}
                    onChange={(e) =>
                      setForm({ ...form, journalDate: e.target.value })
                    }
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="journal-payment-mode">Payment Mode *</Label>
                  <select
                    id="journal-payment-mode"
                    value={
                      form.paymentThrough === "CASH" || form.paymentThrough === "BANK_DEPOSIT"
                        ? "OFFLINE"
                        : form.paymentMode
                    }
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentMode: e.target.value as PaymentMode,
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-50"
                    required
                    disabled={
                      loading ||
                      form.paymentThrough === "CASH" ||
                      form.paymentThrough === "BANK_DEPOSIT"
                    }
                  >
                    {paymentModeOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="journal-payment-through">
                    Payment Through
                  </Label>
                  <select
                    id="journal-payment-through"
                    value={form.paymentThrough}
                    onChange={(e) => {
                      const paymentThrough = e.target.value as PaymentType;
                      setForm({
                        ...form,
                        paymentThrough,
                        // A bank account does not fit a cash payment, and the other way round.
                        paymentAccountId:
                          paymentAccountKind(paymentThrough) === paymentAccountKind(form.paymentThrough)
                            ? form.paymentAccountId
                            : "",
                        paymentMode:
                          paymentThrough === "CASH" || paymentThrough === "BANK_DEPOSIT"
                            ? "OFFLINE"
                            : form.paymentMode,
                      });
                    }}
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={loading}
                  >
                    {paymentThroughOptions.map((p) => (
                      <option key={p} value={p}>
                        {paymentThroughLabels[p] || p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <PaymentAccountSelect
                branchId={form.branchId}
                paymentThrough={form.paymentThrough}
                value={form.paymentAccountId}
                onChange={(paymentAccountId) => setForm((prev) => ({ ...prev, paymentAccountId }))}
                disabled={loading}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="journal-tds">Is TDS applicable</Label>
                  <select
                    id="journal-tds"
                    value={form.isTdsApplicable}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isTdsApplicable: e.target.value as "" | "yes" | "no",
                        tdsPercent: e.target.value === "yes" ? form.tdsPercent : 0,
                        tdsCategoryId: e.target.value === "yes" ? form.tdsCategoryId : "",
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                    disabled={loading}
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                {form.isTdsApplicable === "yes" && (
                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="journal-tds-percent">TDS %</Label>
                      <Input
                        id="journal-tds-percent"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.tdsPercent || ""}
                        onChange={(e) =>
                          setForm({ ...form, tdsPercent: Number(e.target.value) || 0 })
                        }
                        disabled={loading}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="journal-tds-ledger">TDS Ledger *</Label>
                      <select
                        id="journal-tds-ledger"
                        value={form.tdsCategoryId}
                        onChange={(e) => setForm({ ...form, tdsCategoryId: e.target.value })}
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                        required
                        disabled={loading}
                      >
                        <option value="">Select TDS ledger under TDS subheads</option>
                        {visibleTdsLedgers.map((ledger) => (
                          <option key={ledger.id} value={ledger.id}>
                            {ledger.name}
                            {ledger.journalHead?.name ? ` (${ledger.journalHead.name})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label>TDS Amount</Label>
                      <Input
                        value={(((Number(form.amount) || 0) * (form.tdsPercent || 0)) / 100).toFixed(2)}
                        readOnly
                        className="bg-gray-50"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="journal-tcs">Is TCS applicable</Label>
                  <select
                    id="journal-tcs"
                    value={form.isTcsApplicable}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isTcsApplicable: e.target.value as "" | "yes" | "no",
                        tcsPercent: e.target.value === "yes" ? form.tcsPercent : 0,
                        tcsCategoryId: e.target.value === "yes" ? form.tcsCategoryId : "",
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                    disabled={loading}
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                {form.isTcsApplicable === "yes" && (
                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="journal-tcs-percent">TCS %</Label>
                      <Input
                        id="journal-tcs-percent"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.tcsPercent || ""}
                        onChange={(e) =>
                          setForm({ ...form, tcsPercent: Number(e.target.value) || 0 })
                        }
                        disabled={loading}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="journal-tcs-ledger">TCS Ledger *</Label>
                      <select
                        id="journal-tcs-ledger"
                        value={form.tcsCategoryId}
                        onChange={(e) => setForm({ ...form, tcsCategoryId: e.target.value })}
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                        required
                        disabled={loading}
                      >
                        <option value="">Select TCS ledger under TCS subheads</option>
                        {visibleTcsLedgers.map((ledger) => (
                          <option key={ledger.id} value={ledger.id}>
                            {ledger.name}
                            {ledger.journalHead?.name ? ` (${ledger.journalHead.name})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label>TCS Amount</Label>
                      <Input
                        value={(((Number(form.amount) || 0) * (form.tcsPercent || 0)) / 100).toFixed(2)}
                        readOnly
                        className="bg-gray-50"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="journal-remarks">Remarks</Label>
                <textarea
                  id="journal-remarks"
                  value={form.remarks}
                  onChange={(e) =>
                    setForm({ ...form, remarks: e.target.value })
                  }
                  rows={3}
                  placeholder="Optional note..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  disabled={loading}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                Reference Invoice, GST and RCM
              </CardTitle>
            </CardHeader>
            <CardContent>
              <JournalGstFields
                branchId={form.branchId}
                direction={form.type}
                amount={form.amount}
                value={gst}
                onChange={setGst}
                disabled={loading}
              />
            </CardContent>
          </Card>

          {/* Actions */}
          <Card>
            <CardContent className="pt-5">
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={loading}
                  className="gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  Reset
                </Button>
                <Link href="/journal">
                  <Button type="button" variant="outline" disabled={loading}>
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" className="gap-2" loading={loading}>
                  <Save className="h-4 w-4" />
                  Create Journal
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        {showConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="max-w-sm w-full mx-4">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-amber-100 rounded-full">
                    <svg
                      className="h-6 w-6 text-amber-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Confirm Create Journal
                  </h3>
                </div>
                <p className="text-gray-600 mb-6">
                  Create a journal entry of{" "}
                  <span className="font-semibold text-gray-900">
                    {formatCurrency(Number(form.amount) || 0)}
                  </span>
                  ?
                  {gstTotals.gst > 0 && (
                    <span className="mt-2 block text-sm">
                      GST {formatCurrency(gstTotals.gst)}
                      {gst.isRcm ? " under reverse charge" : ""}.{" "}
                      {form.type === "INWARD" ? "Received" : "Paid"}:{" "}
                      <span className="font-semibold text-gray-900">{formatCurrency(payableAmount)}</span>
                    </span>
                  )}
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowConfirm(false)}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleConfirmCreate} loading={loading}>
                    Yes, Create
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <ToastContainer />
    </div>
  );
}
