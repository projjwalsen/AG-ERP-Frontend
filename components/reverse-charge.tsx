"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/utils";

const TEXT = {
  purchase: {
    title: "RCM Purchase",
    note: "Reverse charge applicable. We pay the GST directly to the government.",
    taxable: "Taxable Value",
    net: "Bill Value (payable to vendor)",
  },
  sale: {
    title: "RCM Sale",
    note: "Reverse charge applicable. The customer pays the GST directly to the government.",
    taxable: "Taxable Value",
    net: "Bill Value (receivable from customer)",
  },
  outward: {
    title: "RCM Journal",
    note: "Reverse charge applicable. Only the amount without GST is paid.",
    taxable: "Journal Amount",
    net: "Amount to pay",
  },
  inward: {
    title: "RCM Journal",
    note: "Reverse charge applicable. Only the amount without GST is received.",
    taxable: "Journal Amount",
    net: "Amount to receive",
  },
} as const;

/** Reverse charge (RCM): the GST is not paid to the other party, so the bill is only the taxable value. */
export function ReverseChargeSection({
  kind,
  checked,
  onChange,
  taxable,
  cgst,
  sgst,
  igst,
  tcs = 0,
  disabled,
}: {
  kind: keyof typeof TEXT;
  checked: boolean;
  onChange: (checked: boolean) => void;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** TCS collected on a sale. It is billed on top of the taxable value. */
  tcs?: number;
  disabled?: boolean;
}) {
  const text = TEXT[kind];
  const gst = cgst + sgst + igst;
  const split = igst > 0 ? [["IGST", igst]] as const : [["CGST", cgst], ["SGST", sgst]] as const;

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <label htmlFor="isRcm" className="flex w-fit cursor-pointer items-start gap-3">
        <Checkbox
          id="isRcm"
          checked={checked}
          disabled={disabled}
          onCheckedChange={(value) => onChange(value === true)}
          className="mt-0.5 rounded"
        />
        <span>
          <span className="block text-sm font-semibold text-gray-900">{text.title}</span>
          <span className="block text-xs text-gray-500">{text.note}</span>
        </span>
      </label>

      {checked && (
        <dl className="w-full max-w-md rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
          <Row label={text.taxable} value={formatCurrency(taxable)} />
          <Row label="Add: Reverse GST" value={`+ ${formatCurrency(gst)}`} />
          {gst > 0 && split.map(([name, amount]) => (
            <Row key={name} label={`Reverse ${name}`} value={formatCurrency(amount)} muted />
          ))}
          <Row label="Total Amount (with GST)" value={formatCurrency(taxable + gst)} line />
          <Row label="Less: Reverse GST" value={`− ${formatCurrency(gst)}`} />
          {tcs > 0 && <Row label="Add: TCS" value={`+ ${formatCurrency(tcs)}`} />}
          <Row label={text.net} value={formatCurrency(taxable + tcs)} line strong />
        </dl>
      )}
    </div>
  );
}

/** Under an invoice total: what is really billed when the invoice is under reverse charge. */
export function RcmBillNote({ invoice }: {
  invoice?: { isRcm?: boolean | null; grandTotal?: unknown; totalGSTAmount?: unknown } | null;
}) {
  if (!invoice?.isRcm) return null;
  const bill = Number(invoice.grandTotal || 0) - Number(invoice.totalGSTAmount || 0);
  return (
    <span className="block whitespace-nowrap text-xs font-medium text-amber-700">
      RCM, bill value {formatCurrency(bill)}
    </span>
  );
}

/** Invoice summary in the view details of a reverse-charge purchase or sale. */
export function RcmInvoiceSummary({
  kind,
  invoice,
}: {
  kind: "purchase" | "sale";
  invoice: {
    grandTotal?: unknown;
    totalGSTAmount?: unknown;
    totalCGSTAmount?: unknown;
    totalSGSTAmount?: unknown;
    totalIGSTAmount?: unknown;
    subtotalAmount?: unknown;
    subTotalAmount?: unknown;
  };
}) {
  const text = TEXT[kind];
  const taxable = Number(invoice.subtotalAmount ?? invoice.subTotalAmount ?? 0);
  const gst = Number(invoice.totalGSTAmount || 0);
  const bill = Number(invoice.grandTotal || 0) - gst;
  // TCS and rounding are billed on top of the taxable value.
  const other = Math.round((bill - taxable) * 100) / 100;
  const split = ([
    ["CGST", Number(invoice.totalCGSTAmount || 0)],
    ["SGST", Number(invoice.totalSGSTAmount || 0)],
    ["IGST", Number(invoice.totalIGSTAmount || 0)],
  ] as const).filter(([, amount]) => amount > 0);

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h4 className="font-semibold text-gray-900">Invoice Summary</h4>
        <span className="rounded bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">
          {text.title}
        </span>
      </div>
      <dl>
        <Row label={text.taxable} value={formatCurrency(taxable)} />
        <Row label="Add: GST Amount" value={`+ ${formatCurrency(gst)}`} />
        {split.map(([name, amount]) => (
          <Row key={name} label={name} value={formatCurrency(amount)} muted />
        ))}
        <Row label="Total Amount (with GST)" value={formatCurrency(taxable + gst)} line />
        <Row label="Less: GST under reverse charge" value={`− ${formatCurrency(gst)}`} />
        {other !== 0 && (
          <Row
            label="TCS / Round Off"
            value={`${other > 0 ? "+" : "−"} ${formatCurrency(Math.abs(other))}`}
          />
        )}
        <Row label={text.net} value={formatCurrency(bill)} line strong />
      </dl>
      <p className="mt-3 text-xs text-amber-900">
        {kind === "purchase"
          ? "This is an RCM purchase, so the bill is the main amount without GST. We pay the GST directly to the government."
          : "This is an RCM sale, so the bill is the main amount without GST. The customer pays the GST directly to the government."}
      </p>
    </div>
  );
}

export interface RcmLedgerDetail {
  type: "SALE" | "PURCHASE";
  invoiceTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  reverseGst: number;
  netAmount: number;
}

/**
 * How the amount of a reverse-charge invoice was reached in an agency ledger.
 * The ledger row itself carries only the net amount.
 */
export function RcmLedgerBreakdown({ detail }: { detail?: RcmLedgerDetail | null }) {
  if (!detail) return null;
  const purchase = detail.type === "PURCHASE";
  const [main, reverse] = purchase ? ["Cr", "Dr"] : ["Dr", "Cr"];
  const taxes = ([["CGST", detail.cgst], ["SGST", detail.sgst], ["IGST", detail.igst]] as const)
    .filter(([, amount]) => amount > 0)
    .map(([name]) => name)
    .join(" + ");
  const rows = [
    [purchase ? "Purchase with GST" : "Sale with GST", detail.invoiceTotal, main],
    [`Less: Reverse GST${taxes ? ` (${taxes})` : ""}`, detail.reverseGst, reverse],
    [purchase ? "Net payable" : "Net receivable", detail.netAmount, main],
  ] as const;

  return (
    <dl className="mt-1.5 max-w-xs whitespace-normal rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs">
      {rows.map(([label, amount, side], index) => (
        <div
          key={label}
          className={
            index === 2
              ? "mt-1 flex justify-between gap-4 border-t border-amber-200 pt-1 font-semibold text-gray-900"
              : "flex justify-between gap-4 py-0.5 text-gray-600"
          }
        >
          <dt>{label}</dt>
          <dd className="whitespace-nowrap tabular-nums">
            {formatCurrency(amount)} {side}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Row({
  label,
  value,
  muted,
  line,
  strong,
}: {
  label: string;
  value: string;
  muted?: boolean;
  line?: boolean;
  strong?: boolean;
}) {
  return (
    <div
      className={[
        "flex items-baseline justify-between gap-4 py-1",
        muted ? "pl-4 text-xs text-gray-500" : "text-gray-700",
        line ? "mt-1 border-t border-amber-200 pt-2 font-semibold text-gray-900" : "",
        strong ? "text-base" : "",
      ].join(" ")}
    >
      <dt>{label}</dt>
      <dd className="whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  );
}
