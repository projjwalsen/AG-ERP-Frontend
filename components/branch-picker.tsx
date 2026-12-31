"use client";

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { Branch } from "@/app/types/branch";

export function BranchPicker({
  id,
  branches,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  branches: Branch[];
  value: string[];
  onChange: (branchIds: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (branchId: string, checked: boolean) => {
    if (checked) {
      onChange([...new Set([...value, branchId])]);
      return;
    }
    onChange(value.filter((id) => id !== branchId));
  };

  return (
    <div className="space-y-2">
      <Label id={id ? `${id}-label` : undefined}>Branch *</Label>
      <div
        id={id}
        role="group"
        aria-labelledby={id ? `${id}-label` : undefined}
        className="space-y-2 rounded-lg border border-gray-200 bg-white p-3"
      >
        {branches.length === 0 ? (
          <p className="text-sm text-gray-500">No active branches available</p>
        ) : (
          branches.map((branch) => {
            const checked = value.includes(branch.id);
            return (
              <label
                key={branch.id}
                className="flex cursor-pointer items-start gap-2 text-sm text-gray-800"
              >
                <Checkbox
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(next) => toggle(branch.id, next === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">{branch.name}</span>
                  {branch.code ? (
                    <span className="ml-2 text-xs text-gray-500">{branch.code}</span>
                  ) : null}
                </span>
              </label>
            );
          })
        )}
      </div>
      <p className="text-xs text-gray-500">
        Choose one or more branches this record belongs to.
      </p>
    </div>
  );
}

export function AssignedBranchNames({
  branches,
}: {
  branches?: { branchId: string; branch?: { name: string } | null }[] | null;
}) {
  const names = (branches || []).map((row) => row.branch?.name).filter(Boolean);
  if (names.length === 0) return null;
  return (
    <p className="mt-0.5 max-w-xs truncate text-xs text-gray-500" title={names.join(", ")}>
      Branch: {names.join(", ")}
    </p>
  );
}

export function productAssignedToBranch(
  product: { branches?: { branchId: string }[] | null },
  branchId?: string
) {
  if (!branchId) return true;
  const assigned = product.branches?.map((row) => row.branchId) ?? [];
  if (assigned.length === 0) return true;
  return assigned.includes(branchId);
}

export function agencyAssignedToBranch(
  agency: { branches?: { branchId: string }[] | null },
  branchId?: string
) {
  if (!branchId) return true;
  const assigned = agency.branches?.map((row) => row.branchId) ?? [];
  if (assigned.length === 0) return true;
  return assigned.includes(branchId);
}
