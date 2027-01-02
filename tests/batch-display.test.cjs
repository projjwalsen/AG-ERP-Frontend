/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { saleBatchDisplay } = require('../lib/batch-display.ts');

test('Sale shortens synthetic negative-stock batch IDs without changing normal batch numbers', () => {
  assert.equal(saleBatchDisplay('NEGATIVE-STOCK-ec5458c4-00b5-46fb-b9ee-be2c4fc4ccbf-1788248739806'), 'NEGATIVE-STOCK-ec..');
  assert.equal(saleBatchDisplay('BATCH-2026-0081'), 'BATCH-2026-0081');
  assert.equal(saleBatchDisplay(null), '-');
});
