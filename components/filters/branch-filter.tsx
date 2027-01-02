"use client";

import * as React from "react";
import { branchApi } from "@/app/services/branch.service";
import { useAppSelector } from "@/app/store/hooks";
import type { Branch } from "@/app/types/branch";
import { assignedBranchIds, canSelectAmongBranches, isAllBranchUser } from "@/lib/branch-access";
import { cn } from "@/lib/utils";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useBranchFilter(saved = "") {
  const user = useAppSelector((state) => state.auth.user);
  const [selected, setSelected] = React.useState(saved);
  const [options, setOptions] = React.useState<{ userId: string; branches: Branch[]; error: string } | null>(null);
  const allAccess = isAllBranchUser(user);
  const assignedIds = assignedBranchIds(user).filter((id) => uuid.test(id));
  const assigned = assignedIds.join(",");
  // Users with several assigned branches choose among them; an empty choice means all of theirs.
  const canSelect = canSelectAmongBranches(user);

  React.useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    branchApi.getActive().then((response) => {
      if (cancelled) return;
      setOptions({ userId: user.id, branches: response.data?.branches.filter((b) => uuid.test(b.id)) || [],
        error: response.success ? "" : response.message || "Unable to load branch options (BRANCH:VIEW required)." });
    }).catch((error: unknown) => {
      if (!cancelled) setOptions({ userId: user.id, branches: [],
        error: error instanceof Error ? error.message : "Unable to load branch options (BRANCH:VIEW required)." });
    });
    return () => { cancelled = true; };
  }, [user?.id, allAccess, assigned]);

  const loaded = Boolean(user && options?.userId === user.id);
  const branches = (options?.branches || []).filter((b) => allAccess || assignedIds.includes(b.id));
  const branchFilter = canSelect
    ? branches.some((b) => b.id === selected) ? selected : ""
    : assignedIds[0] || "";
  const setBranchFilter = (id: string) => setSelected(canSelect && branches.some((b) => b.id === id) ? id : "");
  const branchReady = loaded && (allAccess || assignedIds.length > 0);
  const branchError = options?.error || (loaded && !allAccess && !assignedIds.length ? "No branch is assigned to your account." : "");
  return { branchFilter, setBranchFilter, branches, allAccess, canSelect, branchReady, branchError, assigned };
}

export function BranchFilter({ filter, onChange, className }: {
  filter: ReturnType<typeof useBranchFilter>;
  onChange: (id: string) => void;
  className?: string;
}) {
  return <div className={cn("min-w-44", className)}>
    <select aria-label="Branch filter" value={filter.branchFilter} disabled={!filter.branchReady || !filter.canSelect}
      onChange={(event) => onChange(event.target.value)}
      className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm disabled:bg-gray-50">
      {filter.canSelect && <option value="">All Branches</option>}
      {!filter.canSelect && !filter.branches.length && <option value={filter.assigned}>{filter.assigned ? "Assigned branch" : "No assigned branch"}</option>}
      {filter.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} ({branch.code})</option>)}
    </select>
    {filter.branchError && <p role="alert" className="mt-1 max-w-sm text-xs text-red-500">{filter.branchError}</p>}
  </div>;
}
