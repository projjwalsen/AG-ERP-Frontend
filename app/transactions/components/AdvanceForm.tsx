"use client";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { ArrowLeft, Landmark, Layers, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { createAdvanceTransaction } from "@/app/store/transactionsSlice";
import { agencyApi } from "@/app/services/agency.service";
import { branchApi } from "@/app/services/branch.service";
import { bankApi, type BankAccount } from "@/app/services/bank.service";
import { purchaseOrderApi } from "@/app/services/purchase-order.service";
import { salesOrderApi } from "@/app/services/sales-order.service";
import type { Agency } from "@/app/types/agency";
import { agencyAssignedToBranch } from "@/components/branch-picker";
import type { Branch } from "@/app/types/branch";
import {
  ADVANCE_SETTLEMENT_TYPE_OPTIONS,
  AdvanceSettlementType,
  CreateAdvancePayload,
  OrderAdvanceSummary,
  PAYMENT_THROUGH_OPTIONS,
  forcesOfflinePaymentMode,
  paymentModeForThrough,
  PaymentMode,
  PaymentThrough,
  requiredReferenceField,
  requiresBankAccount,
  Transaction,
  TransactionDirection,
} from "@/app/types/transaction";
import { formatCurrency, cn } from "@/lib/utils";
import { AdvanceSummaryCard } from "./AdvanceSummaryCard";

type AdvanceKind = "payment" | "receipt";

interface AdvanceFormProps {
  kind: AdvanceKind;
}

export function AdvanceForm({ kind }: AdvanceFormProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { addToast } = useToast();
  const isSubmitting = useAppSelector((s) => s.transactions.isSubmitting);

  const direction: TransactionDirection =
    kind === "payment" ? "OUTWARD" : "INWARD";
  const title =
    kind === "payment" ? "Create Advance Payment" : "Create Advance Receipt";
  const subtitle =
    kind === "payment"
      ? "Record an advance payment. A Purchase Order is optional."
      : "Receive an advance against an approved Sales Order.";
  const agencyLabel = kind === "payment" ? "Vendor" : "Customer";

  const [agencies, setAgencies] = React.useState<Agency[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [orders, setOrders] = React.useState<
    { id: string; no: string; date?: string; agencyId?: string; branchId?: string }[]
  >([]);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccount[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [ordersLoading, setOrdersLoading] = React.useState(false);
  const [summaryLoading, setSummaryLoading] = React.useState(false);
  const [advanceSummary, setAdvanceSummary] =
    React.useState<OrderAdvanceSummary | null>(null);

  const [branchId, setBranchId] = React.useState("");
  useDefaultBranch(branches, branchId, setBranchId);
  const [agencyId, setAgencyId] = React.useState("");
  const [settlementType, setSettlementType] =
    React.useState<AdvanceSettlementType>("LUMPSUM");
  const [thirdPartyAgencyId, setThirdPartyAgencyId] = React.useState("");
  const [orderId, setOrderId] = React.useState("");
  const [amount, setAmount] = React.useState(0);
  const [paymentThrough, setPaymentThrough] = React.useState<PaymentThrough | "">("");
  const [paymentMode, setPaymentMode] = React.useState<PaymentMode>("ONLINE");
  const [bankAccountId, setBankAccountId] = React.useState("");
  const [transactionRefNo, setTransactionRefNo] = React.useState("");
  const [referenceNo, setReferenceNo] = React.useState("");
  const [saved, setSaved] = React.useState<{
    id: string;
    advanceRefNo: string;
    remarks: string;
  } | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [branchesRes, primaryRes, bothRes] = await Promise.all([
          branchApi.getActive(),
          agencyApi.getAllPages({
            type: kind === "payment" ? "VENDOR" : "CLIENT",
          }),
          agencyApi.getAllPages({ type: "BOTH" }),
        ]);
        if (cancelled) return;
        if (branchesRes.success && branchesRes.data) {
          setBranches(branchesRes.data.branches || []);
        }
        const merged = [
          ...(primaryRes.success && primaryRes.data
            ? primaryRes.data.agencies || []
            : []),
          ...(bothRes.success && bothRes.data ? bothRes.data.agencies || [] : []),
        ].filter((a: Agency) =>
          kind === "payment"
            ? a.type === "VENDOR" || a.type === "BOTH"
            : a.type === "CLIENT" || a.type === "BOTH"
        );
        setAgencies(
          [...new Map(merged.map((a) => [a.id, a])).values()].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : "Failed to load form data",
          "error"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addToast, kind]);

  // Load approved orders for branch + agency.
  React.useEffect(() => {
    setOrderId("");
    setAdvanceSummary(null);
    setAmount(0);
    if (!branchId || !agencyId) {
      setOrders([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setOrdersLoading(true);
      try {
        if (kind === "payment") {
          const res = await purchaseOrderApi.getAll({
            status: "APPROVED",
            branchId,
            agencyId,
            limit: 1000,
          });
          if (cancelled) return;
          setOrders(
            (res.data?.data || []).map((po) => ({
              id: po.id,
              no: po.poNo,
              date: po.poDate,
              agencyId: po.agencyId,
              branchId: po.branchId,
            }))
          );
        } else {
          const res = await salesOrderApi.getAll({
            status: "APPROVED",
            branchId,
            agencyId,
            limit: 1000,
          });
          if (cancelled) return;
          setOrders(
            (res.data?.data || []).map((so) => ({
              id: so.id,
              no: so.soNo,
              date: so.soDate,
              agencyId: so.agencyId,
              branchId: so.branchId,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          addToast(
            err instanceof Error ? err.message : "Failed to load orders",
            "error"
          );
          setOrders([]);
        }
      } finally {
        if (!cancelled) setOrdersLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [agencyId, branchId, kind, addToast]);

  // Bank accounts for branch.
  React.useEffect(() => {
    setBankAccountId("");
    if (!branchId) {
      setBankAccounts([]);
      return;
    }
    let cancelled = false;
    bankApi
      .getByBranch(branchId)
      .then((res) => {
        if (!cancelled) setBankAccounts(res.success ? res.data || [] : []);
      })
      .catch(() => {
        if (!cancelled) setBankAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  // Fetch advance summary when order selected.
  React.useEffect(() => {
    setAdvanceSummary(null);
    if (!orderId) return;
    let cancelled = false;
    (async () => {
      setSummaryLoading(true);
      try {
        if (kind === "payment") {
          const res = await purchaseOrderApi.getInvoiceEntry(orderId);
          if (cancelled) return;
          const summary = res.data?.advanceSummary;
          setAdvanceSummary(summary ?? null);
          if (summary?.remainingAfterAdvance != null) {
            setAmount(Number(summary.remainingAfterAdvance) || 0);
          }
        } else {
          const res = await salesOrderApi.getInvoiceEntry(orderId);
          if (cancelled) return;
          const summary = res.data?.advanceSummary;
          setAdvanceSummary(summary ?? null);
          if (summary?.remainingAfterAdvance != null) {
            setAmount(Number(summary.remainingAfterAdvance) || 0);
          }
        }
      } catch (err) {
        if (!cancelled) {
          addToast(
            err instanceof Error ? err.message : "Failed to load advance summary",
            "error"
          );
        }
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId, kind, addToast]);

  React.useEffect(() => {
    if (settlementType !== "THIRD_PARTY") setThirdPartyAgencyId("");
  }, [settlementType]);

  const thirdPartyOptions = React.useMemo(
    () => agencies.filter((a) => a.id !== agencyId),
    [agencies, agencyId]
  );

  const remaining = Number(advanceSummary?.remainingAfterAdvance ?? NaN);
  const refField = paymentThrough
    ? requiredReferenceField(paymentThrough as PaymentThrough)
    : null;

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    if (!branchId) next.branchId = "Branch is required";
    if (!agencyId) next.agencyId = `${agencyLabel} is required`;
    if (kind === "receipt" && !orderId) {
      next.orderId = "Sales Order is required";
    }
    if (settlementType === "THIRD_PARTY") {
      if (!thirdPartyAgencyId) {
        next.thirdPartyAgencyId = "Third party agency is required";
      } else if (thirdPartyAgencyId === agencyId) {
        next.thirdPartyAgencyId =
          "Primary and Third Party agencies cannot be the same";
      }
    }
    if (settlementType === "LUMPSUM" && thirdPartyAgencyId) {
      next.thirdPartyAgencyId =
        "Third party is not allowed for Direct (Lumpsum) settlement";
    }
    if (!(amount > 0)) next.amount = "Amount must be greater than zero";
    if (
      orderId &&
      Number.isFinite(remaining) &&
      amount > remaining + 0.0001
    ) {
      next.amount = `Amount cannot exceed remaining after advance (${formatCurrency(remaining)})`;
    }
    if (!paymentThrough) next.paymentThrough = "Payment Through is required";
    if (
      paymentThrough &&
      paymentThrough !== "CASH" &&
      refField === "transactionRefNo" &&
      !transactionRefNo.trim()
    ) {
      next.transactionRefNo = "Transaction No is required for NEFT / RTGS / UPI";
    }
    if (refField === "referenceNo" && !referenceNo.trim()) {
      next.referenceNo = "Cheque / DD number is required";
    }
    if (requiresBankAccount(paymentThrough) && !bankAccountId) {
      next.bankAccountId =
        "Select the bank account this payment was made through";
    }
    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saved) return;
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    const payload: CreateAdvancePayload = {
      branchId,
      direction,
      settlementType,
      agencyId,
      amount: Number(amount),
      paymentThrough: paymentThrough || "CASH",
      paymentMode: paymentModeForThrough(paymentThrough, paymentMode),
      ...(settlementType === "THIRD_PARTY" && thirdPartyAgencyId
        ? { thirdPartyAgencyId }
        : {}),
      ...(kind === "payment"
        ? orderId
          ? { purchaseOrderId: orderId }
          : {}
        : { salesOrderId: orderId }),
      ...(bankAccountId ? { bankAccountId } : {}),
      ...(transactionRefNo.trim()
        ? { transactionRefNo: transactionRefNo.trim() }
        : {}),
      ...(referenceNo.trim() ? { referenceNo: referenceNo.trim() } : {}),
    };

    try {
      const result = await dispatch(createAdvanceTransaction(payload)).unwrap();
      const raw = result as unknown as Transaction & { data?: Transaction };
      const created =
        raw.transactionNo || raw.id || raw.advanceRefNo ? raw : raw.data;
      const advanceRefNo = created?.advanceRefNo?.trim() || "";
      const remarks = created?.remarks?.trim() || "";
      setSaved({
        id: created?.id || "",
        advanceRefNo,
        remarks,
      });
      addToast(
        advanceRefNo
          ? `${kind === "payment" ? "Advance Payment" : "Advance Receipt"} ${advanceRefNo} created`
          : `${kind === "payment" ? "Advance Payment" : "Advance Receipt"} created`,
        "success"
      );
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : String(err || "Failed to create advance"),
        "error"
      );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 space-y-5">
      <PageHeader
        title={title}
        description={subtitle}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Transactions", href: "/transactions" },
          { label: "Advances", href: "/transactions/advances" },
          { label: kind === "payment" ? "Payment" : "Receipt" },
        ]}
      />

      <Button
        variant="ghost"
        className="gap-2 -mt-2"
        type="button"
        onClick={() => router.push("/transactions/advances")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Advances
      </Button>

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">
            {kind === "payment" ? "Advance Payment Details" : "Advance Receipt Details"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <fieldset
              disabled={Boolean(saved)}
              className="min-w-0 space-y-6 border-0 p-0 disabled:opacity-70"
            >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Branch *</Label>
                <DataSelect
                  value={branchId}
                  onChange={(v) => {
                    setBranchId(v);
                    setAgencyId("");
                    setErrors((p) => ({ ...p, branchId: "" }));
                  }}
                  placeholder={loading ? "Loading…" : "Select Branch"}
                  searchable
                  clearable
                  required
                  options={branches.map<DataSelectOption>((b) => ({
                    value: b.id,
                    label: b.name,
                    description: [b.code, b.city].filter(Boolean).join(" • "),
                  }))}
                />
                {errors.branchId && (
                  <p className="text-xs text-red-500">{errors.branchId}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{agencyLabel} *</Label>
                <DataSelect
                  value={agencyId}
                  onChange={(v) => {
                    setAgencyId(v);
                    setErrors((p) => ({ ...p, agencyId: "" }));
                  }}
                  placeholder={loading ? "Loading…" : `Select ${agencyLabel}`}
                  searchable
                  clearable
                  required
                  panelClassName="w-[420px]"
                  options={agencies
                    .filter((a) => agencyAssignedToBranch(a, branchId))
                    .map<DataSelectOption>((a) => ({
                    value: a.id,
                    label: a.name,
                    description: [a.contactPerson, a.gstin].filter(Boolean).join(" • "),
                    badge: a.type,
                  }))}
                />
                {errors.agencyId && (
                  <p className="text-xs text-red-500">{errors.agencyId}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Settlement Type *</Label>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {ADVANCE_SETTLEMENT_TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.value === "THIRD_PARTY" ? Users : Layers;
                  const active = settlementType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSettlementType(opt.value)}
                      className={cn(
                        "rounded-lg border px-3 py-2.5 text-left text-sm transition",
                        active
                          ? "border-green-500 bg-green-50"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      )}
                    >
                      <div className="flex items-center gap-2 font-medium text-gray-900">
                        <Icon
                          className={cn(
                            "h-4 w-4",
                            active ? "text-green-600" : "text-gray-500"
                          )}
                        />
                        {opt.label}
                      </div>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {settlementType === "THIRD_PARTY" && (
              <div className="space-y-1.5">
                <Label>Third Party Agency *</Label>
                <DataSelect
                  value={thirdPartyAgencyId}
                  onChange={(v) => {
                    setThirdPartyAgencyId(v);
                    setErrors((p) => ({ ...p, thirdPartyAgencyId: "" }));
                  }}
                  placeholder="Select Third Party Agency"
                  searchable
                  clearable
                  required
                  options={thirdPartyOptions.map<DataSelectOption>((a) => ({
                    value: a.id,
                    label: a.name,
                    badge: a.type,
                  }))}
                />
                {errors.thirdPartyAgencyId && (
                  <p className="text-xs text-red-500">{errors.thirdPartyAgencyId}</p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>
                {kind === "payment" ? "Purchase Order" : "Sales Order *"}
              </Label>
              <DataSelect
                value={orderId}
                onChange={(v) => {
                  setOrderId(v);
                  setErrors((p) => ({ ...p, orderId: "", amount: "" }));
                }}
                placeholder={
                  !branchId || !agencyId
                    ? `Select branch and ${agencyLabel.toLowerCase()} first`
                    : ordersLoading
                      ? "Loading approved orders…"
                      : kind === "payment"
                        ? "Select approved order (optional)"
                        : "Select approved order"
                }
                searchable
                clearable
                required={kind === "receipt"}
                disabled={Boolean(saved) || !branchId || !agencyId || ordersLoading}
                panelClassName="w-[520px]"
                options={orders.map<DataSelectOption>((o) => ({
                  value: o.id,
                  label: o.no,
                  description: o.date ? String(o.date).slice(0, 10) : undefined,
                }))}
              />
              {errors.orderId && (
                <p className="text-xs text-red-500">{errors.orderId}</p>
              )}
            </div>

            {summaryLoading && (
              <p className="text-xs text-gray-500">Loading advance summary…</p>
            )}
            {advanceSummary && (
              <AdvanceSummaryCard
                summary={advanceSummary}
                kind={kind === "payment" ? "purchase" : "sale"}
              />
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Amount *</Label>
                <Input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={amount || ""}
                  onChange={(e) => {
                    setAmount(Number(e.target.value) || 0);
                    setErrors((p) => ({ ...p, amount: "" }));
                  }}
                  required
                />
                {Number.isFinite(remaining) && (
                  <p className="text-xs text-gray-500">
                    Max remaining: {formatCurrency(remaining)}
                  </p>
                )}
                {errors.amount && (
                  <p className="text-xs text-red-500">{errors.amount}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Payment Through *</Label>
                <select
                  value={paymentThrough}
                  onChange={(e) => {
                    const next = e.target.value as PaymentThrough | "";
                    setPaymentThrough(next);
                    if (forcesOfflinePaymentMode(next)) setPaymentMode("OFFLINE");
                    if (!requiresBankAccount(next)) setBankAccountId("");
                    setErrors((p) => ({ ...p, paymentThrough: "", bankAccountId: "" }));
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                >
                  <option value="">Select payment through</option>
                  {PAYMENT_THROUGH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {errors.paymentThrough && (
                  <p className="text-xs text-red-500">{errors.paymentThrough}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <select
                  value={forcesOfflinePaymentMode(paymentThrough) ? "OFFLINE" : paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as PaymentMode)
                  }
                  disabled={forcesOfflinePaymentMode(paymentThrough)}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-50 disabled:text-gray-600"
                >
                  <option value="ONLINE">Online</option>
                  <option value="OFFLINE">Offline</option>
                </select>
              </div>
              {requiresBankAccount(paymentThrough) && (
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5" />
                  Bank Account *
                </Label>
                <DataSelect
                  value={bankAccountId}
                  onChange={(value) => {
                    setBankAccountId(value);
                    setErrors((p) => ({ ...p, bankAccountId: "" }));
                  }}
                  placeholder={
                    branchId ? "Select bank account" : "Select a branch first"
                  }
                  searchable
                  disabled={!branchId}
                  options={bankAccounts.map<DataSelectOption>((a) => ({
                    value: a.id,
                    label: a.bankName,
                    description: [a.accountNumber, a.ifscCode]
                      .filter(Boolean)
                      .join(" • "),
                  }))}
                />
                {errors.bankAccountId && (
                  <p className="text-xs text-red-500">{errors.bankAccountId}</p>
                )}
              </div>
              )}
              {(refField === "transactionRefNo" ||
                paymentThrough === "NEFT" ||
                paymentThrough === "RTGS" ||
                paymentThrough === "UPI") && (
                <div className="space-y-1.5">
                  <Label>Transaction No</Label>
                  <Input
                    value={transactionRefNo}
                    onChange={(e) => setTransactionRefNo(e.target.value)}
                  />
                  {errors.transactionRefNo && (
                    <p className="text-xs text-red-500">
                      {errors.transactionRefNo}
                    </p>
                  )}
                </div>
              )}
              {(refField === "referenceNo" ||
                paymentThrough === "CHEQUE" ||
                paymentThrough === "DD") && (
                <div className="space-y-1.5">
                  <Label>Cheque / DD No</Label>
                  <Input
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="Cheque / DD number"
                    disabled={Boolean(saved)}
                  />
                  {errors.referenceNo && (
                    <p className="text-xs text-red-500">{errors.referenceNo}</p>
                  )}
                </div>
              )}
            </div>
            </fieldset>

            {saved && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Reference No</Label>
                  <Input value={saved.advanceRefNo} readOnly />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Remarks</Label>
                  <Input value={saved.remarks} readOnly />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/transactions/advances")}
              >
                {saved ? "Back to advances" : "Cancel"}
              </Button>
              {saved ? (
                saved.id ? (
                  <Button
                    type="button"
                    onClick={() => router.push(`/transactions/${saved.id}`)}
                  >
                    View advance
                  </Button>
                ) : null
              ) : (
                <Button type="submit" loading={isSubmitting}>
                  {kind === "payment"
                    ? "Create Advance Payment"
                    : "Create Advance Receipt"}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <ToastContainer />
    </div>
  );
}
