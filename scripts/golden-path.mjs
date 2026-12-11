#!/usr/bin/env node
/**
 * Golden-path smoke test against a running API (dev OTP must be enabled).
 *
 *   customer orders -> shopper claims -> at store -> picks (found / substituted /
 *   not found) -> customer approves substitution -> checkout with receipt ->
 *   on the way -> PIN delivery -> admin sees the order.
 *
 * Usage: API_URL=http://localhost:4000/api node scripts/golden-path.mjs
 * Exits non-zero on the first failed assertion.
 */

const API = process.env.API_URL ?? 'http://localhost:4000/api';

const PHONES = {
  admin: '+998901110001',
  shopper: '+998902220001',
  customer: '+998903330001',
};

let step = 0;
function log(msg) {
  step += 1;
  console.log(`${String(step).padStart(2, '0')}  ${msg}`);
}

function assert(cond, msg) {
  if (!cond) {
    console.error(`\nFAIL: ${msg}`);
    process.exit(1);
  }
}

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    console.error(`\n${method} ${path} -> ${res.status}\n${text}`);
    process.exit(1);
  }
  return json;
}

async function login(phone) {
  const otp = await call('POST', '/auth/request-otp', { body: { phone } });
  assert(otp.devOtp, `no devOtp for ${phone}; is NODE_ENV=development?`);
  const auth = await call('POST', '/auth/verify-otp', {
    body: { phone, code: otp.devOtp },
  });
  return auth.accessToken;
}

const [customer, shopper, admin] = await Promise.all([
  login(PHONES.customer),
  login(PHONES.shopper),
  login(PHONES.admin),
]);
log('logged in as customer, shopper, admin');

// Make sure the shopper can receive orders.
await call('PATCH', '/shopper/availability', {
  token: shopper,
  body: { isOnline: true },
});

const branches = await call('GET', '/stores/branches');
const branch = branches.find((b) => b.productCount > 0);
assert(branch, 'no branch with a catalog');
const catalog = await call('GET', `/stores/branches/${branch.id}/catalog`);
const inStock = catalog.filter((p) => p.inStock);
assert(inStock.length >= 2, 'need at least 2 in-stock products');
log(`branch: ${branch.chain.name} / ${branch.name} (${inStock.length} in stock)`);

const order = await call('POST', '/orders', {
  token: customer,
  body: {
    storeBranchId: branch.id,
    address: {
      label: 'Uy',
      addressText: 'Chilonzor tumani, 9-kvartal, 12',
      lat: 41.2756,
      lng: 69.2043,
      entrance: '2',
      floor: '4',
      apartment: '16',
    },
    substitutionPolicy: 'ASK_ME',
    paymentMethod: 'CASH_ON_DELIVERY',
    items: [
      { storeProductId: inStock[0].id, requestedQty: 2 },
      { storeProductId: inStock[1].id, requestedQty: 1 },
      { customName: 'Yaxshi pishgan avokado', unit: 'PIECE', requestedQty: 2, note: 'Qattiqroq bo‘lsin' },
    ],
  },
});
log(`order ${order.orderNumber} created, status ${order.status}`);
assert(
  ['CREATED', 'SEARCHING_SHOPPER'].includes(order.status),
  `unexpected initial status ${order.status}`,
);
assert(order.items.length === 3, 'expected 3 items (2 catalog + 1 custom)');
assert(order.deliveryPin && /^\d{4}$/.test(order.deliveryPin), 'customer must get a 4-digit PIN');

const feed = await call('GET', '/shopper/orders/available', { token: shopper });
assert(feed.some((o) => o.id === order.id), 'order missing from shopper feed');
log('order visible in shopper feed');

const claimed = await call('POST', `/shopper/orders/${order.id}/claim`, { token: shopper });
assert(claimed.status === 'ASSIGNED', `claim -> ${claimed.status}`);
log('shopper claimed (ASSIGNED)');

// Concurrency: a second claim must lose.
const second = await fetch(`${API}/shopper/orders/${order.id}/claim`, {
  method: 'POST',
  headers: { authorization: `Bearer ${shopper}` },
});
assert(second.status >= 400, 'second claim of the same order must be rejected');
log('second claim rejected');

for (const status of ['AT_STORE', 'PICKING']) {
  const o = await call('POST', `/shopper/orders/${order.id}/status`, {
    token: shopper,
    body: { status },
  });
  assert(o.status === status, `status -> ${o.status}, wanted ${status}`);
  log(`status ${status}`);
}

const [a, b, c] = claimed.items;
const pickedA = await call('POST', `/shopper/orders/${order.id}/items/${a.id}/pick`, {
  token: shopper,
  body: { status: 'FOUND', actualQty: a.requestedQty, actualUnitPrice: a.estimatedUnitPrice },
});
log('item 1 FOUND');

const proposed = await call('POST', `/shopper/orders/${order.id}/items/${b.id}/pick`, {
  token: shopper,
  body: { status: 'SUBSTITUTION_PROPOSED', replacementName: 'O‘xshash mahsulot', replacementPrice: b.estimatedUnitPrice + 500 },
});
assert(
  proposed.items.find((i) => i.id === b.id).status === 'SUBSTITUTION_PROPOSED',
  'substitution not proposed',
);
log('item 2 SUBSTITUTION_PROPOSED');

await call('POST', `/orders/${order.id}/items/${b.id}/substitution-decision`, {
  token: customer,
  body: { approve: true },
});
log('customer approved substitution');

await call('POST', `/shopper/orders/${order.id}/items/${c.id}/pick`, {
  token: shopper,
  body: { status: 'NOT_FOUND' },
});
log('item 3 NOT_FOUND');

const actualTotal = Math.round(
  a.requestedQty * a.estimatedUnitPrice + (b.estimatedUnitPrice + 500) * b.requestedQty,
);
const checkedOut = await call('POST', `/shopper/orders/${order.id}/checkout`, {
  token: shopper,
  body: { actualItemsTotal: actualTotal, receiptImageUrl: '/api/uploads/private/receipts/golden-path.png' },
});
assert(checkedOut.status === 'CHECKOUT_CONFIRMED', `checkout -> ${checkedOut.status}`);
assert(checkedOut.finalTotal > actualTotal, 'final total must include fees');
log(`checkout confirmed, final total ${checkedOut.finalTotal}`);

const onTheWay = await call('POST', `/shopper/orders/${order.id}/status`, {
  token: shopper,
  body: { status: 'ON_THE_WAY' },
});
assert(onTheWay.status === 'ON_THE_WAY', `-> ${onTheWay.status}`);
log('status ON_THE_WAY');

const wrong = await fetch(`${API}/shopper/orders/${order.id}/deliver`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${shopper}` },
  body: JSON.stringify({ deliveryPin: order.deliveryPin === '0000' ? '1111' : '0000' }),
});
assert(wrong.status >= 400, 'wrong PIN must be rejected');
log('wrong PIN rejected');

const delivered = await call('POST', `/shopper/orders/${order.id}/deliver`, {
  token: shopper,
  body: { deliveryPin: order.deliveryPin },
});
assert(delivered.status === 'DELIVERED', `deliver -> ${delivered.status}`);
log('DELIVERED with correct PIN');

const earnings = await call('GET', '/shopper/earnings', { token: shopper });
assert(earnings, 'earnings not returned');
log('shopper earnings readable');

const adminOrders = await call('GET', '/admin/orders', { token: admin });
const list = Array.isArray(adminOrders) ? adminOrders : adminOrders.items ?? [];
assert(list.some((o) => o.id === order.id), 'admin cannot see the order');
log('admin sees the order');

console.log(`\nOK  golden path passed (${order.orderNumber})`);
