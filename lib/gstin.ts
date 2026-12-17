import { formatDate } from "@/lib/utils";

// 15-character GSTIN: state code, PAN, entity, Z, checksum.
const GSTIN_FORMAT = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// GSTIN check digit (Luhn mod 36). A matching shape with a wrong last
// character is still an invalid GSTIN.
function gstinCheckDigit(gstin14: string): string {
  let factor = 2;
  let sum = 0;
  for (let i = gstin14.length - 1; i >= 0; i -= 1) {
    let digit = factor * GSTIN_CHARS.indexOf(gstin14[i]);
    factor = factor === 2 ? 1 : 2;
    digit = Math.floor(digit / 36) + (digit % 36);
    sum += digit;
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

const READONLY_GST_KEYS = [
  "gstLegalName",
  "gstTradeName",
  "gstStatus",
  "gstTaxpayerType",
  "gstRegistrationDate",
  "gstBlockStatus",
  "gstAddress",
  "gstStateCode",
  "gstPinCode",
  "gstVerifiedAt",
] as const;

export function normalizeGstin(value?: string | null): string {
  return (value ?? "").trim().toUpperCase();
}

export function sanitizeGstinInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
}

export function hasGstinInput(value?: string | null): boolean {
  return normalizeGstin(value) !== "";
}

// Empty is allowed. A non-empty value must already look like a GSTIN
// so an obvious typo fails before the save request.
export function validateGstin(value?: string | null): string {
  const gstin = normalizeGstin(value);
  if (!gstin) return "";
  if (!GSTIN_FORMAT.test(gstin) || gstin[14] !== gstinCheckDigit(gstin.slice(0, 14))) {
    return "Invalid GSTIN format";
  }
  return "";
}

export function sameGstin(a?: string | null, b?: string | null): boolean {
  const left = normalizeGstin(a);
  return left !== "" && left === normalizeGstin(b);
}

// Send a GSTIN when one was entered. On update, send null only when the
// user cleared a GSTIN that was already saved. Omitting the key leaves
// the saved GSTIN and its GST details unchanged.
export function applyGstinForSave<T extends { gstin?: string | null }>(
  payload: T,
  gstinInput: string | null | undefined,
  previousGstin?: string | null
): T {
  const next = { ...payload } as T & Record<string, unknown>;
  for (const key of READONLY_GST_KEYS) delete next[key];

  const gstin = normalizeGstin(gstinInput);
  if (gstin) {
    next.gstin = gstin;
  } else if (normalizeGstin(previousGstin)) {
    next.gstin = null;
  } else {
    delete next.gstin;
  }
  return next;
}

export function gstStatusLabel(status?: string | null): string {
  if (!status) return "—";
  if (status === "ACT") return "Active";
  return status;
}

export type GstListStatus = "Active" | "Not verified";

export function gstListStatus(agency: {
  gstin?: string | null;
  gstStatus?: string | null;
  gstVerifiedAt?: string | null;
}): GstListStatus | null {
  if (!normalizeGstin(agency.gstin)) return null;
  if (!agency.gstVerifiedAt) return "Not verified";
  if (agency.gstStatus === "ACT") return "Active";
  return null;
}

export function formatGstDate(value?: string | null): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return formatDate(date);
}

export function readApiMessage(source: unknown): string {
  if (!source || typeof source !== "object") return "";
  const record = source as {
    message?: unknown;
    response?: { data?: { message?: unknown } };
  };
  const nested = record.response?.data?.message;
  if (typeof nested === "string" && nested.trim()) return nested.trim();
  if (typeof record.message === "string" && record.message.trim()) return record.message.trim();
  return "";
}

// Prefer the API message. A generic save error is only for saves that
// did not include a GSTIN.
export function agencySaveErrorMessage(
  source: unknown,
  gstinSubmitted: boolean,
  fallback: string
): string {
  const message = readApiMessage(source);
  if (message) return message;
  return gstinSubmitted ? "GSTIN verification failed" : fallback;
}
