# Frontend validation, branch filters and register exports

Implemented the density/date validation and branch-filter request, the Purchase/Sale export customizer, and the compact Branch dropdown/right-aligned Export adjustment.

## Changes

- One density validator is used by product create/edit/modal forms, blending composition/previews, distillation approval, and the JSON API boundary. Raw invalid text remains editable; blank optional values are omitted rather than converted to zero. Density accepts positive finite values with up to four decimal places. Backend density messages are attached to the submitted field value when available.
- The shared Input routes dates through an explicit DD/MM/YYYY calendar validator. Invalid/incomplete text is retained, native form validity is set, and valid values are emitted as YYYY-MM-DD. Existing APIs requiring midnight ISO timestamps retain that contract after strict validation. Nested transport dates, opening-balance imports, filter queries and downloads have validation guards. Ledger/report draft filters cannot replace applied dates with invalid text or reversed ranges. The F2 range shortcut uses the same controls.
- Purchase, Sale, DR, CR, PO, SO, Journal and Transactions share a branch filter. ALL access defaults to All Branches; restricted users are pinned to their assigned UUID. Branch selection uses the selection endpoint, shows permission errors, resets pagination, scopes exports and the transactions pending counter, and protects list responses/counts from older requests. Create/edit ownership fields remain real-branch selectors.
- Purchase and Sale use Customize Export with the backend catalog, searchable checkboxes, counts, select/clear/default actions and accessible reorder buttons. Selection/order is saved separately by user and register, sanitized against the current catalog, and retained after failures. Downloads explicitly send selected stable IDs and active filters, including Purchase voucherType/path, without pagination or visible row IDs. The existing authenticated blob transport and server filename are retained.
- Purchase/Sale Branch selectors are 144px wide, constrained to the available space; Export aligns to the filter row's right edge even after wrapping.

## Verification

- Typecheck: passed with TypeScript --noEmit.
- Regression tests: 15 passed. They cover finite/positive density and precision, optional blanks, Gregorian leap-year boundaries, impossible/incomplete dates, nested transport payloads, pre-serialization validation, branch query serialization, stale list responses/counts, column order/preferences/query filtering, and blob error/filename/XLSX-byte preservation.
- Browser checks: passed in headless Chrome against the running frontend with mocked authenticated APIs. All eight registers were checked with ALL and restricted access, branch switching, page reset, retained search, invalid/leap/incomplete dates, reversed ranges, stale responses, reset, permission failure and export scope.
- Both export dialogs passed default/all, subset, reordered, single-column, amounts-only and zero-row download checks. Mock XLSX downloads were parsed to verify headers/order, omitted columns, numeric amounts/totals and full matching record counts. Search/select/reset/reorder, empty-selection blocking, persistence across users/registers/reloads, obsolete IDs, catalog retry, HTTP 400 JSON blobs, network retry, progress and duplicate-download prevention passed.
- Product create/edit, blending preview and distillation density controls passed typing/paste, zero/negative/nonfinite/precision and optional-blank checks. Product HTTP 400 density feedback and numeric/omitted request payloads passed. Purchase/Sale nested transport date controls and the F2 shortcut passed manual/paste/leap/incomplete checks.
- Layout: Purchase and Sale Branch width and Export right alignment passed at 1600, 1280, 1024, 768 and 390px viewports.
- New components, helpers, service and test files passed focused ESLint. Full-repository ESLint remains failing with 284 errors and 137 warnings in existing code. Comparing modified files with HEAD found no newly introduced ESLint errors.
- git diff --check: passed.

## Limits and screens not checked interactively

- Browser APIs were mocked. Live backend catalogs, actual account permissions, server XLSX styles/formulas/totals and production downloads were not verified. The frontend passes downloaded workbook bytes through unchanged.
- Other ledger/report screens and the legacy product edit modal were audited/typechecked but not exercised interactively. The current inventory UI routes editing to the dedicated edit page, which was checked.
- A permission-dependent header hydration warning was observed during browser runs. The harness filters that recoverable warning and fails on other page errors.
- Native operating-system calendar popup interaction was not separately automated; strict date text entry, state values and request guards were checked.

## Running checks

- npm run typecheck
- npm test
- npm run lint
- npm run test:browser (requires a running frontend, playwright-core and Chrome). Set PLAYWRIGHT_CORE_PATH when using an existing Playwright Core installation outside this project's node_modules. CHROME_PATH and FRONTEND_TEST_URL can override the Windows Chrome executable and http://localhost:3000 defaults. No additional dependencies were installed for this work.

## Files changed

- [app/activity-log/page.tsx](../app/activity-log/page.tsx)
- [app/components/import/JournalImportButton.tsx](../app/components/import/JournalImportButton.tsx)
- [app/debit-credit-notes/page.tsx](../app/debit-credit-notes/page.tsx)
- [app/inventory/[productId]/edit/page.tsx](../app/inventory/[productId]/edit/page.tsx)
- [app/inventory/new/page.tsx](../app/inventory/new/page.tsx)
- [app/inventory/page.tsx](../app/inventory/page.tsx)
- [app/journal/new/page.tsx](../app/journal/new/page.tsx)
- [app/journal/page.tsx](../app/journal/page.tsx)
- [app/ledger/[productId]/page.tsx](../app/ledger/[productId]/page.tsx)
- [app/ledger/financial/[ledgerId]/page.tsx](../app/ledger/financial/[ledgerId]/page.tsx)
- [app/ledger/financial/agency/[agencyId]/page.tsx](../app/ledger/financial/agency/[agencyId]/page.tsx)
- [app/ledger/financial/branch/[branchId]/page.tsx](../app/ledger/financial/branch/[branchId]/page.tsx)
- [app/ledger/financial/page.tsx](../app/ledger/financial/page.tsx)
- [app/manufacturing/distillations/DistillationPanel.tsx](../app/manufacturing/distillations/DistillationPanel.tsx)
- [app/manufacturing/manufactures/new/page.tsx](../app/manufacturing/manufactures/new/page.tsx)
- [app/purchase-order/page.tsx](../app/purchase-order/page.tsx)
- [app/purchase-sales/new/page.tsx](../app/purchase-sales/new/page.tsx)
- [app/purchase-sales/page.tsx](../app/purchase-sales/page.tsx)
- [app/reports/day-book/page.tsx](../app/reports/day-book/page.tsx)
- [app/reports/gst-suspense/page.tsx](../app/reports/gst-suspense/page.tsx)
- [app/reports/gstr1/page.tsx](../app/reports/gstr1/page.tsx)
- [app/reports/outstanding/page.tsx](../app/reports/outstanding/page.tsx)
- [app/reports/trial-balance/page.tsx](../app/reports/trial-balance/page.tsx)
- [app/sales-order/page.tsx](../app/sales-order/page.tsx)
- [app/services/accessLog.service.ts](../app/services/accessLog.service.ts)
- [app/services/api.ts](../app/services/api.ts)
- [app/services/import.service.ts](../app/services/import.service.ts)
- [app/services/product.service.ts](../app/services/product.service.ts)
- [app/services/register-export.service.ts](../app/services/register-export.service.ts)
- [app/services/transaction.service.ts](../app/services/transaction.service.ts)
- [app/store/debitCreditNotesSlice.ts](../app/store/debitCreditNotesSlice.ts)
- [app/store/purchaseOrdersSlice.ts](../app/store/purchaseOrdersSlice.ts)
- [app/store/purchasesSlice.ts](../app/store/purchasesSlice.ts)
- [app/store/salesOrdersSlice.ts](../app/store/salesOrdersSlice.ts)
- [app/store/salesSlice.ts](../app/store/salesSlice.ts)
- [app/store/transactionsSlice.ts](../app/store/transactionsSlice.ts)
- [app/transactions/page.tsx](../app/transactions/page.tsx)
- [app/types/transaction.ts](../app/types/transaction.ts)
- [components/exports/customize-register-export.tsx](../components/exports/customize-register-export.tsx)
- [components/filters/branch-filter.tsx](../components/filters/branch-filter.tsx)
- [components/filters/date-range-error.tsx](../components/filters/date-range-error.tsx)
- [components/layout/page-shortcuts.tsx](../components/layout/page-shortcuts.tsx)
- [components/reports/financial-statement-report.tsx](../components/reports/financial-statement-report.tsx)
- [components/reports/report-filters.tsx](../components/reports/report-filters.tsx)
- [components/ui/date-input.tsx](../components/ui/date-input.tsx)
- [components/ui/input.tsx](../components/ui/input.tsx)
- [docs/frontend-validation-exports-verification.md](../docs/frontend-validation-exports-verification.md)
- [lib/download.ts](../lib/download.ts)
- [lib/form-validation.ts](../lib/form-validation.ts)
- [lib/register-export.ts](../lib/register-export.ts)
- [lib/use-density-field-error.ts](../lib/use-density-field-error.ts)
- [package.json](../package.json)
- [tests/browser-fixtures.cjs](../tests/browser-fixtures.cjs)
- [tests/fields.browser.cjs](../tests/fields.browser.cjs)
- [tests/form-validation.test.cjs](../tests/form-validation.test.cjs)
- [tests/register-export.test.cjs](../tests/register-export.test.cjs)
- [tests/register-exports.browser.cjs](../tests/register-exports.browser.cjs)
- [tests/register-typescript.cjs](../tests/register-typescript.cjs)
- [tests/registers.browser.cjs](../tests/registers.browser.cjs)
