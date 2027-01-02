"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type AssetOrderLine,
  type SubGroupOption,
  lineGstAmount,
  parseGstPercent,
} from "@/lib/asset-order";
import { toStockQuantity, type OrderUnitOption } from "@/lib/order-units";
import { formatCurrency } from "@/lib/utils";

interface AssetOrderLinesProps {
  lines: AssetOrderLine[];
  onChange: (lines: AssetOrderLine[]) => void;
  subGroups: SubGroupOption[];
  priceLabel: string;
  units: OrderUnitOption[];
  groupsLoading?: boolean;
}

export function AssetOrderLines({
  lines,
  onChange,
  subGroups,
  priceLabel,
  units,
  groupsLoading,
}: AssetOrderLinesProps) {
  const update = (id: string, patch: Partial<AssetOrderLine>) => {
    onChange(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const addLine = () => {
    const nextId = String(Math.max(0, ...lines.map((line) => Number(line.id) || 0)) + 1);
    onChange([
      ...lines,
      {
        id: nextId,
        assetName: "",
        quantity: 0,
        unit: "NOS",
        price: 0,
        gstPercent: "",
        subGroupId: "",
      },
    ]);
  };

  const removeLine = (id: string) => {
    if (lines.length === 1) return;
    onChange(lines.filter((line) => line.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Asset lines</h2>
        <Button type="button" variant="outline" size="sm" className="gap-2" onClick={addLine}>
          <Plus className="h-4 w-4" />
          Add asset
        </Button>
      </div>

      {lines.map((line, index) => {
        const stock = toStockQuantity(line.quantity, line.unit, units);
        const amounts = lineGstAmount(stock.quantity, line.price, parseGstPercent(line.gstPercent));
        return (
          <div key={line.id} className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-700">Line {index + 1}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => removeLine(line.id)}
                disabled={lines.length === 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-2 md:col-span-2">
                <Label>Asset name *</Label>
                <Input
                  value={line.assetName}
                  onChange={(event) => update(line.id, { assetName: event.target.value })}
                  placeholder="Office Laptop"
                  required
                />
                <p className="text-xs text-gray-500">This name is the ledger created under the sub group.</p>
              </div>
              <div className="space-y-2">
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={line.quantity || ""}
                  onChange={(event) =>
                    update(line.id, { quantity: Number(event.target.value) || 0 })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Unit *</Label>
                <DataSelect
                  value={line.unit || "NOS"}
                  onChange={(unit) => update(line.id, { unit })}
                  required
                  showDescriptionInTrigger={false}
                  options={units}
                />
                {stock.converted && (
                  <p className="text-xs text-gray-500">
                    = {stock.quantity} {stock.unit}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>
                  {priceLabel} {stock.converted && `per ${stock.unit} `}*
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.price || ""}
                  onChange={(event) => update(line.id, { price: Number(event.target.value) || 0 })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>GST %</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.gstPercent}
                  onChange={(event) => update(line.id, { gstPercent: event.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label>GST amount</Label>
                <Input value={formatCurrency(amounts.gst)} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Line total</Label>
                <Input value={formatCurrency(amounts.total)} readOnly />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Sub group *</Label>
                <DataSelect
                  value={line.subGroupId}
                  onChange={(subGroupId) => update(line.id, { subGroupId })}
                  placeholder={groupsLoading ? "Loading groups..." : "Select sub group"}
                  required
                  searchable
                  clearable
                  panelClassName="w-[420px]"
                  options={subGroups.map<DataSelectOption>((group) => ({
                    value: group.id,
                    label: group.label,
                  }))}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
