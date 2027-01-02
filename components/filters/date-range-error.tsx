import { DATE_ERROR, dateRangeError } from "@/lib/form-validation";

export function DateRangeError({ start, end }: { start: string; end: string }) {
  const error = dateRangeError(start, end);
  // The date input reports incomplete text on blur; this reports only range order.
  return error && error !== DATE_ERROR ? <p role="alert" className="text-xs text-red-500">{error}</p> : null;
}
