/**
 * Every module that can be granted in Access Control, and the permission each
 * page needs. The sidebar, the page guard and the Access Control table all read
 * from here. Keep the keys in step with AG-ERP-Backend/src/core/permissions.ts.
 */

type Grant = { module?: string; action?: string; key?: string };

export const MODULE_GROUPS: { title: string; modules: { key: string; label: string }[] }[] = [
  {
    title: "General",
    modules: [
      { key: "DASHBOARD", label: "Dashboard" },
      { key: "DATA_IMPORT", label: "Data Import" },
      { key: "ACCESS_LOG", label: "Activity Log" },
      { key: "SETTINGS", label: "Settings" },
    ],
  },
  {
    title: "Administration",
    modules: [
      { key: "BRANCH", label: "Branch Management" },
      { key: "USER", label: "User Management" },
      { key: "ROLE", label: "Access Control" },
    ],
  },
  {
    title: "Masters & Inventory",
    modules: [
      { key: "AGENCY", label: "Agency Management" },
      { key: "PRODUCT", label: "Product Management" },
      { key: "INVENTORY", label: "Inventory Management" },
    ],
  },
  {
    title: "Manufacturing",
    modules: [
      { key: "BLENDING", label: "Blending" },
      { key: "DISTILLATION", label: "Distillation" },
    ],
  },
  {
    title: "Purchase & Sales",
    modules: [
      { key: "PURCHASE_ORDER", label: "Purchase Order" },
      { key: "SALES_ORDER", label: "Sales Order" },
      { key: "PURCHASE", label: "Purchase" },
      { key: "SALE", label: "Sales" },
      { key: "DRCR_NOTE", label: "Credit/Debit Notes" },
    ],
  },
  {
    title: "Accounts",
    modules: [
      { key: "TRANSACTION", label: "Transactions" },
      { key: "ADVANCE", label: "Advances" },
      { key: "ACCOUNT_GROUP", label: "Group" },
      { key: "LEDGER_CREATION", label: "Ledger Creation" },
      { key: "PRODUCT_LEDGER", label: "Product Ledger" },
      { key: "LEDGER", label: "Financial Ledger" },
      { key: "JOURNAL", label: "Journal" },
    ],
  },
  {
    title: "Reports",
    modules: [
      { key: "OUTSTANDING_REPORT", label: "AP/AR Report" },
      { key: "BALANCE_SHEET", label: "Balance Sheet" },
      { key: "PROFIT_AND_LOSS", label: "Profit & Loss" },
      { key: "GSTR1", label: "GSTR-1 Report" },
      { key: "GST_SUSPENSE_LOG", label: "GST Suspense Log" },
      { key: "GST_LEDGER", label: "GST Ledger" },
      { key: "STOCK_INVENTORY", label: "Inventory Report" },
      { key: "TRIAL_BALANCE", label: "Trial Balance Report" },
    ],
  },
];

const MODULE_LABELS = new Map(
  MODULE_GROUPS.flatMap((group) => group.modules.map((module) => [module.key, module.label] as const))
);

export const moduleLabel = (key: string) => MODULE_LABELS.get(key) ?? key.replace(/_/g, " ");

const REPORTS = MODULE_GROUPS.find((group) => group.title === "Reports")!.modules.map(
  (module) => `${module.key}:VIEW`
);

/** First match wins, so specific paths come before the page they sit under. */
const PAGE_ACCESS: [RegExp, string[]][] = [
  [/^\/dashboard/, ["DASHBOARD:VIEW"]],
  [/^\/import/, ["DATA_IMPORT:VIEW"]],
  [/^\/activity-log/, ["ACCESS_LOG:VIEW"]],
  [/^\/settings/, ["SETTINGS:VIEW"]],

  [/^\/branches\/new/, ["BRANCH:WRITE"]],
  [/^\/branches/, ["BRANCH:VIEW"]],
  [/^\/users\/(new|[^/]+\/edit)/, ["USER:WRITE"]],
  [/^\/users/, ["USER:VIEW"]],
  [/^\/access-control/, ["ROLE:VIEW"]],

  [/^\/agencies\/new/, ["AGENCY:WRITE"]],
  [/^\/agencies/, ["AGENCY:VIEW"]],
  [/^\/inventory-management/, ["INVENTORY:VIEW"]],
  [/^\/inventory\/(new|[^/]+\/edit)/, ["PRODUCT:WRITE"]],
  [/^\/inventory/, ["PRODUCT:VIEW"]],
  [/^\/units/, ["PRODUCT:VIEW"]],

  [/^\/manufacturing\/distillations\/new/, ["DISTILLATION:WRITE"]],
  [/^\/manufacturing\/distillations/, ["DISTILLATION:VIEW"]],
  [/^\/manufacturing\/manufactures\/(new|[^/]+\/edit)/, ["BLENDING:WRITE"]],
  [/^\/manufacturing\/manufactures/, ["BLENDING:VIEW"]],
  [/^\/manufacturing/, ["BLENDING:VIEW", "DISTILLATION:VIEW"]],

  [/^\/purchase-order\/create/, ["PURCHASE_ORDER:WRITE"]],
  [/^\/purchase-order/, ["PURCHASE_ORDER:VIEW"]],
  [/^\/sales-order\/create/, ["SALES_ORDER:WRITE"]],
  [/^\/sales-order/, ["SALES_ORDER:VIEW"]],
  [/^\/purchase-sales\/new-sale/, ["SALE:WRITE"]],
  [/^\/purchase-sales\/new/, ["PURCHASE:WRITE"]],
  [/^\/purchase-sales\/pending-sales/, ["SALE:VIEW"]],
  [/^\/purchase-sales\/pending-purchases/, ["PURCHASE:VIEW"]],
  [/^\/purchase-sales/, ["PURCHASE:VIEW", "SALE:VIEW"]],
  [/^\/debit-credit-notes\/new/, ["DRCR_NOTE:WRITE"]],
  [/^\/debit-credit-notes/, ["DRCR_NOTE:VIEW"]],

  [/^\/transactions\/advances\/(payment|receipt)/, ["ADVANCE:WRITE"]],
  [/^\/transactions\/advances/, ["ADVANCE:VIEW"]],
  [/^\/transactions\/new/, ["TRANSACTION:WRITE"]],
  [/^\/transactions\/pending/, ["TRANSACTION:VIEW"]],
  // An advance opens on the shared transaction detail page.
  [/^\/transactions\/[^/]+/, ["TRANSACTION:VIEW", "ADVANCE:VIEW"]],
  [/^\/transactions/, ["TRANSACTION:VIEW"]],

  [/^\/journal\/heads\/new/, ["ACCOUNT_GROUP:WRITE"]],
  [/^\/journal\/groups/, ["ACCOUNT_GROUP:VIEW"]],
  [/^\/journal\/categories\/new/, ["LEDGER_CREATION:WRITE"]],
  [/^\/journal\/new/, ["JOURNAL:WRITE"]],
  [/^\/journal/, ["JOURNAL:VIEW"]],
  [/^\/ledger\/creation/, ["LEDGER_CREATION:VIEW"]],
  [/^\/ledger\/financial/, ["LEDGER:VIEW"]],
  [/^\/ledger/, ["PRODUCT_LEDGER:VIEW"]],

  [/^\/reports\/(tally-)?outstanding/, ["OUTSTANDING_REPORT:VIEW"]],
  [/^\/reports\/(tally-)?balance-sheet/, ["BALANCE_SHEET:VIEW"]],
  [/^\/reports\/(tally-)?profit-and-loss/, ["PROFIT_AND_LOSS:VIEW"]],
  [/^\/reports\/(tally-)?gstr1/, ["GSTR1:VIEW"]],
  [/^\/reports\/(tally-)?trial-balance/, ["TRIAL_BALANCE:VIEW"]],
  [/^\/reports\/gst-suspense/, ["GST_SUSPENSE_LOG:VIEW"]],
  [/^\/reports\/gst-ledger/, ["GST_LEDGER:VIEW"]],
  [/^\/reports\/inventory/, ["STOCK_INVENTORY:VIEW"]],
  [/^\/reports\/day-book/, ["DAY_BOOK:VIEW"]],
  [/^\/reports/, REPORTS],
];

/** Where to send a user after login, in sidebar order. */
const LANDING_PAGES = [
  "/dashboard", "/import", "/branches", "/users", "/access-control", "/agencies", "/inventory",
  "/manufacturing/manufactures", "/manufacturing/distillations", "/purchase-order", "/sales-order",
  "/purchase-sales", "/debit-credit-notes", "/transactions", "/transactions/advances",
  "/inventory-management", "/journal/groups", "/ledger", "/ledger/financial", "/ledger/creation",
  "/journal", "/activity-log", "/reports", "/settings",
];

export function canOpenPage(permissions: Grant[], href: string) {
  const path = href.split("?")[0];
  const needed = PAGE_ACCESS.find(([pattern]) => pattern.test(path))?.[1];
  if (!needed) return true;
  return permissions.some((p) => needed.includes(p.key ?? `${p.module}:${p.action}`));
}

/** First page the user may open, or null when no access has been given yet. */
export const firstAllowedPage = (permissions: Grant[]) =>
  LANDING_PAGES.find((href) => canOpenPage(permissions, href)) ?? null;
