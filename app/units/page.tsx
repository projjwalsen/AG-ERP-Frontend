"use client";

import * as React from "react";
import { Edit, Plus, Ruler, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { unitApi } from "@/app/services/unit.service";
import type { ProductUnit } from "@/app/types/product";
import type { Unit } from "@/app/types/unit";
import { usePermissions } from "@/lib/usePermissions";

const STOCK_UNITS: { value: ProductUnit; label: string }[] = [
  { value: "KG", label: "KG (weight)" },
  { value: "LTR", label: "LTR (volume)" },
  { value: "MT", label: "MT (weight)" },
  { value: "NOS", label: "NOS (count)" },
];

const emptyForm = { name: "", symbol: "", baseUnit: "KG" as ProductUnit, conversionFactor: "1" };

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function UnitMasterPage() {
  const { canWrite } = usePermissions("PRODUCT");
  const { addToast } = useToast();
  const [units, setUnits] = React.useState<Unit[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [form, setForm] = React.useState<typeof emptyForm | null>(null);
  const [editing, setEditing] = React.useState<Unit | null>(null);
  const [saving, setSaving] = React.useState(false);

  const loadUnits = React.useCallback(async () => {
    try {
      const response = await unitApi.getAll();
      if (!response.success) throw new Error(response.message);
      setUnits(response.data?.units ?? []);
      setLoadError("");
    } catch (error) {
      setLoadError(message(error, "Failed to load units"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadUnits();
  }, [loadUnits]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
  };

  const openEdit = (unit: Unit) => {
    setEditing(unit);
    setForm({
      name: unit.name,
      symbol: unit.symbol,
      baseUnit: unit.baseUnit,
      conversionFactor: String(Number(unit.conversionFactor)),
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || saving) return;
    const conversionFactor = Number(form.conversionFactor);
    if (!form.name.trim() || !form.symbol.trim()) {
      addToast("Unit name and symbol are required", "error");
      return;
    }
    if (!(conversionFactor > 0)) {
      addToast("Conversion must be greater than zero", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        symbol: form.symbol.trim(),
        baseUnit: form.baseUnit,
        conversionFactor,
      };
      const response = editing
        ? await unitApi.update(editing.id, payload)
        : await unitApi.create(payload);
      if (!response.success) throw new Error(response.message);
      addToast(editing ? "Unit updated successfully" : "Unit added successfully", "success");
      setForm(null);
      await loadUnits();
    } catch (error) {
      addToast(message(error, "Failed to save unit"), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (unit: Unit) => {
    setSaving(true);
    try {
      const response = await unitApi.update(unit.id, { isActive: !unit.isActive });
      if (!response.success) throw new Error(response.message);
      await loadUnits();
    } catch (error) {
      addToast(message(error, "Failed to update unit"), "error");
    } finally {
      setSaving(false);
    }
  };

  const query = search.trim().toLowerCase();
  const visible = units.filter((unit) =>
    `${unit.name} ${unit.symbol}`.toLowerCase().includes(query)
  );
  const headClass = "px-4 py-3 text-left text-xs font-medium uppercase text-gray-500";

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-purple-100 p-2">
            <Ruler className="h-5 w-5 text-purple-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Unit Master</h1>
            <p className="mt-1 text-gray-500">Units of measure and how they convert to stock</p>
          </div>
        </div>
        {canWrite && (
          <Button className="gap-2" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Unit
          </Button>
        )}
      </div>

      <div className="mb-4 max-w-md">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or symbol"
          aria-label="Search units"
          icon={<Search className="h-4 w-4" />}
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-sm text-gray-500">Loading units...</p>
          ) : loadError ? (
            <div className="space-y-3 p-10 text-center text-sm text-red-600">
              <p>{loadError}</p>
              <Button variant="outline" onClick={() => void loadUnits()}>Try again</Button>
            </div>
          ) : visible.length === 0 ? (
            <p className="p-10 text-center text-sm text-gray-500">No units found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className={headClass}>Unit</th>
                    <th className={headClass}>Symbol</th>
                    <th className={headClass}>Conversion</th>
                    <th className={headClass}>Status</th>
                    {canWrite && <th className={`${headClass} text-right`}>Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visible.map((unit) => (
                    <tr key={unit.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{unit.name}</td>
                      <td className="px-4 py-3 font-mono text-gray-700">{unit.symbol}</td>
                      <td className="px-4 py-3 text-gray-600">
                        {unit.symbol === unit.baseUnit
                          ? "Stock unit"
                          : `1 ${unit.symbol} = ${Number(unit.conversionFactor)} ${unit.baseUnit}`}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={unit.isActive ? "success" : "secondary"}>
                          {unit.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          {unit.isSystem ? (
                            <span className="text-xs text-gray-500">Built-in</span>
                          ) : (
                            <div className="flex items-center justify-end">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="gap-2"
                                onClick={() => openEdit(unit)}
                                aria-label={`Edit ${unit.name}`}
                              >
                                <Edit className="h-4 w-4" />
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void toggleActive(unit)}
                                disabled={saving}
                                aria-label={`${unit.isActive ? "Deactivate" : "Activate"} ${unit.name}`}
                              >
                                {unit.isActive ? "Deactivate" : "Activate"}
                              </Button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(form)} onOpenChange={(open) => !open && !saving && setForm(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Unit" : "Add Unit"}</DialogTitle>
          </DialogHeader>
          {form && (
            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="unit-name">Unit Name *</Label>
                  <Input
                    id="unit-name"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    placeholder="e.g., Drum"
                    maxLength={60}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit-symbol">Symbol *</Label>
                  <Input
                    id="unit-symbol"
                    value={form.symbol}
                    onChange={(event) => setForm({ ...form, symbol: event.target.value.toUpperCase() })}
                    placeholder="e.g., DRUM"
                    className="font-mono"
                    maxLength={12}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit-factor">1 {form.symbol.trim() || "unit"} equals *</Label>
                  <Input
                    id="unit-factor"
                    type="number"
                    min="0.000001"
                    step="0.000001"
                    value={form.conversionFactor}
                    onChange={(event) => setForm({ ...form, conversionFactor: event.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit-base">Stock Unit *</Label>
                  <select
                    id="unit-base"
                    value={form.baseUnit}
                    onChange={(event) => setForm({ ...form, baseUnit: event.target.value as ProductUnit })}
                    className="h-9 w-full border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    {STOCK_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>{unit.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>{editing ? "Save Changes" : "Add Unit"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ToastContainer />
    </div>
  );
}
