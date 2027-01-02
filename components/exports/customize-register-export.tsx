"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useAppSelector } from "@/app/store/hooks";
import { registerExportApi } from "@/app/services/register-export.service";
import { ExportColumnCatalog, ExportRegister, exportPreferenceKey, restoreExportSelection } from "@/lib/register-export";

export function CustomizeRegisterExport({ register, filters, disabled }: {
  register: ExportRegister;
  filters: Record<string, string | undefined>;
  disabled?: boolean;
}) {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const { addToast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [catalogState, setCatalogState] = React.useState<{ scope: string; catalog: ExportColumnCatalog } | null>(null);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const inFlight = React.useRef(false);
  const [catalogError, setCatalogError] = React.useState("");
  const [downloadError, setDownloadError] = React.useState("");
  const [retry, setRetry] = React.useState(0);
  const scope = userId ? exportPreferenceKey(userId, register) : "";
  const catalog = catalogState?.scope === scope ? catalogState.catalog : null;

  React.useEffect(() => {
    if (!open || !scope) return;
    let cancelled = false;
    registerExportApi.getColumns(register).then((next) => {
      if (cancelled) return;
      let saved: unknown;
      try { saved = JSON.parse(localStorage.getItem(scope) || "null"); } catch { /* Use backend defaults when storage is unavailable or corrupt. */ }
      setCatalogState({ scope, catalog: next });
      const restored = restoreExportSelection(saved, next);
      setSelected(restored);
      try { localStorage.setItem(scope, JSON.stringify(restored)); } catch { /* Persistence is optional. */ }
      setCatalogError("");
      setLoading(false);
    }).catch((error: unknown) => {
      if (cancelled) return;
      setCatalogError(error instanceof Error ? error.message : "Unable to load export columns.");
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, scope, register, retry]);

  const select = (next: string[]) => {
    setSelected(next);
    setDownloadError("");
    try { localStorage.setItem(scope, JSON.stringify(next)); } catch { /* The dialog still works without persistence. */ }
  };
  const move = (index: number, delta: number) => {
    const next = [...selected];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    select(next);
  };
  const changeOpen = (next: boolean) => {
    if (inFlight.current) return;
    if (next) { setLoading(true); setCatalogError(""); setDownloadError(""); setCatalogState(null); setSearch(""); }
    setOpen(next);
  };
  const download = async () => {
    if (!catalog || !selected.length || disabled || inFlight.current) return;
    inFlight.current = true;
    setExporting(true); setDownloadError("");
    try {
      await registerExportApi.download(register, filters, selected, catalog);
      addToast(`${register === "purchase" ? "Purchase" : "Sale"} register exported successfully`, "success");
      setOpen(false);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to export register.";
      setDownloadError(message); addToast(message, "error");
    } finally { inFlight.current = false; setExporting(false); }
  };
  const byId = new Map(catalog?.columns.map((column) => [column.id, column]));
  const visible = catalog?.columns.filter((column) => column.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())) || [];

  return <>
    <Button type="button" variant="outline" size="sm" className="ml-auto h-auto min-h-8 max-w-full shrink-0 gap-1.5 whitespace-normal" disabled={disabled || !userId} onClick={() => changeOpen(true)}>
      <Download className="h-3.5 w-3.5" />Export Excel
    </Button>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" showCloseButton={!exporting}>
        <DialogHeader>
          <DialogTitle>Customize Export</DialogTitle>
          <DialogDescription>{register === "purchase" ? "Purchase" : "Sale"} Register — choose columns and their order. The current filters apply to every matching record.</DialogDescription>
        </DialogHeader>
        {loading || (!catalog && !catalogError) ? <p role="status" className="py-8 text-center text-sm text-gray-500">Loading export columns…</p>
          : catalogError ? <div className="space-y-3 py-4"><p role="alert" className="text-sm text-red-500">{catalogError}</p><Button type="button" variant="outline" onClick={() => { setLoading(true); setCatalogError(""); setRetry((value) => value + 1); }}>Retry</Button></div>
          : catalog && <>
            <div className="flex flex-wrap items-center gap-2">
              <span role="status" className="mr-auto text-sm text-gray-600">{selected.length} of {catalog.columns.length} selected</span>
              <Button type="button" size="sm" variant="outline" disabled={exporting} onClick={() => select([...catalog.defaultColumns, ...catalog.columns.map((column) => column.id).filter((id) => !catalog.defaultColumns.includes(id))])}>Select All</Button>
              <Button type="button" size="sm" variant="ghost" disabled={exporting} onClick={() => select([])}>Clear Selection</Button>
              <Button type="button" size="sm" variant="ghost" disabled={exporting} onClick={() => select([...catalog.defaultColumns])}>Reset to Default</Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">Available columns</h3>
                <Input aria-label="Search export columns" placeholder="Search columns…" value={search} disabled={exporting} onChange={(event) => setSearch(event.target.value)} icon={<Search className="h-4 w-4" />} />
                <div className="max-h-72 overflow-y-auto rounded-md border border-gray-200 p-2" aria-label="Available export columns">
                  {visible.map((column) => <label key={column.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-gray-50">
                    <input type="checkbox" checked={selected.includes(column.id)} disabled={exporting} className="accent-green-600"
                      onChange={(event) => select(event.target.checked ? [...selected, column.id] : selected.filter((id) => id !== column.id))} />
                    {column.label}
                  </label>)}
                  {!visible.length && <p className="p-3 text-sm text-gray-500">No columns match your search.</p>}
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">Export order</h3>
                <ol aria-label="Selected export order" className="max-h-84 space-y-1 overflow-y-auto rounded-md border border-gray-200 p-2">
                  {selected.map((id, index) => <li key={id} className="flex items-center gap-2 rounded bg-gray-50 px-2 py-1 text-sm">
                    <span className="w-5 text-xs text-gray-400">{index + 1}.</span><span className="mr-auto">{byId.get(id)?.label}</span>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move ${byId.get(id)?.label} up`} disabled={exporting || index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move ${byId.get(id)?.label} down`} disabled={exporting || index === selected.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                  </li>)}
                </ol>
              </div>
            </div>
            {!selected.length && <p role="alert" className="text-sm text-red-500">Select at least one column</p>}
          </>}
        {downloadError && <p role="alert" className="text-sm text-red-500">{downloadError}</p>}
        <DialogFooter>
          {exporting && <p role="status" className="mr-auto self-center text-sm text-gray-500">Preparing Excel download…</p>}
          <Button type="button" variant="outline" disabled={exporting} onClick={() => changeOpen(false)}>Cancel</Button>
          <Button type="button" loading={exporting} disabled={disabled || loading || Boolean(catalogError) || !catalog || !selected.length || exporting} onClick={download}>Download Excel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
