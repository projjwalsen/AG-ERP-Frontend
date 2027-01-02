/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium, fixture, base, A, B, eventually, assert } = require('./browser-fixtures.cjs');

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const f = await fixture(browser);
    const requests = [];
    let zeroRows = false;
    await f.context.route('**/api/inventory/summary*', async route => {
      const url = new URL(route.request().url());
      const query = Object.fromEntries(url.searchParams);
      requests.push(query);
      if (query.export === 'true') return route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers: { 'Access-Control-Expose-Headers': 'Content-Disposition', 'Content-Disposition': 'attachment; filename="inventory-summary.xlsx"' }, body: Buffer.from('xlsx') });
      const page = Number(query.page || 1);
      const total = zeroRows ? 0 : query.search ? 1 : 21;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {
        data: total ? [{ productId: 'product-1', name: query.search ? 'Filtered Product' : `Product page ${page}`, totalStockKG: 125, totalStockLTR: 148.81, minimumStockKG: '10', branchCount: query.branchId ? 1 : 2, status: 'IN_STOCK' }] : [],
        summary: { totalProducts: total, inventoryValue: zeroRows ? 0 : query.branchId === A ? 22500.5 : query.branchId === B ? 12000 : 34500.5, activeInStockProducts: zeroRows ? 0 : query.branchId ? 1 : 2 },
        filters: { branchId: query.branchId || null }, meta: { total, page, limit: 10, totalPages: Math.ceil(total / 10), hasNextPage: page < Math.ceil(total / 10), hasPreviousPage: page > 1 },
      } }) });
    });
    const batchRequests = [];
    await f.context.route('**/api/inventory/batches/all*', async route => {
      const url = new URL(route.request().url());
      const query = Object.fromEntries(url.searchParams);
      batchRequests.push(query);
      if (query.export === 'true') return route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers: { 'Access-Control-Expose-Headers': 'Content-Disposition', 'Content-Disposition': 'attachment; filename="inventory-batches.xlsx"' }, body: Buffer.from('xlsx') });
      const branchId = query.branchId || A;
      const branchName = branchId === B ? 'Branch Beta' : 'Branch Alpha';
      const batch = { id: `batch-${branchId}`, productId: 'product-1', batchNo: `B-${branchId}`, availableQtyKG: '125', availableQtyLTR: '148.81', purchasePrice: '180', isActive: true, createdAt: '2026-01-01T00:00:00.000Z', lastUpdated: '2026-01-02T00:00:00.000Z', branch: { id: branchId, name: branchName }, product: { id: 'product-1', name: 'Filtered Product', minimumStockKG: '10' } };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { data: [batch], meta: { page: Number(query.page || 1), limit: 10, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false } } }) });
    });
    await f.page.goto(`${base}/inventory-management`);
    await f.page.getByText('Inventory Value', { exact: true }).waitFor();
    const branch = f.page.getByLabel('Branch filter');
    assert.equal(await branch.locator('option').count(), 3, 'All-access users retain All Branches and each permitted branch');
    assert.equal(requests[0].branchId, undefined, 'All Branches omits branchId');
    await branch.selectOption(A);
    await eventually(() => requests.some(query => query.branchId === A && query.page === '1'), 'branch-scoped request missing');
    assert.equal(await f.page.getByText('Product page 1', { exact: true }).count(), 1);
    await branch.selectOption(B);
    await eventually(() => requests.some(query => query.branchId === B && query.page === '1'), 'second branch request missing');
    await f.page.getByText('Product page 1', { exact: true }).waitFor();
    await branch.selectOption(A);
    await eventually(() => requests.some(query => query.branchId === A && query.page === '1' && query.search === undefined), 'branch switch did not reset to page 1');
    await f.page.getByRole('button', { name: 'Next', exact: true }).click();
    await eventually(() => requests.some(query => query.branchId === A && query.page === '2'), 'branch-scoped page 2 request missing');
    await f.page.getByText('Product page 2', { exact: true }).waitFor();
    await f.page.getByPlaceholder('Search by product name...').fill('filtered');
    await f.page.getByPlaceholder('Search by product name...').press('Enter');
    await eventually(() => requests.some(query => query.branchId === A && query.search === 'filtered' && query.page === '1'), 'searched branch request missing');
    await f.page.getByText('Filtered Product', { exact: true }).waitFor();
    const [download] = await Promise.all([f.page.waitForEvent('download'), f.page.getByRole('button', { name: 'Export' }).click()]);
    assert.equal(download.suggestedFilename(), 'inventory-summary.xlsx');
    assert.ok(requests.some(query => query.export === 'true' && query.branchId === A && query.search === 'filtered'), 'export preserves branch and search filters');
    zeroRows = true;
    await branch.selectOption(B);
    await eventually(() => requests.some(query => query.branchId === B && query.search === 'filtered'), 'empty branch request missing');
    await f.page.getByText('No inventory summary found', { exact: true }).waitFor();
    assert.equal(await f.page.getByText('Total Products', { exact: true }).locator('..').innerText().then(text => text.includes('0')), true);
    await branch.selectOption(A);
    await f.page.getByRole('tab', { name: 'Batch-wise', exact: true }).click();
    await eventually(() => batchRequests.some(query => query.branchId === A && query.page === '1'), 'Batch-wise branch request missing');
    await f.page.getByText('Branch Alpha', { exact: true }).first().waitFor();
    await branch.selectOption(B);
    await eventually(() => batchRequests.some(query => query.branchId === B && query.page === '1'), 'Batch-wise branch switch request missing');
    await f.page.getByText('Branch Beta', { exact: true }).first().waitFor();
    const [batchDownload] = await Promise.all([f.page.waitForEvent('download'), f.page.getByRole('button', { name: 'Export' }).click()]);
    assert.equal(batchDownload.suggestedFilename(), 'inventory-batches.xlsx');
    assert.ok(batchRequests.some(query => query.export === 'true' && query.branchId === B), 'Batch-wise export preserves branch scope');
    await f.context.close();

    const restricted = await fixture(browser, 'SELECTED');
    const restrictedRequests = [];
    await restricted.context.route('**/api/inventory/summary*', async route => {
      const query = Object.fromEntries(new URL(route.request().url()).searchParams);
      restrictedRequests.push(query);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { data: [], summary: { totalProducts: 0, inventoryValue: 0, activeInStockProducts: 0 }, filters: { branchId: A }, meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false } } }) });
    });
    await restricted.page.goto(`${base}/inventory-management`);
    await restricted.page.getByText('Inventory Value', { exact: true }).waitFor();
    const assignedBranch = restricted.page.getByLabel('Branch filter');
    assert.equal(await assignedBranch.isDisabled(), true);
    assert.equal(await assignedBranch.locator('option').count(), 1);
    await eventually(() => restrictedRequests.some(query => query.branchId === A), 'restricted request did not retain assigned branch scope');
    console.log('PASS Product-wise KPIs plus Product-wise and Batch-wise branch scope, search, pagination, empty results, and filtered exports');
    await restricted.context.close();
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
