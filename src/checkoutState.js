const DRAFT_KEY = 'sd-checkout-draft';
const ATTEMPT_KEY = 'sd-checkout-attempt';
const EMPTY_ADDRESS = { recipient: '', phone: '', line1: '', line2: '', postal_code: '', building: '', property_type: 'highrise' };
let memoryAttempt;

export function readCheckoutDraft() {
  try {
    const value = JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {};
    return {
      deliveryAddress: { ...EMPTY_ADDRESS, ...value.deliveryAddress },
      appliedPromo: ['DISTRICT10', 'SOLE20'].includes(value.appliedPromo) ? value.appliedPromo : '',
      promoInput: typeof value.promoInput === 'string' ? value.promoInput : '',
      useNewAddress: value.useNewAddress === true,
      selectedAddressId: value.selectedAddressId || null,
    };
  } catch {
    return { deliveryAddress: { ...EMPTY_ADDRESS }, appliedPromo: '', promoInput: '', useNewAddress: false, selectedAddressId: null };
  }
}

export function saveCheckoutDraft(value) {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(value)); } catch { /* Storage can be disabled. */ }
}

export function checkoutFingerprint(lines, promo, address, total) {
  return JSON.stringify({
    items: lines.map(line => [line.variantId, line.quantity, line.variant.price ?? line.product.price]).sort((a, b) => a[0].localeCompare(b[0])),
    promo: promo.trim().toUpperCase(),
    address: Object.keys(EMPTY_ADDRESS).map(key => String(address?.[key] || '').trim()),
    total,
  });
}

export function getCheckoutKey(fingerprint) {
  let stored = memoryAttempt;
  try { stored = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY)) || stored; } catch { /* Fall back to memory. */ }
  if (stored?.fingerprint === fingerprint && typeof stored.key === 'string') return stored.key;
  const attempt = { fingerprint, key: crypto.randomUUID() };
  memoryAttempt = attempt;
  try { sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempt)); } catch { /* Fall back to memory. */ }
  return attempt.key;
}

export function clearCheckoutDraft() {
  clearCheckoutAttempt();
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* Storage can be disabled. */ }
}

export function clearCheckoutAttempt() {
  memoryAttempt = undefined;
  try {
    sessionStorage.removeItem(ATTEMPT_KEY);
  } catch { /* Storage can be disabled. */ }
}

// Only a verified order from this tab's current checkout may clear the bag.
// Reopening an old receipt must leave subsequent shopping intact.
export function consumePaidCheckout(order, storage) {
  if (!order?.reference || order.payment_status !== 'paid') return false;
  try {
    const session = storage ?? sessionStorage;
    if (session.getItem('sd-last-order-reference') !== order.reference) return false;
    session.removeItem('sd-last-order-reference');
    return true;
  } catch {
    return false;
  }
}

export function orderHeading(order) {
  if (!order) return 'Checking your payment.';
  if (order.payment_status === 'refunded' || order.status === 'refunded') return 'Your order was refunded.';
  if (order.status === 'cancelled') return 'Your order was cancelled.';
  if (['expired', 'payment_failed'].includes(order.status)) return 'Payment was not completed.';
  if (order.payment_status !== 'paid') return 'Checking your payment.';
  return ({
    fulfilling: 'Your order is being prepared.',
    shipped: 'Your order has shipped.',
    completed: 'Your order is complete.',
  })[order.status] || 'Your order is confirmed.';
}
