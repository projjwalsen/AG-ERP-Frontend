"use client";

import * as React from "react";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { journalApi } from "@/app/services/journal.service";
import type { ReferenceInvoice } from "@/app/types/journal";

const keyOf = (invoice: ReferenceInvoice) => `${invoice.type}:${invoice.id}`;

const toOption = (invoice: ReferenceInvoice): DataSelectOption => ({
  value: keyOf(invoice),
  label: invoice.invoiceNo,
  description: [
    invoice.agencyName,
    invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString("en-IN") : null,
  ].filter(Boolean).join(" - "),
  badge: invoice.type === "SALE" ? "Sale" : "Purchase",
});

/** Optional link from a journal to a sale or purchase invoice. Searches on the server. */
export function ReferenceInvoiceSelect({
  id,
  branchId,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  branchId: string;
  value: ReferenceInvoice | null;
  onChange: (invoice: ReferenceInvoice | null) => void;
  disabled?: boolean;
}) {
  const [search, setSearch] = React.useState("");
  const [result, setResult] = React.useState<{
    key: string;
    failed: boolean;
    invoices: ReferenceInvoice[];
  } | null>(null);
  const key = `${branchId}|${search}`;
  const current = result?.key === key ? result : null;
  const invoices = current?.invoices ?? [];

  React.useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      journalApi.referenceInvoices({ branchId, search }).then((res) => {
        if (!cancelled) setResult({ key, failed: false, invoices: res.data?.invoices ?? [] });
      }).catch(() => {
        if (!cancelled) setResult({ key, failed: true, invoices: [] });
      });
    }, search ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [branchId, search, key]);

  // The chosen invoice must stay in the list, or the closed field would look empty.
  const choices = value && !invoices.some((invoice) => keyOf(invoice) === keyOf(value))
    ? [...(search ? [] : [value]), ...invoices]
    : invoices;

  return (
    <DataSelect
      id={id}
      value={value ? keyOf(value) : ""}
      selectedOption={value ? toOption(value) : undefined}
      onChange={(chosen) => onChange(choices.find((invoice) => keyOf(invoice) === chosen) ?? null)}
      onSearch={setSearch}
      placeholder={branchId ? "Select invoice (optional)" : "Select branch first"}
      emptyText={
        !current
          ? "Loading invoices..."
          : current.failed
            ? "Could not load invoices. Type an invoice number to try again."
            : "No invoice found"
      }
      searchable
      clearable
      disablePortal
      panelClassName="w-full"
      disabled={disabled || !branchId}
      options={choices.map(toOption)}
    />
  );
}
