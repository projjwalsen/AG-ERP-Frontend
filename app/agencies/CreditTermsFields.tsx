"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  CreditTermsErrors,
  CreditTermsFormState,
  creditLimitListText,
  creditPeriodListText,
  CreditTermsSource,
  sanitizeDecimalInput,
  validateCreditLimitAmount,
  validateCreditPeriodDays,
} from "@/lib/agency-credit";

export function CreditTermsFields({
  idPrefix,
  value,
  onChange,
  errors,
  onErrorsChange,
}: {
  idPrefix: string;
  value: CreditTermsFormState;
  onChange: (next: CreditTermsFormState) => void;
  errors: CreditTermsErrors;
  onErrorsChange: (next: CreditTermsErrors) => void;
}) {
  const daysId = `${idPrefix}-credit-period-days`;
  const limitId = `${idPrefix}-credit-limit`;

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-gray-900">Credit terms</p>
      <div className="grid grid-cols-2 divide-x divide-gray-100 rounded-lg border border-gray-200">
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${idPrefix}-credit-period`} className="cursor-pointer">
              Credit period
            </Label>
            <Switch
              id={`${idPrefix}-credit-period`}
              checked={value.creditPeriodEnabled}
              onCheckedChange={(checked) => {
                onChange({
                  ...value,
                  creditPeriodEnabled: checked,
                  creditPeriodDays: checked ? value.creditPeriodDays : "",
                });
                if (!checked) {
                  onErrorsChange({ ...errors, creditPeriodDays: undefined });
                }
              }}
            />
          </div>
          {value.creditPeriodEnabled && (
            <div className="space-y-2">
              <Label htmlFor={daysId}>In Days</Label>
              <Input
                id={daysId}
                inputMode="numeric"
                autoComplete="off"
                value={value.creditPeriodDays}
                placeholder="30"
                aria-invalid={Boolean(errors.creditPeriodDays)}
                error={errors.creditPeriodDays}
                onChange={(e) => {
                  const creditPeriodDays = sanitizeDecimalInput(e.target.value);
                  onChange({ ...value, creditPeriodDays });
                  if (errors.creditPeriodDays) {
                    onErrorsChange({
                      ...errors,
                      creditPeriodDays: validateCreditPeriodDays(creditPeriodDays),
                    });
                  }
                }}
              />
            </div>
          )}
        </div>

        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${idPrefix}-credit-limit-switch`} className="cursor-pointer">
              Credit limit
            </Label>
            <Switch
              id={`${idPrefix}-credit-limit-switch`}
              checked={value.creditLimitEnabled}
              onCheckedChange={(checked) => {
                onChange({
                  ...value,
                  creditLimitEnabled: checked,
                  creditLimit: checked ? value.creditLimit : "",
                });
                if (!checked) {
                  onErrorsChange({ ...errors, creditLimit: undefined });
                }
              }}
            />
          </div>
          {value.creditLimitEnabled && (
            <div className="space-y-2">
              <Label htmlFor={limitId}>Limit in Rupees</Label>
              <Input
                id={limitId}
                inputMode="decimal"
                autoComplete="off"
                value={value.creditLimit}
                placeholder="10000.00"
                aria-invalid={Boolean(errors.creditLimit)}
                error={errors.creditLimit}
                onChange={(e) => {
                  const creditLimit = sanitizeDecimalInput(e.target.value);
                  onChange({ ...value, creditLimit });
                  if (errors.creditLimit) {
                    onErrorsChange({
                      ...errors,
                      creditLimit: validateCreditLimitAmount(creditLimit),
                    });
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AgencyCreditListCell({ agency }: { agency: CreditTermsSource }) {
  const period = creditPeriodListText(agency);
  const limit = creditLimitListText(agency);
  if (!period && !limit) return null;
  return (
    <div className="space-y-0.5">
      {period && <p className="whitespace-nowrap text-sm text-gray-700">{period}</p>}
      {limit && <p className="whitespace-nowrap text-sm text-gray-700">{limit}</p>}
    </div>
  );
}
