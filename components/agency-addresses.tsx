"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AgencyAddress, AgencyAddressType } from "@/app/types/agency";
import { emptyAgencyAddress } from "@/lib/agency-address";

const selectClass =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500";

/** Extra billing and shipping addresses on the agency forms. */
export function AgencyAddressFields({
  idPrefix,
  value,
  onChange,
  states,
  disabled,
}: {
  idPrefix: string;
  value: AgencyAddress[];
  onChange: (addresses: AgencyAddress[]) => void;
  states: { name: string; isoCode: string }[];
  disabled?: boolean;
}) {
  const update = (index: number, patch: Partial<AgencyAddress>) =>
    onChange(value.map((address, i) => (i === index ? { ...address, ...patch } : address)));

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Billing and shipping addresses</h3>
          <p className="text-xs text-gray-500">
            Add more addresses to choose from on a sales invoice. The address above is always available.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 gap-2"
          onClick={() => onChange([...value, emptyAgencyAddress()])}
          disabled={disabled}
        >
          <Plus className="h-4 w-4" />
          Add Address
        </Button>
      </div>

      {value.map((address, index) => {
        const id = (field: string) => `${idPrefix}-address-${index}-${field}`;
        return (
          <fieldset
            key={address.id ?? index}
            className="space-y-3 rounded-lg border border-gray-200 p-3"
            disabled={disabled}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Address {index + 1}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label={`Remove address ${index + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={id("type")}>Use for *</Label>
                <select
                  id={id("type")}
                  value={address.type}
                  onChange={(e) => update(index, { type: e.target.value as AgencyAddressType })}
                  className={selectClass}
                >
                  <option value="SHIPPING">Shipping</option>
                  <option value="BILLING">Billing</option>
                  <option value="BOTH">Billing and shipping</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("label")}>Name</Label>
                <Input
                  id={id("label")}
                  value={address.label || ""}
                  onChange={(e) => update(index, { label: e.target.value })}
                  placeholder="e.g., Surat warehouse"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("line1")}>Address Line 1 *</Label>
                <Input
                  id={id("line1")}
                  value={address.addressLine1}
                  onChange={(e) => update(index, { addressLine1: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("line2")}>Address Line 2</Label>
                <Input
                  id={id("line2")}
                  value={address.addressLine2 || ""}
                  onChange={(e) => update(index, { addressLine2: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor={id("city")}>City</Label>
                <Input
                  id={id("city")}
                  value={address.city || ""}
                  onChange={(e) => update(index, { city: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("state")}>State</Label>
                <select
                  id={id("state")}
                  value={address.state || ""}
                  onChange={(e) => update(index, { state: e.target.value })}
                  className={selectClass}
                >
                  <option value="">Select state</option>
                  {states.map((state) => (
                    <option key={state.isoCode} value={state.name}>{state.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("pin")}>Pin Code</Label>
                <Input
                  id={id("pin")}
                  inputMode="numeric"
                  maxLength={6}
                  value={address.pinCode || ""}
                  onChange={(e) => update(index, { pinCode: e.target.value.replace(/\D/g, "") })}
                />
              </div>
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
