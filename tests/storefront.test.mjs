import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { changeFilter, matchesSearch, resolveCart, isSoldOut } from '../src/catalogHelpers.js';

const catalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url)));
test('all catalogue image references resolve', () => {
  for (const item of catalog) {
    for (const url of [item.image, ...(item.images || []).map(image => image.url)]) {
      assert.ok(existsSync(new URL('../public' + url, import.meta.url)), url);
    }
  }
});

test('search handles accents, mixed case, reordered terms and whitespace', () => {
  assert.ok(catalog.some(item => matchesSearch(item, '  tees  STUSSY ')));
  assert.ok(catalog.some(item => matchesSearch(item, 'white samba')));
  assert.ok(!catalog.some(item => matchesSearch(item, 'samba nonexistent')));
});

test('switching departments clears conflicting sizes and styles but keeps sort', () => {
  const params = new URLSearchParams('category=Sneakers&size=8&brand=Nike&silhouette=Dunk&page=2&sort=low');
  assert.equal(changeFilter(params, 'category', 'Clothing').toString(), 'category=Clothing&sort=low');
  assert.equal(changeFilter(params, 'subcategory', 'Tees').has('silhouette'), false);
  assert.equal(changeFilter(new URLSearchParams('subcategory=Tees'), 'silhouette', 'Samba').has('subcategory'), false);
});

const red = { id: 'sku:red', legacy_id: 'runner:8', size: '8', colour: 'red', available: 1 };
const blue = { ...red, id: 'sku:blue', colour: 'blue' };
const cart = ['sku:red', 'sku:blue', 'runner:8'].map(variantId => ({ variantId, quantity: 1 }));

test('same size in two colours stays separate, ambiguous old entries require review', () => {
  const { lines, missing } = resolveCart(cart, [{ variants: [red, blue] }]);
  assert.deepEqual(lines.map(l => l.variantId), ['sku:red', 'sku:blue']);
  assert.deepEqual(missing, [cart[2]]);
});

test('old size and SKU aliases combine only when unambiguous', () => {
  const { lines, missing } = resolveCart(cart, [{ variants: [red] }]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 2);
  assert.deepEqual(missing, [cart[1]]);
});

test('empty and exhausted size lists both indicate sold out', () => {
  assert.ok(isSoldOut({ variants: [] }));
  assert.ok(isSoldOut({ variants: [{ available: 0 }] }));
  assert.ok(!isSoldOut({ variants: [red] }));
});

import { consumePaidCheckout, orderHeading } from '../src/checkoutState.js';

test('only the matching paid checkout can clear a cart, once', () => {
  const session = new Map([['sd-last-order-reference', 'SD123']]);
  const storage = { getItem: key => session.get(key), removeItem: key => session.delete(key) };
  const paid = { reference: 'SD123', payment_status: 'paid' };
  assert.equal(consumePaidCheckout({ ...paid, payment_status: 'pending' }, storage), false);
  assert.equal(consumePaidCheckout({ ...paid, reference: 'OTHER' }, storage), false);
  assert.equal(consumePaidCheckout(paid, storage), true);
  assert.equal(consumePaidCheckout(paid, storage), false);
});

test('order headings reflect verified payment and fulfilment state', () => {
  assert.match(orderHeading({ status: 'shipped', payment_status: 'paid' }), /shipped/);
  assert.match(orderHeading({ status: 'cancelled' }), /cancelled/);
  assert.match(orderHeading({ status: 'refunded' }), /refunded/);
  assert.match(orderHeading({ status: 'paid', payment_status: 'pending' }), /Checking/);
});
