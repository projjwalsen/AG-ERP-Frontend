export type BankAccountType = "SAVINGS" | "CURRENT" | "LOAN";

export const BANK_ACCOUNT_TYPE_OPTIONS: { value: BankAccountType; label: string }[] = [
  { value: "SAVINGS", label: "Savings" },
  { value: "CURRENT", label: "Current" },
  { value: "LOAN", label: "Loan/CC" },
];

const STORAGE_KEY = "erp.bankAccountTypes";

type TypeMap = Record<string, BankAccountType>;

function readMap(): TypeMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as TypeMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map: TypeMap) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function isBankAccountType(value: unknown): value is BankAccountType {
  return value === "SAVINGS" || value === "CURRENT" || value === "LOAN";
}

export function normalizeBankAccountType(value: unknown): BankAccountType | "" {
  if (value === "LOAN/CC") return "LOAN";
  return isBankAccountType(value) ? value : "";
}

export function getBankAccountType(accountId: string): BankAccountType | "" {
  if (!accountId) return "";
  const stored = readMap()[accountId];
  return isBankAccountType(stored) ? stored : "";
}

export function setBankAccountType(accountId: string, accountType: BankAccountType) {
  if (!accountId) return;
  const map = readMap();
  map[accountId] = accountType;
  writeMap(map);
}

export function bankAccountTypeLabel(value?: string | null): string {
  const match = BANK_ACCOUNT_TYPE_OPTIONS.find((option) => option.value === value);
  return match?.label || "—";
}
