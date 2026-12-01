// ==============================================================================
// KIỂM THỬ TÍCH HỢP API (INTEGRATION TEST) — các luật kiểm tra ở tầng API
// Server chạy trong cùng tiến trình test trên cổng ngẫu nhiên, dữ liệu là file tạm.
// ==============================================================================

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2b-sams-api-'));
process.env.B2B_SAMS_DB_FILE = path.join(tmpDir, 'store.json');

const app = require('../src/server');
const db = require('../src/database');

let server;
let base;
before(() => new Promise(resolve => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}/api`;
    resolve();
  });
}));
after(() => new Promise(resolve => server.close(resolve)));
beforeEach(() => db.reset());

async function call(method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
const actAs = userId => call('POST', `/auth/switch-role/${userId}`);
const today = () => new Date().toISOString().split('T')[0];

// ---------------------------------------------------------------------------
// BR-60, BR-61: tạo ủy quyền
// ---------------------------------------------------------------------------
test('TC-G05 BR-60: Sales không được tạo ủy quyền (403)', async () => {
  await actAs(1);
  const r = await call('POST', '/delegations', { delegateeId: 2, startDate: today(), endDate: today() });
  assert.equal(r.status, 403);
  assert.match(r.data.error, /BR-60/);
});

test('TC-G06 BR-60: không tự ủy quyền cho chính mình (400)', async () => {
  await actAs(3);
  const r = await call('POST', '/delegations', { delegateeId: 3, startDate: today(), endDate: today() });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /BR-60/);
});

test('TC-G07 BR-61: EndDate < StartDate bị từ chối (400)', async () => {
  await actAs(3);
  const r = await call('POST', '/delegations', { delegateeId: 2, startDate: '2026-12-10', endDate: '2026-12-01' });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /BR-61/);
});

test('TC-G08 Manager tạo ủy quyền hợp lệ (200)', async () => {
  await actAs(3);
  const r = await call('POST', '/delegations', { delegateeId: 2, startDate: today(), endDate: today(), reason: 'Đi công tác' });
  assert.equal(r.status, 200);
  assert.equal(r.data.delegation.delegateeId, 2);
});

// ---------------------------------------------------------------------------
// BR-70: quản trị ma trận luật & bảng giá
// ---------------------------------------------------------------------------
test('TC-R01 BR-70: Manager không được sửa luật (403)', async () => {
  await actAs(3);
  const r = await call('PUT', '/rules/2', { minAmount: 60000000 });
  assert.equal(r.status, 403);
});

test('TC-R02 BR-70: ngưỡng âm bị từ chối (400)', async () => {
  await actAs(5);
  const r = await call('PUT', '/rules/2', { minAmount: -5 });
  assert.equal(r.status, 400);
});

test('TC-R03 BR-70: Min ≥ Max bị từ chối (400)', async () => {
  await actAs(5);
  const r = await call('PUT', '/rules/2', { minAmount: 80000000, maxAmount: 70000000 });
  assert.equal(r.status, 400);
});

test('TC-R04 Admin đổi ngưỡng R2 lên 60tr → báo giá 55tr chỉ còn 1 cấp', async () => {
  await actAs(5);
  const r = await call('PUT', '/rules/2', { minAmount: 60000000, maxAmount: '' });
  assert.equal(r.status, 200);
  assert.equal(r.data.rule.maxAmount, null); // để trống = không giới hạn
  const ev = await call('POST', '/rules/evaluate-test', { amount: 55000000, discountRate: 0 });
  assert.equal(ev.data.totalSteps, 1);
});

test('TC-R05 Sales không được đổi giá niêm yết (403)', async () => {
  await actAs(1);
  const r = await call('PUT', '/products/1/price', { newPrice: 30000000 });
  assert.equal(r.status, 403);
});

test('TC-R06 Giá niêm yết phải là số dương (400)', async () => {
  await actAs(5);
  const r = await call('PUT', '/products/1/price', { newPrice: 0 });
  assert.equal(r.status, 400);
});

// ---------------------------------------------------------------------------
// Luồng đầy đủ qua API + phạm vi dữ liệu
// ---------------------------------------------------------------------------
test('TC-S10 Luồng API: Sales lập & nộp → Manager → Director → hợp đồng', async () => {
  await actAs(1);
  const created = await call('POST', '/quotes', {
    accountId: 2, opportunityId: 2, generalDiscountRate: 15,
    items: [{ productId: 2, quantity: 3, lineDiscountRate: 5 }, { productId: 3, quantity: 1 }]
  });
  assert.equal(created.status, 201);
  const id = created.data.quote.quoteId;
  assert.equal((await call('POST', `/quotes/${id}/submit`)).status, 200);

  await actAs(4);
  const early = await call('POST', `/quotes/${id}/action`, { action: 'APPROVE' });
  assert.equal(early.status, 400); // BR-21

  await actAs(3);
  const list = await call('GET', '/quotes');
  assert.equal(list.data.find(q => q.quoteId === id).canAct, true);
  assert.equal((await call('POST', `/quotes/${id}/action`, { action: 'APPROVE' })).data.quote.status, 'PENDING_L2');

  await actAs(4);
  assert.equal((await call('POST', `/quotes/${id}/action`, { action: 'APPROVE' })).data.quote.status, 'APPROVED');
  const contract = await call('POST', '/contracts/generate', { quoteId: id });
  assert.equal(contract.status, 200);
  assert.equal(contract.data.contract.signerId, 4);
});

test('TC-S11 Phạm vi dữ liệu Owner: Sales chỉ thấy báo giá của mình', async () => {
  await actAs(1);
  await call('POST', '/quotes', { accountId: 1, items: [{ productId: 1, quantity: 1 }] });
  await actAs(2);
  await call('POST', '/quotes', { accountId: 4, items: [{ productId: 1, quantity: 1 }] });
  const mine = await call('GET', '/quotes');
  assert.ok(mine.data.length > 0);
  assert.ok(mine.data.every(q => q.createdBy === 2));
});
