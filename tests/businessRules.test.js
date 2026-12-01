// ==============================================================================
// KIỂM THỬ LUẬT NGHIỆP VỤ B2B-SAMS — đối chiếu docs/01_LUAT_NGHIEP_VU.md
// Chạy: npm test   (dùng file dữ liệu tạm, không ảnh hưởng database/store.json)
// ==============================================================================

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2b-sams-test-'));
process.env.B2B_SAMS_DB_FILE = path.join(tmpDir, 'store.json');

const db = require('../src/database');
const engine = require('../src/services/approvalEngine');

const U = id => db.data.users.find(u => u.userId === id);
const SALES = () => U(1);
const SALES2 = () => U(2);
const MGR = () => U(3);
const DIR = () => U(4);
const today = () => new Date().toISOString().split('T')[0];

const mk = (items, disc = 0, by = SALES()) =>
  engine.createQuote({ accountId: 1, createdById: by.userId, items, generalDiscountRate: disc }).quote;
const steps = (amount, disc) => engine.evaluateRules(amount, disc).totalSteps;

beforeEach(() => db.reset());

// ---------------------------------------------------------------------------
// Mục 3: Bảng quyết định & giá trị biên
// ---------------------------------------------------------------------------
test('TC-B01..B06: giá trị biên của ngưỡng tiền và chiết khấu (BR-12, BR-13)', () => {
  assert.equal(steps(49999999, 0), 1, 'TC-B01');
  assert.equal(steps(50000000, 0), 2, 'TC-B02');
  assert.equal(steps(10000000, 9.99), 1, 'TC-B03');
  assert.equal(steps(10000000, 10), 2, 'TC-B04');
  assert.equal(steps(49999999, 9.99), 1, 'TC-B05');
  assert.equal(steps(0, 0), 1, 'TC-B06');
});

test('Bảng quyết định D1–D4: lộ trình Manager → Director', () => {
  const route = (a, d) => engine.evaluateRules(a, d).applicableSteps.map(s => s.requiredRoleId);
  assert.deepEqual(route(30e6, 5), [2], 'D1');
  assert.deepEqual(route(80e6, 5), [2, 3], 'D2');
  assert.deepEqual(route(30e6, 15), [2, 3], 'D3');
  assert.deepEqual(route(270e6, 15), [2, 3], 'D4');
});

test('D5 / BR-15: không có luật nào bật → mặc định an toàn 2 cấp', () => {
  db.data.approvalRules.forEach(r => { r.isActive = false; });
  const ev = engine.evaluateRules(1000, 0);
  assert.equal(ev.isFallback, true);
  assert.equal(ev.totalSteps, 2);
});

test('TC-B07 / BR-10: ngưỡng so với giá trị chưa VAT', () => {
  const q = mk([{ productId: 2, quantity: 1 }]); // 45tr chưa VAT, 49,5tr gồm VAT
  assert.equal(q.netAmount, 45000000);
  assert.equal(q.finalAmount, 49500000);
  assert.equal(engine.getRoute(q).totalSteps, 1);
});

test('TC-B08 / BR-11: chiết khấu hiệu dụng gộp CK dòng + CK chung', () => {
  const q = mk([{ productId: 1, quantity: 1, lineDiscountRate: 6 }], 5);
  assert.equal(q.effectiveDiscountRate, 10.7);
  assert.equal(engine.getRoute(q).totalSteps, 2);
});

test('Ví dụ tính tay trong tài liệu (Mục 1)', () => {
  const q = mk([{ productId: 2, quantity: 3, lineDiscountRate: 5 }, { productId: 3, quantity: 1 }], 15);
  assert.equal(q.listTotal, 255000000);
  assert.equal(q.subTotal, 248250000);
  assert.equal(q.netAmount, 211012500);
  assert.equal(q.effectiveDiscountRate, 17.25);
});

// ---------------------------------------------------------------------------
// Nhóm tính giá & đóng băng giá
// ---------------------------------------------------------------------------
test('BR-02: kiểm tra đầu vào', () => {
  assert.throws(() => mk([]), /BR-02/);
  assert.throws(() => mk([{ productId: 1, quantity: 0 }]), /BR-02/);
  assert.throws(() => mk([{ productId: 1, quantity: 1.5 }]), /BR-02/);
  assert.throws(() => mk([{ productId: 1, quantity: 1, lineDiscountRate: -1 }]), /BR-02/);
  assert.throws(() => mk([{ productId: 1, quantity: 1 }], 120), /BR-02/);
});

test('BR-08: Director và Admin không được lập báo giá', () => {
  assert.throws(() => mk([{ productId: 1, quantity: 1 }], 0, DIR()), /BR-08/);
  assert.throws(() => mk([{ productId: 1, quantity: 1 }], 0, U(5)), /BR-08/);
  assert.ok(mk([{ productId: 1, quantity: 1 }], 0, MGR()));
});

test('BR-09: cơ hội phải thuộc đúng khách hàng của báo giá', () => {
  const create = (accountId, opportunityId) =>
    engine.createQuote({ accountId, opportunityId, createdById: 1, items: [{ productId: 1, quantity: 1 }] });
  assert.throws(() => create(4, 1), /BR-09/);          // cơ hội 1 thuộc khách hàng 1
  assert.equal(create(1, 1).quote.opportunityId, 1);
  assert.equal(create(4, undefined).quote.opportunityId, null); // báo giá trực tiếp
});

test('BR-01: đổi giá niêm yết không làm thay đổi báo giá đã lập', () => {
  const q = mk([{ productId: 1, quantity: 1 }]);
  db.data.products.find(p => p.productId === 1).unitPrice = 30000000;
  const detail = db.data.quoteDetails.find(d => d.quoteId === q.quoteId);
  assert.equal(detail.snapshotUnitPrice, 18500000);
});

// ---------------------------------------------------------------------------
// Sửa bản nháp (BR-05 → BR-07)
// ---------------------------------------------------------------------------
test('BR-05: chỉ người lập được sửa, chỉ khi DRAFT', () => {
  const q = mk([{ productId: 1, quantity: 1 }]);
  assert.throws(() => engine.updateQuote(q.quoteId, MGR(), { items: [{ productId: 1, quantity: 2 }] }), /BR-05/);
  engine.submitQuote(q.quoteId, SALES());
  assert.throws(() => engine.updateQuote(q.quoteId, SALES(), { items: [{ productId: 1, quantity: 2 }] }), /BR-05/);
});

test('BR-06: sản phẩm đã có giữ giá đóng băng, sản phẩm mới lấy giá hiện hành', () => {
  const q = mk([{ productId: 1, quantity: 1 }]);
  db.data.products.find(p => p.productId === 1).unitPrice = 30000000;
  db.data.products.find(p => p.productId === 5).unitPrice = 36000000;
  engine.updateQuote(q.quoteId, SALES(), {
    items: [{ productId: 1, quantity: 2 }, { productId: 5, quantity: 1 }]
  });
  const lines = db.data.quoteDetails.filter(d => d.quoteId === q.quoteId);
  assert.equal(lines.length, 2);
  assert.equal(lines.find(d => d.productId === 1).snapshotUnitPrice, 18500000);
  assert.equal(lines.find(d => d.productId === 5).snapshotUnitPrice, 36000000);
});

test('BR-07: sửa tính lại toàn bộ tiền và ghi nhật ký EDIT', () => {
  const q = mk([{ productId: 1, quantity: 3 }], 12);
  assert.equal(engine.getRoute(q).totalSteps, 2);
  engine.updateQuote(q.quoteId, SALES(), { items: [{ productId: 1, quantity: 2 }], generalDiscountRate: 5 });
  assert.equal(q.netAmount, 35150000);
  assert.equal(q.effectiveDiscountRate, 5);
  assert.equal(q.finalAmount, 38665000);
  assert.equal(engine.getRoute(q).totalSteps, 1);
  assert.ok(db.data.approvalLogs.some(l => l.quoteId === q.quoteId && l.action === 'EDIT'));
});

// ---------------------------------------------------------------------------
// Luồng duyệt & thẩm quyền
// ---------------------------------------------------------------------------
test('Luồng 2 cấp đầy đủ và các luật thẩm quyền (BR-20 → BR-23, BR-30, BR-50, BR-51)', () => {
  const q = mk([{ productId: 2, quantity: 3, lineDiscountRate: 5 }, { productId: 3, quantity: 1 }], 15);
  assert.throws(() => engine.submitQuote(q.quoteId, MGR()), /BR-30/);
  engine.submitQuote(q.quoteId, SALES());
  assert.equal(q.status, 'PENDING_L1');
  assert.equal(q.approvalSteps.length, 2);

  assert.throws(() => engine.processApproval(q.quoteId, DIR(), 'APPROVE'), /BR-21/);
  assert.throws(() => engine.processApproval(q.quoteId, SALES(), 'APPROVE'), /BR-22/);
  engine.processApproval(q.quoteId, MGR(), 'APPROVE');
  assert.equal(q.status, 'PENDING_L2');
  assert.throws(() => engine.processApproval(q.quoteId, MGR(), 'APPROVE'), /BR-23|BR-20/);
  engine.processApproval(q.quoteId, DIR(), 'APPROVE');
  assert.equal(q.status, 'APPROVED');

  assert.throws(() => engine.generateContract(q.quoteId, SALES()), /BR-51/);
  const c = engine.generateContract(q.quoteId, DIR());
  assert.equal(q.status, 'CONTRACT_GENERATED');
  assert.equal(c.totalContractValue, q.finalAmount);
});

test('BR-16: sửa luật sau khi nộp không đổi lộ trình báo giá đang chờ', () => {
  const q = mk([{ productId: 1, quantity: 2 }]); // 37tr → 1 cấp
  engine.submitQuote(q.quoteId, SALES());
  db.data.approvalRules.find(r => r.ruleId === 2).minAmount = 30000000;
  engine.processApproval(q.quoteId, MGR(), 'APPROVE');
  assert.equal(q.status, 'APPROVED');
  assert.equal(engine.getRoute(mk([{ productId: 1, quantity: 2 }])).totalSteps, 2);
});

test('BR-24, BR-31: từ chối bắt buộc lý do và là trạng thái kết thúc', () => {
  const q = mk([{ productId: 5, quantity: 2 }], 35);
  engine.submitQuote(q.quoteId, SALES());
  assert.throws(() => engine.processApproval(q.quoteId, MGR(), 'REJECT', 'abc'), /BR-24/);
  engine.processApproval(q.quoteId, MGR(), 'REJECT', 'Chiết khấu vượt trần cho phép');
  assert.equal(q.status, 'REJECTED');
  assert.ok(q.rejectReason);
  assert.throws(() => engine.processApproval(q.quoteId, MGR(), 'APPROVE'), /trạng thái chờ duyệt/);
});

test('BR-40 → BR-42: yêu cầu sửa → V2 → sửa V2 → nộp lại chỉ còn 1 cấp', () => {
  const v1 = mk([{ productId: 1, quantity: 3 }], 12);
  engine.submitQuote(v1.quoteId, SALES());
  assert.throws(() => engine.processApproval(v1.quoteId, MGR(), 'REQUEST_REVISION', ''), /BR-24/);
  engine.processApproval(v1.quoteId, MGR(), 'REQUEST_REVISION', 'Giảm chiết khấu xuống dưới 8%');
  assert.throws(() => engine.createRevision(v1.quoteId, MGR()), /BR-40/);

  const { newQuote: v2 } = engine.createRevision(v1.quoteId, SALES());
  assert.equal(v1.status, 'REVISED');
  assert.equal(v2.status, 'DRAFT');
  assert.equal(v2.versionNumber, 2);
  assert.equal(v2.parentQuoteId, v1.quoteId);
  assert.equal(v2.quoteCode, v1.quoteCode);
  assert.throws(() => engine.createRevision(v1.quoteId, SALES()), /BR-40/);

  engine.updateQuote(v2.quoteId, SALES(), { items: [{ productId: 1, quantity: 2 }], generalDiscountRate: 5 });
  const { evaluation } = engine.submitQuote(v2.quoteId, SALES());
  assert.equal(evaluation.totalSteps, 1);
  assert.equal(v2.status, 'PENDING_L1');
});

test('BR-32: báo giá quá hạn tự chuyển EXPIRED, có log của Hệ thống', () => {
  const q = mk([{ productId: 1, quantity: 1 }]);
  q.validUntil = '2020-01-01';
  assert.throws(() => engine.submitQuote(q.quoteId, SALES()), /BR-32/);
  assert.equal(q.status, 'EXPIRED');
  assert.ok(db.data.approvalLogs.some(l => l.quoteId === q.quoteId && l.action === 'EXPIRE' && l.approverId === null));
  assert.throws(() => engine.updateQuote(q.quoteId, SALES(), { items: [{ productId: 1, quantity: 1 }] }), /BR-05|BR-32/);
});

test('BR-60 → BR-62 và BR-23: ủy quyền phê duyệt', () => {
  const q = mk([{ productId: 2, quantity: 2 }]); // 90tr → 2 cấp
  engine.submitQuote(q.quoteId, SALES());
  db.data.approvalDelegations.push({ delegationId: 1, delegatorId: MGR().userId, delegateeId: SALES2().userId, startDate: today(), endDate: today(), isActive: true });
  assert.equal(engine.checkApprovalPermission(q, SALES2()).allowed, true);

  engine.processApproval(q.quoteId, SALES2(), 'APPROVE');
  const last = db.data.approvalLogs[db.data.approvalLogs.length - 1];
  assert.match(last.approverName, /ủy quyền của/);

  db.data.approvalDelegations.push({ delegationId: 2, delegatorId: DIR().userId, delegateeId: SALES2().userId, startDate: today(), endDate: today(), isActive: true });
  assert.throws(() => engine.processApproval(q.quoteId, SALES2(), 'APPROVE'), /BR-23/);

  db.data.approvalDelegations.find(d => d.delegationId === 1).endDate = '2020-01-01';
  const later = mk([{ productId: 1, quantity: 1 }]);
  engine.submitQuote(later.quoteId, SALES());
  assert.equal(engine.checkApprovalPermission(later, SALES2()).allowed, false);
});
