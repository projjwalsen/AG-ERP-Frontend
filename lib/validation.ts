const compactPhone = (value?: string) => (value || "").replace(/[\s-]/g, "");

export function tenDigitPhoneError(value?: string, label = "Phone number"): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  return /^\d{10}$/.test(compactPhone(raw)) ? "" : `${label} must be 10 digits`;
}

export function mobileNumberError(value?: string): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  return /^[6-9]\d{9}$/.test(compactPhone(raw))
    ? ""
    : "Enter a valid 10-digit mobile number";
}

export function negativeGstError(value: unknown, label = "GST %"): string {
  if (value === undefined || value === null || value === "") return "";
  const gst = Number(value);
  if (!Number.isFinite(gst) || gst < 0) return `${label} cannot be negative`;
  return "";
}
