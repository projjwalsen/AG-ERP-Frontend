"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReverseChargeSection } from "@/components/reverse-charge";
import type { Journal, ReferenceInvoice } from "@/app/types/journal";
import { formatCurrency } from "@/lib/utils";
import { ReferenceInvoiceSelect } from "./ReferenceInvoiceSelect";

export interface JournalGst {
  reference: ReferenceInvoice | null;
  gstPercent: number;
  /** Same state: CGST + SGST. Other state: IGST. */
  sameState: boolean;
  isRcm: boolean;
}

export const emptyJournalGst: JournalGst = {
  reference: null,
  gstPercent: 0,
  sameState: true,
  isRcm: false,
};

const round = (value: number) => Math.round(value * 100) / 100;

/** The same calculation as on the invoices. */
export function journalGstTotals(amount: number, gst: JournalGst) {
  const taxable = Number(amount) || 0;
  const percent = Number(gst.gstPercent) || 0;
  const half = gst.sameState ? round((taxable * percent) / 200) : 0;
  const igst = gst.sameState ? 0 : round((taxable * percent) / 100);
  const total = round(half * 2 + igst);
  return { cgst: half, sgst: half, igst, gst: total, total: round(taxable + total) };
}

export function journalGstFrom(journal: Journal): JournalGst {
  const igst = Number(journal.igstAmount || 0);
  const gst = Number(journal.cgstAmount || 0) + Number(journal.sgstAmount || 0) + igst;
  const reference = journal.referenceSale
    ? { ...journal.referenceSale, type: "SALE" as const }
    : journal.referencePurchase
      ? { ...journal.referencePurchase, type: "PURCHASE" as const }
      : null;
  return {
    reference,
    gstPercent: Number(journal.gstPercent ?? (gst && Number(journal.amount) ? round((gst * 100) / Number(journal.amount)) : 0)),
    sameState: igst === 0,
    isRcm: Boolean(journal.isRcm),
  };
}

export function journalGstPayload(amount: number, gst: JournalGst) {
  const totals = journalGstTotals(amount, gst);
  return {
    gstPercent: gst.gstPercent || null,
    cgstAmount: totals.cgst || null,
    sgstAmount: totals.sgst || null,
    igstAmount: totals.igst || null,
    isRcm: gst.isRcm,
    referenceSaleId: gst.reference?.type === "SALE" ? gst.reference.id : null,
    referencePurchaseId: gst.reference?.type === "PURCHASE" ? gst.reference.id : null,
  };
}

const inputClass = "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500";

/** Reference invoice, GST and reverse charge of a journal. */
export function JournalGstFields({
  branchId,
  direction,
  amount,
  value,
  onChange,
  disabled,
}: {
  branchId: string;
  direction: "" | "INWARD" | "OUTWARD";
  amount: number;
  value: JournalGst;
  onChange: (value: JournalGst) => void;
  disabled?: boolean;
}) {
  const totals = journalGstTotals(amount, value);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="journal-reference">Reference Invoice</Label>
        <ReferenceInvoiceSelect
          id="journal-reference"
          branchId={branchId}
          value={value.reference}
          disabled={disabled}
          onChange={(reference) =>
            onChange({
              ...value,
              reference,
              // The invoice already tells whether the party is in the same state.
              sameState: reference?.isSameState ?? value.sameState,
            })
          }
        />
        <p className="text-xs text-gray-500">
          Optional. The sale or purchase invoice this journal is for.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="journal-gst-percent">GST %</Label>
          <Input
            id="journal-gst-percent"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={value.gstPercent || ""}
            placeholder="0"
            disabled={disabled}
            onChange={(e) => onChange({ ...value, gstPercent: Number(e.target.value) || 0 })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="journal-gst-type">GST Type</Label>
          <select
            id="journal-gst-type"
            value={value.sameState ? "same" : "other"}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, sameState: e.target.value === "same" })}
            className={inputClass}
          >
            <option value="same">CGST + SGST (same state)</option>
            <option value="other">IGST (other state)</option>
          </select>
        </div>
      </div>

      {totals.gst > 0 && (
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm sm:grid-cols-4">
          {value.sameState ? (
            <>
              <Figure label="CGST" value={totals.cgst} />
              <Figure label="SGST" value={totals.sgst} />
            </>
          ) : (
            <Figure label="IGST" value={totals.igst} />
          )}
          <Figure label="Total GST" value={totals.gst} />
          <Figure label="Total (with GST)" value={totals.total} />
        </dl>
      )}

      <ReverseChargeSection
        kind={direction === "INWARD" ? "inward" : "outward"}
        checked={value.isRcm}
        disabled={disabled}
        onChange={(isRcm) => onChange({ ...value, isRcm })}
        taxable={Number(amount) || 0}
        cgst={totals.cgst}
        sgst={totals.sgst}
        igst={totals.igst}
      />
      {value.isRcm && totals.gst === 0 && (
        <p className="text-sm text-red-600">Enter the GST % to use reverse charge.</p>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-gray-600">{label}</dt>
      <dd className="font-semibold tabular-nums text-gray-900">{formatCurrency(value)}</dd>
    </div>
  );
}

/** GST, reverse charge and reference in the journal details windows. */
export function JournalGstDetails({ journal }: { journal: Journal }) {
  const taxes = ([
    ["CGST", journal.cgstAmount],
    ["SGST", journal.sgstAmount],
    ["IGST", journal.igstAmount],
  ] as const).filter(([, amount]) => Number(amount) > 0);
  const gst = taxes.reduce((sum, [, amount]) => sum + Number(amount), 0);
  const reference = journal.referenceSale ?? journal.referencePurchase;
  if (!taxes.length && !reference && !journal.rcmAccount) return null;

  return (
    <div className="space-y-3 rounded-lg border p-4">
      {reference && (
        <div>
          <p className="text-xs uppercase text-gray-500">Reference Invoice</p>
          <p className="font-medium">
            {reference.invoiceNo}{" "}
            <span className="text-sm font-normal text-gray-500">
              ({journal.referenceSale ? "Sale" : "Purchase"})
            </span>
          </p>
        </div>
      )}
      {taxes.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {taxes.map(([name, amount]) => <Figure key={name} label={name} value={Number(amount)} />)}
          <Figure label="Total (with GST)" value={Number(journal.amount) + gst} />
          {journal.isRcm && (
            <Figure
              label={journal.direction === "INWARD" ? "Receivable (RCM)" : "Payable (RCM)"}
              value={Number(journal.amount)}
            />
          )}
        </dl>
      )}
      {journal.rcmAccount && (
        <p className="text-sm text-gray-600">
          Automatic reverse-charge entry. It is approved and rejected together with its{" "}
          {journal.rcmSourceJournalId ? "journal" : "invoice"}.
        </p>
      )}
    </div>
  );
}

/** Small marks beside the journal head in the lists. */
export function JournalRcmTags({ journal }: { journal: Journal }) {
  const invoiceNo = (journal.referenceSale ?? journal.referencePurchase)?.invoiceNo;
  if (!journal.rcmAccount && !journal.isRcm && !invoiceNo) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
      {journal.rcmAccount && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
          Auto RCM, {journal.direction === "OUTWARD" ? "debit" : "credit"}
        </span>
      )}
      {journal.isRcm && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">RCM</span>
      )}
      {invoiceNo && <span>Ref. {invoiceNo}</span>}
    </span>
  );
}
