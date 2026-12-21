import { formatCurrency } from "@/lib/utils";

/** Prisma Decimal amounts may arrive as a number or a numeric string. */
export type CreditLimitValue = number | string | null;

export interface CreditTermsSource {
  creditPeriodEnabled?: boolean | null;
  creditPeriodDays?: number | null;
  creditLimitEnabled?: boolean | null;
  creditLimit?: CreditLimitValue;
}

export interface CreditTermsFormState {
  creditPeriodEnabled: boolean;
  creditPeriodDays: string;
  creditLimitEnabled: boolean;
  creditLimit: string;
}

export interface CreditTermsErrors {
  creditPeriodDays?: string;
  creditLimit?: string;
}

export interface CreditTermsPayload {
  creditPeriodEnabled: boolean;
  creditPeriodDays?: number;
  creditLimitEnabled: boolean;
  creditLimit?: number;
}

export const CREDIT_PERIOD_REQUIRED =
  "Credit period days are required when credit period is enabled";
export const CREDIT_PERIOD_INVALID =
  "Credit period must be a whole number of days greater than 0";
export const CREDIT_LIMIT_REQUIRED =
  "Credit limit amount is required when credit limit is enabled";
export const CREDIT_LIMIT_POSITIVE = "Credit limit must be greater than 0";
export const CREDIT_LIMIT_DECIMALS =
  "Credit limit can have at most 2 decimal places";

export function emptyCreditTerms(): CreditTermsFormState {
  return {
    creditPeriodEnabled: false,
    creditPeriodDays: "",
    creditLimitEnabled: false,
    creditLimit: "",
  };
}

export function sanitizeDecimalInput(value: string): string {
  const cleaned = value.replace(/[^\d.-]/g, "");
  const negative = cleaned.startsWith("-");
  const unsigned = cleaned.replace(/-/g, "");
  const dot = unsigned.indexOf(".");
  const body =
    dot === -1
      ? unsigned
      : `${unsigned.slice(0, dot)}.${unsigned.slice(dot + 1).replace(/\./g, "")}`;
  return negative ? `-${body}` : body;
}

export function creditLimitToInput(value: CreditLimitValue | undefined): string {
  if (value == null) return "";
  const raw = String(value).trim();
  if (!raw || !Number.isFinite(Number(raw))) return "";
  return raw;
}

export function creditTermsFromAgency(agency: CreditTermsSource): CreditTermsFormState {
  const creditPeriodEnabled = agency.creditPeriodEnabled === true;
  const creditLimitEnabled = agency.creditLimitEnabled === true;
  return {
    creditPeriodEnabled,
    creditPeriodDays:
      creditPeriodEnabled && agency.creditPeriodDays != null
        ? String(agency.creditPeriodDays)
        : "",
    creditLimitEnabled,
    creditLimit: creditLimitEnabled ? creditLimitToInput(agency.creditLimit) : "",
  };
}

export function validateCreditPeriodDays(raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return CREDIT_PERIOD_REQUIRED;
  if (!/^\d+$/.test(value)) return CREDIT_PERIOD_INVALID;
  const days = Number(value);
  if (!Number.isSafeInteger(days) || days <= 0) return CREDIT_PERIOD_INVALID;
  return undefined;
}

export function validateCreditLimitAmount(raw: string): string | undefined {
  const value = raw.trim();
  if (!value || value === "." || value === "-" || value === "-.") {
    return CREDIT_LIMIT_REQUIRED;
  }
  if (!/^\d*\.?\d*$/.test(value) || !/\d/.test(value)) {
    return CREDIT_LIMIT_POSITIVE;
  }
  const fraction = value.includes(".") ? value.split(".")[1] ?? "" : "";
  if (fraction.length > 2) return CREDIT_LIMIT_DECIMALS;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return CREDIT_LIMIT_POSITIVE;
  return undefined;
}

export function validateCreditTerms(form: CreditTermsFormState): CreditTermsErrors {
  const errors: CreditTermsErrors = {};
  if (form.creditPeriodEnabled) {
    const message = validateCreditPeriodDays(form.creditPeriodDays);
    if (message) errors.creditPeriodDays = message;
  }
  if (form.creditLimitEnabled) {
    const message = validateCreditLimitAmount(form.creditLimit);
    if (message) errors.creditLimit = message;
  }
  return errors;
}

export function firstCreditTermsError(errors: CreditTermsErrors): string {
  return errors.creditPeriodDays || errors.creditLimit || "";
}

export function creditTermsErrorFieldId(
  idPrefix: string,
  errors: CreditTermsErrors
): string | null {
  if (errors.creditPeriodDays) return `${idPrefix}-credit-period-days`;
  if (errors.creditLimit) return `${idPrefix}-credit-limit`;
  return null;
}

export function creditFieldErrorFromMessage(message: string): CreditTermsErrors {
  const errors: CreditTermsErrors = {};
  const normalized = message.toLowerCase();
  if (normalized.includes("credit period")) errors.creditPeriodDays = message;
  if (normalized.includes("credit limit")) errors.creditLimit = message;
  return errors;
}

export function creditTermsPayload(form: CreditTermsFormState): CreditTermsPayload {
  const payload: CreditTermsPayload = {
    creditPeriodEnabled: form.creditPeriodEnabled,
    creditLimitEnabled: form.creditLimitEnabled,
  };
  if (
    form.creditPeriodEnabled &&
    !validateCreditPeriodDays(form.creditPeriodDays)
  ) {
    payload.creditPeriodDays = Number(form.creditPeriodDays.trim());
  }
  if (form.creditLimitEnabled && !validateCreditLimitAmount(form.creditLimit)) {
    const amount = Number(form.creditLimit.trim());
    payload.creditLimit = Math.round(amount * 100) / 100;
  }
  return payload;
}

function parseCreditLimit(value: CreditLimitValue | undefined): number | null {
  if (value == null || value === "") return null;
  const amount = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(amount)) return null;
  return amount;
}

export function formatCreditLimitAmount(
  value: CreditLimitValue | undefined
): string | null {
  const amount = parseCreditLimit(value);
  if (amount == null) return null;
  return formatCurrency(amount);
}

export function creditPeriodDetailText(agency: CreditTermsSource): string {
  if (agency.creditPeriodEnabled !== true || agency.creditPeriodDays == null) {
    return "Not set";
  }
  return `${agency.creditPeriodDays} days`;
}

export function creditLimitDetailText(agency: CreditTermsSource): string {
  if (agency.creditLimitEnabled !== true) return "Not set";
  return formatCreditLimitAmount(agency.creditLimit) ?? "Not set";
}

export function creditPeriodListText(agency: CreditTermsSource): string | null {
  if (agency.creditPeriodEnabled !== true || agency.creditPeriodDays == null) {
    return null;
  }
  return `${agency.creditPeriodDays} days`;
}

export function creditLimitListText(agency: CreditTermsSource): string | null {
  if (agency.creditLimitEnabled !== true) return null;
  return formatCreditLimitAmount(agency.creditLimit);
}
