export type BranchAccessUser = {
  branchAccessType?: "ALL" | "SELECTED" | string;
  branchId?: string | null;
  branchIds?: string[] | null;
  branches?: Array<{ id: string }> | null;
};

export function assignedBranchIds(user?: BranchAccessUser | null): string[] {
  if (!user) return [];
  if (Array.isArray(user.branchIds) && user.branchIds.length) {
    return [...new Set(user.branchIds.filter(Boolean))];
  }
  if (Array.isArray(user.branches) && user.branches.length) {
    return [...new Set(user.branches.map((branch) => branch.id).filter(Boolean))];
  }
  return user.branchId ? [user.branchId] : [];
}

export function isAllBranchUser(user?: BranchAccessUser | null) {
  return user?.branchAccessType === "ALL";
}

export function isSingleBranchUser(user?: BranchAccessUser | null) {
  return !isAllBranchUser(user) && assignedBranchIds(user).length === 1;
}

export function canSelectAmongBranches(user?: BranchAccessUser | null) {
  return isAllBranchUser(user) || assignedBranchIds(user).length > 1;
}

export function defaultAssignedBranchId(user?: BranchAccessUser | null) {
  const ids = assignedBranchIds(user);
  return ids.length === 1 ? ids[0] : "";
}
