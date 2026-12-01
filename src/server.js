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

  // Lọc số lượng chờ duyệt theo vai trò hiện tại
  let myPendingCount = 0;
  if (currentSessionUser.roleCode === 'MANAGER') {
    myPendingCount = pendingL1.length;
  } else if (currentSessionUser.roleCode === 'DIRECTOR') {
    myPendingCount = pendingL2.length;
  }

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
  const prodId = parseInt(req.params.id);
  const { newPrice } = req.body;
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
  let quotes = db.data.quotes;

  // Lọc theo RBAC
  if (currentSessionUser.roleCode === 'SALES') {
    // Sales chỉ thấy báo giá của chính mình
    quotes = quotes.filter(q => q.createdBy === currentSessionUser.userId);
  }
  // Manager và Director thấy toàn bộ theo phạm vi

  // Sắp xếp báo giá mới nhất lên trước
  quotes = [...quotes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(quotes);
});

// Chi tiết 1 Báo giá (kèm chi tiết sản phẩm đóng băng giá + nhật ký kiểm toán)
app.get('/api/quotes/:id', (req, res) => {
  const quoteId = parseInt(req.params.id);
  const quote = db.data.quotes.find(q => q.quoteId === quoteId);
  if (!quote) return res.status(404).json({ error: 'Không tìm thấy báo giá' });

  const details = db.data.quoteDetails.filter(d => d.quoteId === quoteId);
  const logs = db.data.approvalLogs.filter(l => l.quoteId === quoteId).sort((a, b) => new Date(a.actionDate) - new Date(b.actionDate));
  const evaluation = engine.evaluateRules(quote.finalAmount, quote.discountRate);
  const contract = db.data.contracts.find(c => c.quoteId === quoteId);

  res.json({
    quote,
    details,
    logs,
    evaluation,
    contract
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

  const { minAmount, maxAmount, minDiscountRate, maxDiscountRate, isActive } = req.body;
  if (minAmount !== undefined) rule.minAmount = parseFloat(minAmount);
  if (maxAmount !== undefined) rule.maxAmount = parseFloat(maxAmount);
  if (minDiscountRate !== undefined) rule.minDiscountRate = parseFloat(minDiscountRate);
  if (maxDiscountRate !== undefined) rule.maxDiscountRate = parseFloat(maxDiscountRate);
  if (isActive !== undefined) rule.isActive = Boolean(isActive);

  db.save();
  res.json({ success: true, rule });
});

// Thử nghiệm đánh giá luật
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
  const id = db.data.approvalDelegations.length > 0 ? Math.max(...db.data.approvalDelegations.map(d => d.delegationId)) + 1 : 1;
  const newDelegation = {
    delegationId: id,
    delegatorId: currentSessionUser.userId,
    delegatorName: currentSessionUser.fullName,
    delegateeId: parseInt(delegateeId),
    delegateeName: (db.data.users.find(u => u.userId === parseInt(delegateeId)) || {}).fullName,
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

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 B2B-SAMS Backend Server running on http://localhost:${PORT}`);
  console.log(`👨‍💼 Current Active Session: ${currentSessionUser.fullName} (${currentSessionUser.roleCode})`);
  console.log(`====================================================`);
});
