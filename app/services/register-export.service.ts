import { apiFetch } from "./api";
import { downloadFile } from "@/lib/download";
import { ExportColumnCatalog, ExportRegister, readColumnCatalog, registerExportQuery } from "@/lib/register-export";

const routes = {
  purchase: { catalog: "/api/purchases/export-columns", register: "api/purchases/get-all", filename: "purchases.xlsx" },
  sale: { catalog: "/api/sales/export-columns", register: "api/sales/get-all", filename: "sales.xlsx" },
};

export const registerExportApi = {
  async getColumns(register: ExportRegister): Promise<ExportColumnCatalog> {
    const response = await apiFetch<unknown>(routes[register].catalog);
    if (!response.success) throw new Error(response.message || "Unable to load export columns.");
    return readColumnCatalog(response.data);
  },
  async download(register: ExportRegister, filters: Record<string, string | undefined>, selected: string[], catalog: ExportColumnCatalog) {
    const route = routes[register];
    await downloadFile(`${route.register}?${registerExportQuery(filters, selected, catalog)}`, route.filename);
  },
};
