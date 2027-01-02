"use client";

import * as React from "react";
import { Building2, Globe2, Search, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Branch } from "@/app/types/branch";

type AccessType = "ALL" | "SELECTED";

/** Searching only helps once the list is longer than a glance. */
const SEARCH_FROM = 6;

export function BranchAccessFields({
  branches,
  accessType,
  branchIds,
  onChange,
  disabled,
  error,
  allowAll = true,
}: {
  branches: Branch[];
  accessType: AccessType;
  branchIds: string[];
  onChange: (next: { accessType: AccessType; branchIds: string[] }) => void;
  disabled?: boolean;
  error?: string;
  /** False when the signed-in user does not have all branches themselves. */
  allowAll?: boolean;
}) {
  const id = React.useId();
  const [search, setSearch] = React.useState("");
  const allBranches = allowAll && accessType === "ALL";
  const selected = branches.filter((branch) => branchIds.includes(branch.id));
  const term = search.trim().toLowerCase();
  const shown = term
    ? branches.filter((branch) => `${branch.name} ${branch.code}`.toLowerCase().includes(term))
    : branches;
  const allShownSelected = shown.length > 0 && shown.every((branch) => branchIds.includes(branch.id));

  const select = (ids: string[]) => onChange({ accessType: "SELECTED", branchIds: [...new Set(ids)] });
  const toggle = (branchId: string) =>
    select(branchIds.includes(branchId) ? branchIds.filter((item) => item !== branchId) : [...branchIds, branchId]);
  const toggleShown = () => {
    const ids = shown.map((branch) => branch.id);
    select(allShownSelected ? branchIds.filter((item) => !ids.includes(item)) : [...branchIds, ...ids]);
  };

  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-xs font-medium text-gray-700">Branch Access *</legend>

      {allowAll && (
        <div className="grid gap-3 sm:grid-cols-2">
          <AccessOption
            name={`${id}-access`}
            icon={Globe2}
            title="All branches"
            text="Includes branches added later"
            checked={allBranches}
            disabled={disabled}
            onSelect={() => onChange({ accessType: "ALL", branchIds: [] })}
          />
          <AccessOption
            name={`${id}-access`}
            icon={Building2}
            title="Selected branches"
            text="Choose one or more"
            checked={!allBranches}
            disabled={disabled}
            onSelect={() => onChange({ accessType: "SELECTED", branchIds })}
          />
        </div>
      )}

      {!allBranches && (
        <div className={cn("overflow-hidden rounded-lg border bg-white", error ? "border-red-400" : "border-gray-200")}>
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-3 py-2">
            <p className="text-xs text-gray-600" aria-live="polite">
              <span className="font-semibold text-gray-900">{selected.length}</span> of {branches.length} selected
            </p>
            {shown.length > 1 && (
              <button
                type="button"
                onClick={toggleShown}
                className="text-xs font-medium text-green-700 hover:underline disabled:opacity-50"
              >
                {allShownSelected ? "Clear" : "Select"} all{term ? " found" : ""}
              </button>
            )}
          </div>

          {selected.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 border-b border-gray-200 px-3 py-2">
              {selected.map((branch) => (
                <li
                  key={branch.id}
                  className="inline-flex items-center gap-1 rounded-full bg-green-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-green-800"
                >
                  {branch.name}
                  <button
                    type="button"
                    aria-label={`Remove ${branch.name}`}
                    onClick={() => toggle(branch.id)}
                    className="rounded-full p-0.5 hover:bg-green-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {branches.length >= SEARCH_FROM && (
            <div className="relative border-b border-gray-200 p-2">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                aria-label="Search branches"
                placeholder="Search branch name or code"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                // Enter would submit the surrounding form.
                onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                className="h-9 pl-8"
              />
            </div>
          )}

          <div className="grid max-h-64 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
            {shown.map((branch) => {
              const checked = branchIds.includes(branch.id);
              const place = [branch.city, branch.state].filter(Boolean).join(", ");
              return (
                <Label
                  key={branch.id}
                  htmlFor={`${id}-${branch.id}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                    checked ? "border-green-500 bg-green-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                >
                  <Checkbox
                    id={`${id}-${branch.id}`}
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={() => toggle(branch.id)}
                    className="mt-0.5 rounded bg-white"
                  />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium text-gray-900">{branch.name}</span>
                    <span className="mt-0.5 block break-words text-xs font-normal text-gray-500">
                      {[branch.code !== branch.name ? branch.code : "", place].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Label>
              );
            })}
            {shown.length === 0 && (
              <p className="py-4 text-center text-sm text-gray-500 sm:col-span-2">
                {term ? `No branch matches "${search.trim()}"` : "No branches available"}
              </p>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}

function AccessOption({
  name,
  icon: Icon,
  title,
  text,
  checked,
  disabled,
  onSelect,
}: {
  name: string;
  icon: React.ElementType;
  title: string;
  text: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors",
        "focus-within:ring-2 focus-within:ring-green-500",
        checked ? "border-green-500 bg-green-50" : "border-gray-200 bg-white hover:border-gray-300",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onSelect} className="sr-only" />
      <span className={cn("rounded-lg p-2", checked ? "bg-green-600 text-white" : "bg-gray-100 text-gray-500")}>
        <Icon className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-sm font-medium text-gray-900">{title}</span>
        <span className="block text-xs text-gray-500">{text}</span>
      </span>
    </label>
  );
}
