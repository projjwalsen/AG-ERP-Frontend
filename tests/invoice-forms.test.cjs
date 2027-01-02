/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { allocateBatches, allocatedQuantity, availableInUnit, formatQuantity } = require('../lib/sale-allocation.ts');
const { agencyAddressOptions, agencyAddressesError, defaultAddressId, MAIN_ADDRESS } = require('../lib/agency-address.ts');

const stock = [
  { id: 'new', batchNo: 'B2', availableQtyKG: '70', availableQtyLTR: '87.5', createdAt: '2026-02-01' },
  { id: 'old', batchNo: 'B1', availableQtyKG: '60', availableQtyLTR: '75', createdAt: '2026-01-01' },
  { id: 'empty', batchNo: 'B0', availableQtyKG: '0', availableQtyLTR: '0', createdAt: '2025-01-01' },
];
const quantities = (rows) => rows.map((row) => [row.batchId, row.quantity]);

test('The ordered quantity fills the oldest batch first and skips empty ones', () => {
  assert.deepEqual(quantities(allocateBatches(stock, 'KG', 100)), [['old', 60], ['new', 40]]);
  assert.deepEqual(quantities(allocateBatches(stock, 'KG', 25.125)), [['old', 25.125], ['new', 0]]);
  assert.deepEqual(quantities(allocateBatches(stock, 'KG')), [['old', 0], ['new', 0]]);
});

test('Batches are filled in the unit of the order', () => {
  assert.deepEqual(quantities(allocateBatches(stock, 'LTR', 100)), [['old', 75], ['new', 25]]);
  assert.deepEqual(quantities(allocateBatches(stock, 'MT', 0.1)), [['old', 0.06], ['new', 0.04]]);
  assert.deepEqual(quantities(allocateBatches(stock, 'NOS', 61)), [['old', 60], ['new', 1]]);
  assert.equal(availableInUnit({ availableQtyKG: 60.9, availableQtyLTR: 0 }, 'MT'), 0.06);
});

test('An order larger than the stock takes what there is', () => {
  const rows = allocateBatches(stock, 'KG', 500);
  assert.equal(allocatedQuantity(rows), 130);
  assert.equal(allocatedQuantity(allocateBatches([], 'KG', 10)), 0);
  assert.equal(formatQuantity(0.1 + 0.2), '0.3');
});

const agency = {
  id: 'a', name: 'A', type: 'CLIENT', isActive: true, addressLine1: 'Main Rd', city: 'Pune',
  addresses: [
    { id: 'b1', type: 'BILLING', label: 'HO', addressLine1: '1 Bill St' },
    { id: 's1', type: 'SHIPPING', addressLine1: '2 Depot Rd', city: 'Surat' },
    { id: 'x1', type: 'BOTH', label: 'Plant', addressLine1: '3 Plant Rd' },
  ],
};

test('A sale offers the main address and the ones saved for that use', () => {
  assert.deepEqual(agencyAddressOptions(agency, 'BILLING').map((o) => o.value), [MAIN_ADDRESS, 'b1', 'x1']);
  const shipping = agencyAddressOptions(agency, 'SHIPPING');
  assert.deepEqual(shipping.map((o) => [o.value, o.label]), [[MAIN_ADDRESS, 'Main address'], ['s1', 'Shipping address 1'], ['x1', 'Plant']]);
  assert.equal(shipping[1].description, '2 Depot Rd, Surat');
  assert.deepEqual(agencyAddressOptions({ ...agency, addresses: undefined, addressLine1: '', city: '' }, 'BILLING'), []);
  assert.deepEqual(agencyAddressOptions(undefined, 'BILLING'), []);
});

test('Shipping is only preselected when there is one saved address', () => {
  assert.equal(defaultAddressId(agencyAddressOptions(agency, 'BILLING'), 'BILLING'), MAIN_ADDRESS);
  assert.equal(defaultAddressId(agencyAddressOptions(agency, 'SHIPPING'), 'SHIPPING'), '');
  const one = { ...agency, addresses: [agency.addresses[1]] };
  assert.equal(defaultAddressId(agencyAddressOptions(one, 'SHIPPING'), 'SHIPPING'), 's1');
});

test('Agency addresses need a first line and a valid PIN code', () => {
  assert.equal(agencyAddressesError(agency.addresses), '');
  assert.match(agencyAddressesError([{ type: 'BOTH', addressLine1: ' ' }]), /line 1 is required for address 1/);
  assert.match(agencyAddressesError([agency.addresses[0], { type: 'BOTH', addressLine1: 'x', pinCode: '12' }]), /PIN code for address 2/);
});
