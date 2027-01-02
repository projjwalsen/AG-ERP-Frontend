# Dashboard period and branch filters

Implemented the supplied Dashboard control using the existing shared date input, authenticated API client, Redux flow and styling.

## Behavior

- Header controls include All, Last FYear, Last Quarter (3 months), Last Month, Today and Custom. Presets send only their period ID and optional real branch UUID; the backend resolves IST dates. Legacy service callers may still omit period and supply date bounds.
- Preset From/To fields display the server-resolved dates and stay disabled/read-only. All displays 1 April 2025 through the current IST date as an informational range; the All API request remains unrestricted and sends no date bounds. Custom alone enables editing.
- Compact Custom entry such as 01052025 formats as 01/05/2025, including typing and paste. Caret position, edits and deletion are preserved; impossible/incomplete/extra-digit dates stay invalid.
- Custom dates remain draft values until a valid range is applied. Impossible, incomplete and reversed ranges are blocked. The applied-range caption comes from the last successful server response and shows All history when both bounds are null.
- All Dashboard cards, both charts and recent transactions use the same response. New requests hide old metrics with loading skeletons; failures show error/retry UI while retaining branch options. AbortSignal and currentRequestId prevent older requests from winning. Reset and logout clear request ownership so late responses cannot restore old user data.
- Branch choices come exclusively from filterOptions.branches. ALL-access users retain the complete list after selecting a branch. Restricted users sync to their server-enforced assigned branch and have a disabled single-choice selector. Reset restores All with the permitted branch scope.
- Inventory Value, Outstanding, Active Users and Stock Distribution display Current using metricScopes. Recent transactions display transactionDate in IST and retain createdAt separately in the model.
- Purchase/Sale cards use registerFilters for APPROVED status, resolved dates and branch scope. The register page now initializes those filters from its URL, including individual branches, and clears their saved query parameters on reset.

## Verification

- TypeScript --noEmit: passed.
- Unit/regression tests: all 23 passed, including eight Dashboard tests for serialization, strict Custom validation, request cancellation, IST financial dates, monthly chart aggregation, drill-down URLs and Redux races/reset/logout.
- The full existing browser suite and new Dashboard browser suite passed with mocked authenticated APIs. Dashboard checks cover all presets, invalid/incomplete/reversed/leap Custom dates, draft-versus-applied ranges, All/individual/restricted branches, complete options, rapid changes, stale metric hiding, error/retry (including first-load failure), reset, Current badges, transactionDate, and actual Purchase/Sale register requests after card navigation.
- Header wrapping was checked at 1600, 1280, 768 and 390px. Desktop and mobile screenshots were visually reviewed; mobile was also reviewed with the existing sidebar collapsed. Revenue and stock chart SVGs were confirmed rendered.
- Existing backend period/date helpers were executed read-only with explicit test times: December examples, April financial-year rollover, January quarter/month rollover, leap February, IST midnight and inclusive day boundaries all passed. No backend files or database records were changed.
- Focused ESLint passed for the Dashboard page, component, types, service, slice, shared API change, helper and new tests. Full-repository ESLint still reports 284 errors and 132 warnings in existing code.
- git diff --check: passed.

## Checks to run

- npm run typecheck
- npm test
- npm run lint
- npm run test:browser (includes the Dashboard suite; requires the running frontend, Chrome and playwright-core, or PLAYWRIGHT_CORE_PATH pointing to an existing installation). CHROME_PATH and FRONTEND_TEST_URL override the defaults.

## Not verified against live data

The browser suite used mocked API responses. Live authenticated server/database totals, production permission enforcement and end-to-end matching of real Dashboard totals to real register totals were not checked. The existing backend contract and preset/date helpers were inspected and verified locally; financial amounts and preset boundaries remain server-owned.

## Files changed for this request

- [app/dashboard/page.tsx](../app/dashboard/page.tsx)
- [components/dashboard/DashboardFilters.tsx](../components/dashboard/DashboardFilters.tsx)
- [lib/dashboard-filters.ts](../lib/dashboard-filters.ts)
- [app/types/dashboard.ts](../app/types/dashboard.ts)
- [app/services/dashboard.service.ts](../app/services/dashboard.service.ts)
- [app/services/api.ts](../app/services/api.ts)
- [app/store/dashboardSlice.ts](../app/store/dashboardSlice.ts)
- [app/purchase-sales/page.tsx](../app/purchase-sales/page.tsx)
- [tests/dashboard.test.cjs](../tests/dashboard.test.cjs)
- [tests/dashboard.browser.cjs](../tests/dashboard.browser.cjs)
- [package.json](../package.json)
- [docs/dashboard-filters-verification.md](../docs/dashboard-filters-verification.md)

## Date-field follow-up

Verified all preset date displays, disabled/read-only state, All inception/today display, compact typing/paste, month edits, backspace, strict calendar rejection and unchanged preset query parameters in the Dashboard browser suite. Focused lint and typecheck passed.
