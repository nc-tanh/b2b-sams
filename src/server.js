// ==============================================================================
// B2B-SAMS EXPRESS BACKEND SERVER
// Cung cấp RESTful API đầy đủ cho toàn bộ nghiệp vụ Quản lý bán hàng & Phê duyệt B2B
// ==============================================================================

const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
const engine = require('./services/approvalEngine');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Trạng thái phiên người dùng hiện tại (Mặc định: Sales Executive - Ngô Công Tuấn Anh)
let currentSessionUser = db.data.users.find(u => u.userId === 1) || db.data.users[0];

// ==========================================
// 1. AUTH & ROLE SWITCHING (GIẢ LẬP PHÂN QUYỀN RBAC)
// ==========================================

// Lấy thông tin user đang đăng nhập
app.get('/api/auth/current', (req, res) => {
  res.json({
    user: currentSessionUser,
    allUsers: db.data.users
  });
});

// Chuyển đổi vai trò người dùng (Instant Role Switcher)
app.post('/api/auth/switch-role/:userId', (req, res) => {
  const targetId = parseInt(req.params.userId);
  const found = db.data.users.find(u => u.userId === targetId);
  if (!found) return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
  currentSessionUser = found;
  res.json({ success: true, user: currentSessionUser });
});

// ==========================================
// 2. DASHBOARD & STATS API
// ==========================================
app.get('/api/dashboard/stats', (req, res) => {
  engine.expireOverdueQuotes(); // BR-32
  const allQuotes = db.data.quotes;
  const pendingL1 = allQuotes.filter(q => q.status === 'PENDING_L1');
  const pendingL2 = allQuotes.filter(q => q.status === 'PENDING_L2');
  const approved = allQuotes.filter(q => q.status === 'APPROVED' || q.status === 'CONTRACT_GENERATED');
  const contracts = db.data.contracts;

  const totalPipelineValue = allQuotes
    .filter(q => ['PENDING_L1', 'PENDING_L2', 'APPROVED', 'CONTRACT_GENERATED'].includes(q.status))
    .reduce((sum, q) => sum + (q.finalAmount || 0), 0);

  const totalContractValue = contracts
    .reduce((sum, c) => sum + (c.totalContractValue || 0), 0);

  // Số báo giá người dùng hiện tại thực sự có thẩm quyền xử lý (gồm cả ủy quyền)
  const myPendingCount = allQuotes
    .filter(q => engine.checkApprovalPermission(q, currentSessionUser).allowed).length;

  res.json({
    totalQuotes: allQuotes.length,
    pendingL1Count: pendingL1.length,
    pendingL2Count: pendingL2.length,
    myPendingCount,
    approvedCount: approved.length,
    contractsCount: contracts.length,
    totalPipelineValue,
    totalContractValue,
    currentUser: currentSessionUser
  });
});

// ==========================================
// 3. MASTER DATA APIS (ACCOUNTS, PRODUCTS, OPPS)
// ==========================================
app.get('/api/accounts', (req, res) => {
  res.json(db.data.accounts);
});

app.get('/api/products', (req, res) => {
  res.json(db.data.products);
});

// API hỗ trợ kiểm chứng cơ chế Đóng băng giá (Thay đổi giá niêm yết trong danh mục)
app.put('/api/products/:id/price', (req, res) => {
  if (currentSessionUser.roleCode !== 'ADMIN') {
    return res.status(403).json({ error: 'Chỉ Quản trị viên (Admin) mới được thay đổi bảng giá niêm yết.' });
  }
  const prodId = parseInt(req.params.id);
  const { newPrice } = req.body;
  if (isNaN(parseFloat(newPrice)) || parseFloat(newPrice) <= 0) {
    return res.status(400).json({ error: 'Giá niêm yết mới phải là số dương.' });
  }
  const prod = db.data.products.find(p => p.productId === prodId);
  if (!prod) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });

  const oldPrice = prod.unitPrice;
  prod.unitPrice = parseFloat(newPrice);
  db.save();

  res.json({
    success: true,
    message: `Đã thay đổi giá niêm yết của [${prod.productName}] từ ${oldPrice.toLocaleString('vi-VN')} đ sang ${prod.unitPrice.toLocaleString('vi-VN')} đ.`,
    product: prod
  });
});

app.get('/api/opportunities', (req, res) => {
  res.json(db.data.opportunities);
});

// ==========================================
// 4. QUOTE MANAGEMENT APIS
// ==========================================

// Danh sách Báo giá (Áp dụng phân quyền RBAC: Owner vs Team vs Company)
app.get('/api/quotes', (req, res) => {
  engine.expireOverdueQuotes(); // BR-32
  let quotes = db.data.quotes;

  // Lọc theo RBAC
  if (currentSessionUser.roleCode === 'SALES') {
    // Sales chỉ thấy báo giá của chính mình
    quotes = quotes.filter(q => q.createdBy === currentSessionUser.userId);
  }
  // Manager và Director thấy toàn bộ theo phạm vi

  // Sắp xếp báo giá mới nhất lên trước
  quotes = [...quotes]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(q => ({ ...q, canAct: engine.checkApprovalPermission(q, currentSessionUser).allowed }));
  res.json(quotes);
});

// Chi tiết 1 Báo giá (kèm chi tiết sản phẩm đóng băng giá + nhật ký kiểm toán)
app.get('/api/quotes/:id', (req, res) => {
  const quoteId = parseInt(req.params.id);
  const quote = db.data.quotes.find(q => q.quoteId === quoteId);
  if (!quote) return res.status(404).json({ error: 'Không tìm thấy báo giá' });
  if (engine.expireIfOverdue(quote)) db.save(); // BR-32

  const details = db.data.quoteDetails.filter(d => d.quoteId === quoteId);
  const logs = db.data.approvalLogs.filter(l => l.quoteId === quoteId).sort((a, b) => new Date(a.actionDate) - new Date(b.actionDate));
  const evaluation = engine.getRoute(quote); // lộ trình đã đóng băng lúc Submit (BR-16), hoặc dự kiến nếu còn DRAFT
  const contract = db.data.contracts.find(c => c.quoteId === quoteId);
  const permission = engine.checkApprovalPermission(quote, currentSessionUser);

  res.json({
    quote,
    details,
    logs,
    evaluation,
    contract,
    canAct: permission.allowed,
    canActReason: permission.allowed ? null : permission.reason
  });
});

// Tạo Báo giá mới
app.post('/api/quotes', (req, res) => {
  try {
    const { opportunityId, accountId, items, generalDiscountRate, validDays } = req.body;
    const result = engine.createQuote({
      opportunityId,
      accountId,
      createdById: currentSessionUser.userId,
      items,
      generalDiscountRate,
      validDays
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Sửa báo giá bản nháp (BR-05 → BR-07)
app.put('/api/quotes/:id', (req, res) => {
  try {
    const { items, generalDiscountRate, validDays } = req.body;
    const result = engine.updateQuote(parseInt(req.params.id), currentSessionUser, { items, generalDiscountRate, validDays });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Nộp trình duyệt báo giá
app.post('/api/quotes/:id/submit', (req, res) => {
  try {
    const quoteId = parseInt(req.params.id);
    const result = engine.submitQuote(quoteId, currentSessionUser);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Xử lý Phê duyệt / Từ chối / Yêu cầu sửa
app.post('/api/quotes/:id/action', (req, res) => {
  try {
    const quoteId = parseInt(req.params.id);
    const { action, comments } = req.body; // action: 'APPROVE' | 'REJECT' | 'REQUEST_REVISION'
    const result = engine.processApproval(quoteId, currentSessionUser, action, comments);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Tạo phiên bản điều chỉnh mới (Revision V+1)
app.post('/api/quotes/:id/revision', (req, res) => {
  try {
    const quoteId = parseInt(req.params.id);
    const result = engine.createRevision(quoteId, currentSessionUser);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 5. APPROVAL RULES APIS (QUẢN TRỊ MA TRẬN LUẬT)
// ==========================================
app.get('/api/rules', (req, res) => {
  res.json(db.data.approvalRules);
});

app.put('/api/rules/:id', (req, res) => {
  if (currentSessionUser.roleCode !== 'ADMIN') {
    return res.status(403).json({ error: 'Chỉ Quản trị viên (Admin) mới có quyền chỉnh sửa ma trận luật duyệt.' });
  }
  const ruleId = parseInt(req.params.id);
  const rule = db.data.approvalRules.find(r => r.ruleId === ruleId);
  if (!rule) return res.status(404).json({ error: 'Không tìm thấy luật duyệt.' });

  // BR-70: chuẩn hóa & kiểm tra ngưỡng. Chuỗi rỗng / null ở Max = không giới hạn.
  const parseMin = (v, cur) => (v === undefined ? cur : (v === '' || v === null ? 0 : parseFloat(v)));
  const parseMax = (v, cur) => (v === undefined ? cur : (v === '' || v === null ? null : parseFloat(v)));
  const next = {
    minAmount: parseMin(req.body.minAmount, rule.minAmount),
    maxAmount: parseMax(req.body.maxAmount, rule.maxAmount),
    minDiscountRate: parseMin(req.body.minDiscountRate, rule.minDiscountRate),
    maxDiscountRate: parseMax(req.body.maxDiscountRate, rule.maxDiscountRate)
  };
  const bad = Object.values(next).some(v => v !== null && (isNaN(v) || v < 0));
  if (bad) return res.status(400).json({ error: 'Ngưỡng phải là số không âm (BR-70).' });
  if (next.maxAmount !== null && next.minAmount >= next.maxAmount) {
    return res.status(400).json({ error: 'Ngưỡng tiền: Min phải nhỏ hơn Max (BR-70).' });
  }
  if (next.maxDiscountRate !== null && next.minDiscountRate >= next.maxDiscountRate) {
    return res.status(400).json({ error: 'Ngưỡng chiết khấu: Min phải nhỏ hơn Max (BR-70).' });
  }

  Object.assign(rule, next);
  if (req.body.isActive !== undefined) rule.isActive = Boolean(req.body.isActive);

  db.save();
  res.json({ success: true, rule, notice: 'Luật mới chỉ áp dụng cho báo giá nộp duyệt sau thời điểm này (BR-16).' });
});

// Thử nghiệm đánh giá luật: amount = giá trị sau chiết khấu chưa VAT (BR-10), discountRate = chiết khấu hiệu dụng (BR-11)
app.post('/api/rules/evaluate-test', (req, res) => {
  const { amount, discountRate } = req.body;
  const evaluation = engine.evaluateRules(parseFloat(amount || 0), parseFloat(discountRate || 0));
  res.json(evaluation);
});

// ==========================================
// 6. CONTRACTS APIS
// ==========================================
app.get('/api/contracts', (req, res) => {
  res.json(db.data.contracts);
});

app.post('/api/contracts/generate', (req, res) => {
  try {
    const { quoteId, paymentTerms } = req.body;
    const contract = engine.generateContract(quoteId, currentSessionUser, paymentTerms);
    res.json({ success: true, contract });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 7. APPROVAL DELEGATIONS APIS
// ==========================================
app.get('/api/delegations', (req, res) => {
  res.json(db.data.approvalDelegations);
});

app.post('/api/delegations', (req, res) => {
  const { delegateeId, startDate, endDate, reason } = req.body;

  // BR-60, BR-61
  if (!['MANAGER', 'DIRECTOR'].includes(currentSessionUser.roleCode)) {
    return res.status(403).json({ error: 'Chỉ Trưởng phòng hoặc Giám đốc mới được tạo ủy quyền phê duyệt (BR-60).' });
  }
  const delegatee = db.data.users.find(u => u.userId === parseInt(delegateeId));
  if (!delegatee || delegatee.isActive === false) {
    return res.status(400).json({ error: 'Người nhận ủy quyền không tồn tại hoặc đã ngừng hoạt động (BR-60).' });
  }
  if (delegatee.userId === currentSessionUser.userId) {
    return res.status(400).json({ error: 'Không thể tự ủy quyền cho chính mình (BR-60).' });
  }
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRe.test(startDate || '') || !dateRe.test(endDate || '') || endDate < startDate) {
    return res.status(400).json({ error: 'Ngày bắt đầu/kết thúc không hợp lệ: cần định dạng YYYY-MM-DD và EndDate ≥ StartDate (BR-61).' });
  }

  const id = db.data.approvalDelegations.length > 0 ? Math.max(...db.data.approvalDelegations.map(d => d.delegationId)) + 1 : 1;
  const newDelegation = {
    delegationId: id,
    delegatorId: currentSessionUser.userId,
    delegatorName: currentSessionUser.fullName,
    delegateeId: delegatee.userId,
    delegateeName: delegatee.fullName,
    startDate,
    endDate,
    reason,
    isActive: true
  };
  db.data.approvalDelegations.push(newDelegation);
  db.save();
  res.json({ success: true, delegation: newDelegation });
});

// ==========================================
// 8. RESET DEMO DATA
// ==========================================
app.post('/api/reset', (req, res) => {
  db.reset();
  res.json({ success: true, message: 'Đã hoàn nguyên dữ liệu demo ban đầu thành công.' });
});

// Chỉ mở cổng khi chạy trực tiếp (npm start); khi được require trong kiểm thử thì chỉ xuất app
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 B2B-SAMS Backend Server running on http://localhost:${PORT}`);
    console.log(`👨‍💼 Current Active Session: ${currentSessionUser.fullName} (${currentSessionUser.roleCode})`);
    console.log(`====================================================`);
  });
}

module.exports = app;
