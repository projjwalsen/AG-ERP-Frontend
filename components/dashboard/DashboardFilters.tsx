"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DashboardAppliedFilters, DashboardBranchOption, DashboardPeriod } from "@/app/types/dashboard";
import { allowedDashboardBranch, customDashboardRangeError, dashboardDisplayRange, DASHBOARD_PERIODS } from "@/lib/dashboard-filters";

export type { DashboardBranchOption, DashboardPeriod } from "@/app/types/dashboard";
export interface DashboardFilterValue {
  period: DashboardPeriod;
  branchId?: string;
  startDate?: string;
  endDate?: string;
}
interface DashboardFiltersProps {
  value: DashboardFilterValue;
  resolvedFilters?: DashboardAppliedFilters;
  branches: DashboardBranchOption[];
  allowAllBranches: boolean;
  periods?: { id: DashboardPeriod; label: string }[];
  optionsReady?: boolean;
  loading?: boolean;
  onChange: (value: DashboardFilterValue) => void;
}

/** Reset drafts only when the applied filters change, rather than on each KPI response. */
export function DashboardFilters(props: DashboardFiltersProps) {
  const { period, branchId, startDate, endDate } = props.value;
  return <DashboardFilterControls key={JSON.stringify([period, branchId, startDate, endDate])} {...props} />;
}

function DashboardFilterControls({ value, resolvedFilters, branches, allowAllBranches, periods = DASHBOARD_PERIODS, optionsReady = true, loading = false, onChange }: DashboardFiltersProps) {
  const id = React.useId();
  const [period, setPeriod] = React.useState(value.period);
  const [branchId, setBranchId] = React.useState(value.branchId ?? "");
  const [startDate, setStartDate] = React.useState(value.startDate ?? "");
  const [endDate, setEndDate] = React.useState(value.endDate ?? "");
  const custom = period === "CUSTOM";
  const presetDates = dashboardDisplayRange(period, resolvedFilters);
  const error = customDashboardRangeError(startDate, endDate);
  const permittedBranch = allowedDashboardBranch(branchId, branches, allowAllBranches) || (!optionsReady && !branchId);

  const apply = (nextPeriod: DashboardPeriod, nextBranch = branchId) => {
    if (!allowedDashboardBranch(nextBranch, branches, allowAllBranches) && (optionsReady || nextBranch)) return;
    if (nextPeriod === "CUSTOM" && error) return;
    onChange({ period: nextPeriod, ...(nextBranch ? { branchId: nextBranch } : {}),
      ...(nextPeriod === "CUSTOM" ? { startDate, endDate } : {}) });
  };
  const reset = () => {
    const assigned = allowAllBranches ? "" : branches[0]?.id ?? value.branchId ?? "";
    setPeriod("ALL"); setBranchId(assigned); setStartDate(""); setEndDate("");
    apply("ALL", assigned);
  };
  const labelClass = "flex min-w-0 flex-1 basis-36 flex-col gap-1 text-xs font-medium text-gray-600 sm:flex-none";
  const selectClass = "h-10 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400";

  return <form className="ml-auto flex w-full min-w-0 flex-wrap items-end justify-end gap-3 lg:w-auto" noValidate aria-label="Dashboard filters"
    onSubmit={(event) => { event.preventDefault(); apply(period); }}>
    <label htmlFor={`${id}-branch`} className={`${labelClass} sm:w-44`}>
      Branch
      <select id={`${id}-branch`} className={selectClass} value={branchId}
        disabled={!branches.length || (!allowAllBranches && branches.length <= 1)}
        onChange={(event) => { setBranchId(event.target.value); apply(period, event.target.value); }}>
        {allowAllBranches && <option value="">All Branches</option>}
        {!allowAllBranches && !branches.length && <option value="">Loading assigned branch…</option>}
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
    </label>
    <label htmlFor={`${id}-period`} className={`${labelClass} sm:w-52`}>
      Period
      <select id={`${id}-period`} className={selectClass} value={period} onChange={(event) => {
        const next = event.target.value as DashboardPeriod;
        setPeriod(next);
        if (next !== "CUSTOM") apply(next);
      }}>
        {periods.filter((option) => option.id !== "LAST_3_MONTHS").map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </label>
    <div className={`${labelClass} sm:w-40`}>
      <label htmlFor={`${id}-from`}>From</label>
      <Input id={`${id}-from`} type="date" autoFormatDate disabled={!custom} readOnly={!custom}
        value={custom ? startDate : presetDates.startDate} className="h-10 rounded-lg"
        data-date-range="start" onChange={(event) => setStartDate(event.target.value)} />
    </div>
    <div className={`${labelClass} sm:w-40`}>
      <label htmlFor={`${id}-to`}>To</label>
      <Input id={`${id}-to`} type="date" autoFormatDate disabled={!custom} readOnly={!custom}
        value={custom ? endDate : presetDates.endDate} className="h-10 rounded-lg"
        data-date-range="end" onChange={(event) => setEndDate(event.target.value)} />
    </div>
    {custom && <Button type="submit" className="h-10 max-w-full rounded-lg whitespace-normal"
      disabled={Boolean(error) || !permittedBranch || loading}>Apply Range</Button>}
    <Button type="button" variant="outline" className="h-10 max-w-full rounded-lg whitespace-normal" onClick={reset}>Reset</Button>
    {custom && error && <p role="status" className="w-full text-right text-xs text-amber-700">{error}</p>}
  </form>;
}
