/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium, fixture, base, A, branches, eventually, assert } = require('./browser-fixtures.cjs');

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const f = await fixture(browser);
    const requests = [];
    const periods = [{ id: 'ALL', label: 'All' }, { id: 'LAST_FINANCIAL_YEAR', label: 'Last FYear' }, { id: 'LAST_3_MONTHS', label: 'Last 3 Months' }, { id: 'CUSTOM', label: 'Custom' }];
    const dashboard = { filters: { period: 'ALL', branchId: null, startDate: '2025-04-01', endDate: '2026-12-31', timeZone: 'Asia/Kolkata' }, filterOptions: { periods, branches, allowAllBranches: true } };
    await f.context.route('**/api/dashboard/kpi*', async route => {
      const q = new URL(route.request().url()).searchParams;
      const dates = q.get('period') === 'LAST_FINANCIAL_YEAR' ? ['2025-04-01', '2026-03-31'] : ['2025-04-01', '2026-12-31'];
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...dashboard, filters: { ...dashboard.filters, period: q.get('period') || 'ALL', startDate: dates[0], endDate: dates[1] } } }) });
    });
    await f.context.route('**/api/transactions/revenue*', async route => {
      const url = new URL(route.request().url()); requests.push(Object.fromEntries(url.searchParams));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {
        data: [{ id: 'r1', transactionNo: 'RCPT-001', transactionDate: '2025-04-30T00:00:00.000Z', direction: 'INWARD', status: 'APPROVED', amount: 120, paymentThrough: 'BANK', paymentMode: 'ONLINE', agency: { id: 'agency', name: 'Alpha Agency' }, branch: { id: A, name: 'Branch Alpha' }, allocations: [] }],
        summary: { totalTransactions: 1, totalAmount: 120, paymentBreakdown: [{ paymentThrough: 'BANK', transactionCount: 1, amount: 120 }] },
        meta: { page: 1, limit: 25, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
      } }) });
    });
    await f.page.goto(`${base}/dashboard/revenue?period=LAST_FINANCIAL_YEAR&branchId=${A}`);
    await f.page.getByText('RCPT-001', { exact: true }).waitFor();
    await eventually(() => requests.length > 0, 'revenue request was not made');
    assert.equal(requests[0].branchId, A); assert.equal(requests[0].fromDate, '2025-04-01'); assert.equal(requests[0].toDate, '2026-03-31');
    assert.equal(requests[0].page, '1'); assert.equal(requests[0].limit, '25');
    assert.equal(await f.page.getByText('Alpha Agency', { exact: true }).count(), 1);
    assert.equal(await f.page.getByRole('columnheader', { name: 'Payment mode', exact: true }).count(), 0);
    assert.equal(await f.page.getByText('₹120.00').count() + await f.page.getByText('₹120').count() > 0, true);
    console.log('PASS revenue drilldown resolves period dates, keeps branch scope, and renders filtered rows');
    await f.context.close();
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
