/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderUnitOptions, toStockQuantity } = require('../lib/order-units.ts');

const unit = (symbol, baseUnit, conversionFactor, extra = {}) => ({
  id: symbol, name: symbol, symbol, baseUnit, conversionFactor, isSystem: false, isActive: true, ...extra,
});
const options = orderUnitOptions([
  unit('KG', 'KG', '1', { isSystem: true }),
  unit('MT', 'KG', '1000', { isSystem: true }),
  unit('DRUM', 'KG', '200.000000'),
  unit('TRUCK', 'MT', '12.5'),
  unit('BOX', 'NOS', '12'),
  unit('OLD', 'KG', '5', { isActive: false }),
]);

test('Orders offer the built-in units once, then the active added units', () => {
  assert.deepEqual(options.map((option) => option.value), ['KG', 'LTR', 'NOS', 'DRUM', 'TRUCK', 'BOX']);
  assert.deepEqual(orderUnitOptions([]).map((option) => option.value), ['KG', 'LTR', 'NOS']);
});

test('Added units are stored in the stock unit', () => {
  assert.deepEqual(toStockQuantity(5, 'DRUM', options), { quantity: 1000, unit: 'KG', converted: true });
  assert.deepEqual(toStockQuantity(2, 'TRUCK', options), { quantity: 25000, unit: 'KG', converted: true });
  assert.deepEqual(toStockQuantity(3, 'BOX', options), { quantity: 36, unit: 'NOS', converted: true });
  assert.deepEqual(toStockQuantity(1.125, 'LTR', options), { quantity: 1.125, unit: 'LTR', converted: false });
  assert.equal(toStockQuantity(1, 'OLD', options).quantity, 0);
});
