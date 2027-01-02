export type ExportRegister = "purchase" | "sale";
export interface ExportColumn { id: string; label: string }
export interface ExportColumnCatalog { columns: ExportColumn[]; defaultColumns: string[] }

export function uniqueColumnIds(value: unknown, available: readonly ExportColumn[]): string[] {
  const known = new Set(available.map((column) => column.id));
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === "string" && known.has(id)))]
    : [];
}

export function readColumnCatalog(value: unknown): ExportColumnCatalog {
  const raw = value as Partial<ExportColumnCatalog> | null;
  if (!raw || !Array.isArray(raw.columns) || !Array.isArray(raw.defaultColumns)) throw new Error("Unable to load export columns. Please retry.");
  const columns: ExportColumn[] = [];
  for (const column of raw.columns) {
    if (!column || typeof column.id !== "string" || !column.id.trim() || column.id !== column.id.trim() ||
        column.id.includes(",") || typeof column.label !== "string" || !column.label.trim()) {
      throw new Error("Unable to load export columns. Please retry.");
    }
    if (!columns.some((item) => item.id === column.id)) columns.push(column);
  }
  const defaultColumns = uniqueColumnIds(raw.defaultColumns, columns);
  if (!columns.length || !defaultColumns.length) throw new Error("No export columns are available. Please retry.");
  return { columns, defaultColumns };
}

export function restoreExportSelection(saved: unknown, catalog: ExportColumnCatalog): string[] {
  const selected = uniqueColumnIds(saved, catalog.columns);
  return selected.length ? selected : [...catalog.defaultColumns];
}

export function exportPreferenceKey(userId: string, register: ExportRegister): string {
  return `ag-erp:register-export:v1:${encodeURIComponent(userId)}:${register}`;
}

export function registerExportQuery(filters: Record<string, string | undefined>, selected: readonly string[], catalog: ExportColumnCatalog): string {
  const columns = uniqueColumnIds(selected, catalog.columns);
  if (!columns.length) throw new Error("Select at least one column");
  const query = new URLSearchParams({ export: "true", columns: columns.join(",") });
  // Export matching records across all pages; never accept page numbers or visible row IDs.
  for (const key of ["search", "status", "fromDate", "toDate", "branchId", "voucherType", "path"]) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  return query.toString();
}
