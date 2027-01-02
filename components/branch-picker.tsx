"use client";

import * as React from "react";
import { DataSelect } from "@/components/ui/data-select";
import { Label } from "@/components/ui/label";
import { branchApi } from "@/app/services/branch.service";
import type { Branch } from "@/app/types/branch";

/** A product or agency belongs to exactly one branch. */
export function BranchPicker({
  id,
  branches,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  branches: Branch[];
  value: string;
  onChange: (branchId: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Branch Name *</Label>
      <DataSelect
        id={id}
        value={value}
        onChange={onChange}
        options={branches.map((branch) => ({
          value: branch.id,
          label: branch.name,
          description: branch.code,
        }))}
        placeholder={branches.length === 0 ? "No active branches available" : "Select branch"}
        showDescriptionInTrigger={false}
        disabled={disabled}
        required
        disablePortal
        panelClassName="w-full"
      />
    </div>
  );
}

/** List filter. A user with one branch sees that branch, fixed. */
export function BranchFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (branchId: string) => void;
}) {
  const [branches, setBranches] = React.useState<Branch[]>([]);

  React.useEffect(() => {
    branchApi
      .getActive()
      .then((response) => setBranches(response.data?.branches || []))
      .catch(() => setBranches([]));
  }, []);

  if (branches.length === 0) return null;
  const only = branches.length === 1;
  return (
    <select
      aria-label="Branch"
      value={only ? branches[0].id : value}
      disabled={only}
      onChange={(event) => onChange(event.target.value)}
      className="max-w-xs disabled:bg-gray-50 disabled:text-gray-600 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
    >
      {!only && <option value="">All Branches</option>}
      {branches.map((branch) => (
        <option key={branch.id} value={branch.id}>
          {branch.name}
        </option>
      ))}
    </select>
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
