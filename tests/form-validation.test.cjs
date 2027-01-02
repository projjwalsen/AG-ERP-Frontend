/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { densityError, isCalendarDate, parseDateText, calendarTimestamp, dateRangeError, validateRequestBody, validateRequestQuery } = require('../lib/form-validation.ts');
const { mobileNumberError } = require('../lib/validation.ts');

test('agency mobile accepts any leading digit after spacing/hyphen cleanup and rejects invalid lengths or characters', () => {
  for (const value of ['', '   ', '1234567895', '9876543210', '12 34-567895']) assert.equal(mobileNumberError(value), '', value);
  for (const value of ['123456789', '12345678950', '+91 9876543210', '12345abc90']) assert.match(mobileNumberError(value), /valid 10-digit/);
});

test('density rejects non-positive/nonfinite values and retains optional blanks and four decimal precision', () => {
  for (const value of [-1, '-0.8', 0, '0', NaN, Infinity, -Infinity, 'NaN', 'Infinity', ' ']) {
    assert.equal(densityError(value), 'Density must be greater than 0.');
    assert.throws(() => validateRequestBody({ items: [{ density: value }] }));
  }
  for (const value of ['', null, undefined, 0.0001, '.85', 0.8765, '0.8765', '1.']) assert.equal(densityError(value), '');
  assert.match(densityError('0.12345'), /four decimal/);
});

test('calendar validation rejects rollovers, incomplete dates, invalid months and Gregorian century leap days', () => {
  for (const text of ['31/04/2025', '31/02/2025', '29/02/2025', '29/02/1900', '31/13/2025', '01/00/2025', '00/01/2025', '01/01/0000', '29/02/20', '1/2/2025', '2025-02-29']) assert.equal(parseDateText(text), null, text);
  for (const [text, iso] of [['30/04/2025','2025-04-30'], ['29/02/2024','2024-02-29'], ['29/02/2000','2000-02-29'], ['01/01/0099','0099-01-01']]) {
    assert.equal(parseDateText(text), iso);
    assert.equal(calendarTimestamp(iso), `${iso}T00:00:00.000Z`);
  }
  assert.equal(isCalendarDate('2025-04-31'), false);
  assert.throws(() => calendarTimestamp('2025-04-31'));
});

test('nested transport dates and reversed ranges cannot reach the API or export transport', () => {
  for (const value of ['2025-02-29', '2025-04-31T00:00:00.000Z', '31/04/2025', '31/04/20']) {
    assert.throws(() => validateRequestBody({ transport: { lrDate: value } }), /Enter a valid date/);
    assert.throws(() => validateRequestQuery(`api/purchases/get-all?fromDate=${value}`));
  }
  validateRequestBody({ transport: { lrDate: '2024-02-29T00:00:00.000Z', receiptNoteDate: '' } });
  assert.ok(dateRangeError('2025-05-01','2025-04-30'));
  assert.throws(() => validateRequestQuery('api/journal/all?fromDate=2025-05-01&toDate=2025-04-30'));
  for (const id of ['all', 'ALL', 'All Branches', 'undefined', 'Main Branch']) assert.throws(() => validateRequestQuery(`api/sales/get-all?branchId=${id}`));
});

test('request validation happens before JSON serialization can turn NaN/Infinity into null', async () => {
  const { apiFetch } = require('../app/services/api.ts');
  let calls = 0;
  const original = global.fetch;
  global.fetch = async () => { calls++; return { ok: true, json: async () => ({ success: true }) }; };
  try {
    for (const density of [0, -0.1, NaN, Infinity]) await assert.rejects(apiFetch('/api/products/create', { method: 'POST', body: { density } }));
    await assert.rejects(apiFetch('/api/sales/create', { method: 'POST', body: { transport: { shippingDate: '2025-02-29' } } }));
    assert.equal(calls, 0);
    await apiFetch('/api/products/create', { method: 'POST', body: { density: 0.8765 } });
    assert.equal(calls, 1);
  } finally { global.fetch = original; }
});

test('all register API clients forward real branch UUIDs and omit branchId for All Branches', async () => {
  const clients = [
    require('../app/services/purchase.service.ts').purchaseApi,
    require('../app/services/sales.service.ts').salesApi,
    require('../app/services/purchase-order.service.ts').purchaseOrderApi,
    require('../app/services/sales-order.service.ts').salesOrderApi,
    require('../app/services/debitCreditNote.service.ts').debitCreditNoteApi,
    require('../app/services/journal.service.ts').journalApi,
    require('../app/services/transaction.service.ts').transactionApi,
  ];
  const branchId = '11111111-1111-4111-8111-111111111111';
  const original = global.fetch; const urls = [];
  global.fetch = async (url) => { urls.push(new URL(url)); return { ok: true, json: async () => ({ success: true, data: { data: [], meta: { total: 0 } } }) }; };
  try {
    for (const client of clients) {
      await client.getAll({ branchId, page: 2, type: 'CREDIT_NOTE', fromDate: '2024-02-29' });
      assert.equal(urls.at(-1).searchParams.get('branchId'), branchId);
      await client.getAll({ page: 1 });
      assert.equal(urls.at(-1).searchParams.has('branchId'), false);
    }
  } finally { global.fetch = original; }
});

for (const [name, thunkName] of [['purchases','fetchAllPurchases'], ['sales','fetchAllSales'], ['purchaseOrders','fetchAllPurchaseOrders'], ['salesOrders','fetchAllSalesOrders'], ['debitCreditNotes','fetchAllDebitCreditNotes'], ['transactions','fetchAllTransactions']]) {
  test(`${name} ignores fulfilled/rejected responses from the previous branch`, () => {
    const mod = require(`../app/store/${name}Slice.ts`);
    const thunk = mod[thunkName]; const reducer = mod.default;
    let state = reducer(undefined, { type: '@@init' });
    state = reducer(state, thunk.pending('old', { branchId: 'old' }));
    state = reducer(state, thunk.pending('new', { branchId: 'new' }));
    const fresh = state;
    state = reducer(state, thunk.fulfilled({ data: [{ id: 'old' }], meta: { total: 99 } }, 'old', { branchId: 'old' }));
    assert.strictEqual(state, fresh);
    state = reducer(state, thunk.rejected(new Error('old error'), 'old', { branchId: 'old' }, 'old error'));
    assert.strictEqual(state, fresh);
    const payload = { data: [], purchases: [], sales: [], notes: [], meta: { total: 7 }, pagination: { total: 7 } };
    state = reducer(state, thunk.fulfilled(payload, 'new', { branchId: 'new' }));
    assert.equal(state.isLoading, false);
    assert.equal(state.pagination.total, 7);
  });
}
