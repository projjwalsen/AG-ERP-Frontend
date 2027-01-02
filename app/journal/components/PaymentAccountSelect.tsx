"use client";

import * as React from "react";
import { DataSelect } from "@/components/ui/data-select";
import { Label } from "@/components/ui/label";
import { journalApi } from "@/app/services/journal.service";
import type { PaymentAccount, PaymentType } from "@/app/types/journal";

export const paymentAccountKind = (paymentThrough?: PaymentType | null) =>
  !paymentThrough || paymentThrough === "CASH" ? "CASH" : "BANK";

/**
 * The cash or bank account a journal is paid from or received into. Lists the
 * accounts of the branch that the Cash Book and the Bank Book show.
 */
export function PaymentAccountSelect({
  branchId,
  paymentThrough,
  value,
  savedAccount,
  onChange,
  disabled,
}: {
  branchId: string;
  paymentThrough?: PaymentType | null;
  value: string;
  /** Account already saved on the journal, shown even before the list has loaded. */
  savedAccount?: { id: string; name: string } | null;
  onChange: (accountId: string) => void;
  disabled?: boolean;
}) {
  const [result, setResult] = React.useState<{
    branchId: string;
    accounts: PaymentAccount[] | null;
  } | null>(null);
  const loaded = result?.branchId === branchId ? result : null;
  const kind = paymentAccountKind(paymentThrough);
  const accounts = (loaded?.accounts ?? []).filter((account) => account.kind === kind);
  const selected =
    accounts.find((account) => account.id === value) ??
    (savedAccount && savedAccount.id === value ? savedAccount : null);

  React.useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    journalApi.paymentAccounts(branchId)
      .then((res) => {
        if (!cancelled) setResult({ branchId, accounts: res.data?.accounts ?? [] });
      })
      .catch(() => {
        if (!cancelled) setResult({ branchId, accounts: null });
      });
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  // A branch usually has one cash account, so there is nothing to choose.
  const onlyAccount = accounts.length === 1 ? accounts[0].id : "";
  const selectAccount = React.useEffectEvent(onChange);
  React.useEffect(() => {
    if (!value && onlyAccount) selectAccount(onlyAccount);
  }, [value, onlyAccount]);

  const noun = kind === "CASH" ? "cash" : "bank";
  return (
    <div className="space-y-2">
      <Label htmlFor="journal-payment-account">
        {kind === "CASH" ? "Cash Account *" : "Bank Account *"}
      </Label>
      <DataSelect
        id="journal-payment-account"
        value={selected ? value : ""}
        selectedOption={selected ? { value, label: selected.name } : undefined}
        onChange={onChange}
        placeholder={branchId ? `Select ${noun} account` : "Select branch first"}
        emptyText={
          !loaded
            ? "Loading accounts..."
            : loaded.accounts === null
              ? "Could not load the accounts. Select the branch again."
              : `No ${noun} account in this branch`
        }
        searchable
        disablePortal
        panelClassName="w-full"
        disabled={disabled || !branchId}
        options={accounts.map((account) => ({
          value: account.id,
          label: account.name,
          description: account.group,
        }))}
      />
      <p className="text-xs text-gray-500">
        On approval the entry is posted to this account in the {kind === "CASH" ? "Cash Book" : "Bank Book"} and
        the Trial Balance.
      </p>
    </div>
  );
}
