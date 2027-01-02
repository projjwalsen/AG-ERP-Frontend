export const DENSITY_ERROR = "Density must be greater than 0.";
export const DATE_ERROR = "Enter a valid date.";

export function densityError(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value !== "number" && typeof value !== "string") return DENSITY_ERROR;
  const text = String(value).trim();
  if (!text || !Number.isFinite(Number(text)) || Number(text) <= 0) return DENSITY_ERROR;
  if (!/^(?:\d+(?:\.\d{0,4})?|\.\d{1,4})$/.test(text)) return "Density supports up to four decimal places.";
  return "";
}

/** Validate the calendar components before creating any Date (including years 1–99). */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

/** The manual control displays DD/MM/YYYY; invalid text is deliberately retained. */
export function parseDateText(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isCalendarDate(iso) ? iso : null;
}

/** Add separators to compact DDMMYYYY entry without truncating invalid input. */
export function formatDateEntry(text: string): string {
  if (!/^\d+$/.test(text) && !/^\d{2}\/\d{3,}$/.test(text) && !/^\d{4}\/\d+$/.test(text)) return text;
  const digits = text.replace(/\//g, "");
  return digits.slice(0, 2) + (digits.length > 2 ? `/${digits.slice(2, 4)}` : "") +
    (digits.length > 4 ? `/${digits.slice(4)}` : "");
}

export function displayDate(value: string): string {
  if (!isCalendarDate(value)) return value;
  return `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
}

export function dateRangeError(start?: string, end?: string): string {
  if ((start && !isCalendarDate(start)) || (end && !isCalendarDate(end))) return DATE_ERROR;
  return start && end && start > end ? "Start date must not be later than end date." : "";
}

export function calendarTimestamp(value: string): string {
  if (!isCalendarDate(value)) throw new Error(DATE_ERROR);
  return `${value}T00:00:00.000Z`;
}

/** Defense in depth for inline, bulk, preview and programmatically populated payloads. */
export function validateRequestBody(value: unknown): void {
  if (!value || typeof value !== "object") return;
  for (const [key, field] of Object.entries(value)) {
    if (/density$/i.test(key)) {
      const error = densityError(field);
      if (error) throw new Error(error);
    }
    if (/date$/i.test(key) && field != null && field !== "") {
      if (typeof field !== "string" || !isCalendarDate(field.split("T")[0]) ||
          (field.includes("T") && !Number.isFinite(Date.parse(field)))) throw new Error(DATE_ERROR);
    }
    if (field && typeof field === "object") validateRequestBody(field);
  }
}

export function validateRequestQuery(endpoint: string): void {
  const query = new URLSearchParams(endpoint.split("?")[1] || "");
  query.forEach((value, key) => {
    if (/date$/i.test(key) && value && !isCalendarDate(value)) throw new Error(DATE_ERROR);
    if (key === "branchId" && value && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
      throw new Error("Select a valid branch.");
    }
  });
  for (const [start, end] of [["fromDate", "toDate"], ["startDate", "endDate"]]) {
    const error = dateRangeError(query.get(start) || "", query.get(end) || "");
    if (error) throw new Error(error);
  }
}
