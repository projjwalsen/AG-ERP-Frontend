const STORAGE_KEY = "erp.journalCategoryBranches";

type BranchMap = Record<string, string>;

function readMap(): BranchMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as BranchMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map: BranchMap) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

/** Empty string means the ledger is available to every branch. */
export function getJournalCategoryBranchId(categoryId: string): string {
  if (!categoryId) return "";
  return readMap()[categoryId] || "";
}

export function setJournalCategoryBranchId(categoryId: string, branchId: string) {
  if (!categoryId) return;
  const map = readMap();
  if (!branchId) delete map[categoryId];
  else map[categoryId] = branchId;
  writeMap(map);
}

export function removeJournalCategoryBranchId(categoryId: string) {
  setJournalCategoryBranchId(categoryId, "");
}

export function journalCategoryVisibleForBranch(
  categoryId: string,
  branchId?: string | null,
  explicitBranchId?: string | null
) {
  const assigned = explicitBranchId || getJournalCategoryBranchId(categoryId);
  if (!assigned) return true;
  if (!branchId) return true;
  return assigned === branchId;
}
