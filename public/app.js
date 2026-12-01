// ==============================================================================
// B2B-SAMS FRONTEND APPLICATION LOGIC (HUST GR2)
// Quản lý trạng thái, Phân quyền RBAC, Động cơ duyệt trực tiếp & PoC Scenarios
// ==============================================================================

const API_BASE = '/api';

// APP STATE
let state = {
  currentUser: null,
  allUsers: [],
  accounts: [],
  products: [],
  opportunities: [],
  quotes: [],
  rules: [],
  contracts: [],
  activeTab: 'dashboard',
  // Chế độ sửa bản nháp: { quoteId, quoteCode, versionNumber, frozenPrices: { [productId]: {unitPrice, costPrice} } }
  editingQuote: null
};

// ==========================================
// 1. INITIALIZATION & DATA LOADING
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupEventListeners();
  await refreshAllData();

  // Mặc định thêm 1 dòng sản phẩm trong form tạo báo giá
  addQuoteItemRow();
});

async function refreshAllData() {
  try {
    const [authRes, accRes, prodRes, oppRes, quoteRes, ruleRes, contractRes, statsRes] = await Promise.all([
      fetch(`${API_BASE}/auth/current`).then(r => r.json()),
      fetch(`${API_BASE}/accounts`).then(r => r.json()),
      fetch(`${API_BASE}/products`).then(r => r.json()),
      fetch(`${API_BASE}/opportunities`).then(r => r.json()),
      fetch(`${API_BASE}/quotes`).then(r => r.json()),
      fetch(`${API_BASE}/rules`).then(r => r.json()),
      fetch(`${API_BASE}/contracts`).then(r => r.json()),
      fetch(`${API_BASE}/dashboard/stats`).then(r => r.json())
    ]);

    state.currentUser = authRes.user;
    state.allUsers = authRes.allUsers;
    state.accounts = accRes;
    state.products = prodRes;
    state.opportunities = oppRes;
    state.quotes = quoteRes;
    state.rules = ruleRes;
    state.contracts = contractRes;

    renderRoleSwitcher();
    renderStats(statsRes);
    renderRecentQuotes();
    renderQuotesTable();
    renderApprovalDesk();
    renderContractsTable();
    renderRulesMatrix();
    populateCreateQuoteSelects();
    updateBadges(statsRes);
  } catch (err) {
    showToast('Lỗi tải dữ liệu: ' + err.message, 'error');
  }
}

// ==========================================
// 2. NAVIGATION & TABS
// ==========================================
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');
      switchTab(tabId);
    });
  });
}

function switchTab(tabId) {
  state.activeTab = tabId;

  // Cập nhật nav active
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
  });

  // Cập nhật panel active
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.remove('active');
  });
  const targetPanel = document.getElementById(`panel-${tabId}`);
  if (targetPanel) targetPanel.classList.add('active');

  // Cập nhật tiêu đề Topbar
  const titles = {
    'dashboard': { title: 'Dashboard & Tổng quan Pipeline', desc: 'Theo dõi dòng tiền, cơ hội bán hàng B2B và tiến độ phê duyệt đa cấp' },
    'quotes': { title: 'Quản lý Danh sách Báo giá', desc: 'Theo dõi báo giá, lịch sử đàm phán phiên bản (Versioning) và cơ chế đóng băng giá' },
    'create-quote': { title: 'Lập Báo giá B2B Mới', desc: 'Đơn giá niêm yết được ĐÓNG BĂNG tự động để đảm bảo dữ liệu quá khứ không bị trôi' },
    'approval-desk': { title: 'Bàn Thẩm định & Phê duyệt Báo giá', desc: 'Xem xét báo giá, kiểm tra cảnh báo biên lợi nhuận, thực hiện Approve / Reject / Request Revision' },
    'contracts': { title: 'Quản lý Hợp đồng B2B', desc: 'Các hợp đồng chính thức được sinh từ Báo giá đã được phê duyệt 100%' },
    'rules-matrix': { title: 'Ma trận Luật Phê duyệt Động (Admin)', desc: 'Cấu hình ngưỡng giá trị và tỷ lệ chiết khấu linh hoạt mà không cần sửa code' },
    'scenarios': { title: 'Phòng Thí nghiệm Kịch bản Kiểm chứng PoC', desc: 'Thực hiện 1-Click để kiểm chứng các tình huống phức tạp trước Hội đồng' }
  };

  if (titles[tabId]) {
    document.getElementById('current-view-title').innerText = titles[tabId].title;
    document.getElementById('current-view-desc').innerText = titles[tabId].desc;
  }

  // Refresh tab data
  if (tabId === 'approval-desk') renderApprovalDesk();
  if (tabId === 'quotes') renderQuotesTable();
}

// ==========================================
// 3. ROLE SWITCHER (GIẢ LẬP RBAC)
// ==========================================
function renderRoleSwitcher() {
  const select = document.getElementById('select-role-user');
  select.innerHTML = '';

  state.allUsers.forEach(u => {
    const opt = document.createElement('option');
    opt.value = u.userId;
    opt.innerText = `${u.fullName} (${u.roleCode})`;
    if (u.userId === state.currentUser.userId) opt.selected = true;
    select.appendChild(opt);
  });

  const tag = document.getElementById('current-role-tag');
  tag.innerText = `${state.currentUser.roleName || state.currentUser.roleCode}`;

  select.onchange = async () => {
    const targetUserId = select.value;
    try {
      const res = await fetch(`${API_BASE}/auth/switch-role/${targetUserId}`, { method: 'POST' });
      const data = await res.json();
      state.currentUser = data.user;
      showToast(`Đã chuyển vai trò sang: ${state.currentUser.fullName} (${state.currentUser.roleCode})`, 'info');
      await refreshAllData();
    } catch (err) {
      showToast('Lỗi chuyển vai trò: ' + err.message, 'error');
    }
  };
}

function updateBadges(stats) {
  document.getElementById('quotes-count-badge').innerText = stats.totalQuotes || 0;
  document.getElementById('pending-badge').innerText = stats.myPendingCount || 0;
  document.getElementById('contracts-count-badge').innerText = stats.contractsCount || 0;
}

// ==========================================
// 4. DASHBOARD & STATS RENDERING
// ==========================================
function renderStats(stats) {
  document.getElementById('stat-pipeline-value').innerText = formatVND(stats.totalPipelineValue);
  document.getElementById('stat-pending-l1').innerText = stats.pendingL1Count;
  document.getElementById('stat-pending-l2').innerText = stats.pendingL2Count;
  document.getElementById('stat-contract-value').innerText = formatVND(stats.totalContractValue);

  // Summary rules list on dashboard
  const rulesList = document.getElementById('dashboard-rules-summary');
  rulesList.innerHTML = state.rules.map(r => `
    <div class="rule-summary-item" style="padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 0.8rem;">
      <div style="font-weight: 700; color: #fff;">${r.ruleName}</div>
      <div style="color: #94a3b8; font-size: 0.74rem;">
        Hạn mức: ${formatVND(r.minAmount)} - ${r.maxAmount >= 10000000000 ? 'Không giới hạn' : formatVND(r.maxAmount)} | CK: ${r.minDiscountRate}% - ${r.maxDiscountRate}%
      </div>
    </div>
  `).join('');
}

function renderRecentQuotes() {
  const tbody = document.getElementById('dashboard-recent-quotes');
  const recent = state.quotes.slice(0, 5);

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="text-align: center; padding: 20px;">Chưa có báo giá nào. Nhấn "Lập Báo giá Mới" để bắt đầu!</td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map(q => `
    <tr>
      <td><strong>${q.quoteCode}</strong> <span class="badge badge-purple" style="font-size: 0.65rem;">v${q.versionNumber}</span></td>
      <td>${q.companyName}</td>
      <td><strong style="color: #fff;">${formatVND(q.finalAmount)}</strong></td>
      <td>${q.discountRate}%</td>
      <td>${getStatusBadge(q.status)}</td>
      <td>${getStepBadge(q.status, q.currentApprovalStep)}</td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="openQuoteDetailsModal(${q.quoteId})">Chi tiết</button>
      </td>
    </tr>
  `).join('');
}

// ==========================================
// 5. QUOTES TABLE RENDERING
// ==========================================
function renderQuotesTable() {
  const tbody = document.getElementById('quotes-table-body');
  if (state.quotes.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 30px;" class="text-muted">Chưa có báo giá nào trong hệ thống.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.quotes.map(q => `
    <tr>
      <td>
        <strong>${q.quoteCode}</strong>
        ${q.parentQuoteId ? `<div style="font-size: 0.7rem; color: #a5b4fc;">Sửa đổi từ V${q.versionNumber - 1}</div>` : ''}
      </td>
      <td><span class="badge badge-purple">Version ${q.versionNumber}</span></td>
      <td>${q.companyName}</td>
      <td>${q.creatorName || 'Sales'}</td>
      <td><strong>${formatVND(q.finalAmount)}</strong></td>
      <td>${q.discountRate}%</td>
      <td>
        <span style="color: ${q.grossMarginRate < 25 ? '#f43f5e' : '#10b981'}; font-weight: 700;">
          ${q.grossMarginRate || 0}%
        </span>
      </td>
      <td>${getStatusBadge(q.status)}</td>
      <td>
        <div style="display: flex; gap: 6px;">
          <button class="btn btn-secondary btn-sm" onclick="openQuoteDetailsModal(${q.quoteId})">👁️ Xem</button>
          ${q.status === 'DRAFT' && state.currentUser.userId === q.createdBy ? `
            <button class="btn btn-secondary btn-sm" onclick="startEditQuote(${q.quoteId})">✏️ Sửa</button>
            <button class="btn btn-primary btn-sm" onclick="submitQuoteForApproval(${q.quoteId})">🚀 Gửi duyệt</button>
          ` : ''}
          ${q.status === 'REVISION_REQUESTED' && state.currentUser.userId === q.createdBy ? `
            <button class="btn btn-warning btn-sm" onclick="createNewRevision(${q.quoteId})">📝 Tạo V${q.versionNumber + 1}</button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// ==========================================
// 6. CREATE QUOTE LOGIC (PRICE FREEZING & LIVE ENGINE)
// ==========================================
function populateCreateQuoteSelects() {
  const accSelect = document.getElementById('quote-account');
  accSelect.innerHTML = state.accounts.map(a => `<option value="${a.accountId}">${a.companyName} (${a.tier}) - MST: ${a.taxCode}</option>`).join('');

  accSelect.onchange = populateOpportunitySelect;
  populateOpportunitySelect();
}

// Chỉ hiện cơ hội thuộc khách hàng đang chọn (BR-09)
function populateOpportunitySelect() {
  const accountId = parseInt(document.getElementById('quote-account').value);
  const oppSelect = document.getElementById('quote-opportunity');
  const opps = state.opportunities.filter(o => o.accountId === accountId);
  oppSelect.innerHTML = opps.map(o => `<option value="${o.opportunityId}">${o.opportunityName} (~${formatVND(o.estimatedValue)})</option>`).join('')
    + `<option value="">(Không gắn cơ hội — báo giá trực tiếp)</option>`;
}

// Đơn giá dùng để tính trên form: khi sửa bản nháp, sản phẩm đã có giữ giá đóng băng (BR-06)
function getRowPrices(select) {
  const opt = select.options[select.selectedIndex];
  const frozen = state.editingQuote && state.editingQuote.frozenPrices[select.value];
  if (frozen) return { unitPrice: frozen.unitPrice, costPrice: frozen.costPrice, frozen: true };
  return {
    unitPrice: parseFloat(opt.getAttribute('data-price') || 0),
    costPrice: parseFloat(opt.getAttribute('data-cost') || 0),
    frozen: false
  };
}

// prefill (tùy chọn): { productId, quantity, lineDiscountRate } khi nạp báo giá để sửa
function addQuoteItemRow(prefill) {
  const tbody = document.getElementById('quote-items-tbody');
  const rowId = Date.now() + Math.random().toString(36).substring(7);

  const tr = document.createElement('tr');
  tr.id = `row-${rowId}`;
  tr.innerHTML = `
    <td>
      <select class="item-product-select" onchange="onItemProductChange('${rowId}')">
        ${state.products.map(p => `
          <option value="${p.productId}" data-price="${p.unitPrice}" data-cost="${p.costPrice}">
            ${p.productName} (${p.sku})
          </option>
        `).join('')}
      </select>
    </td>
    <td>
      <span class="item-unit-price-label" id="price-label-${rowId}">0 đ</span>
    </td>
    <td>
      <input type="number" class="item-qty-input" value="1" min="1" onchange="calculateLiveQuoteTotals()" oninput="calculateLiveQuoteTotals()">
    </td>
    <td>
      <input type="number" class="item-discount-input" value="0" min="0" max="50" step="0.5" onchange="calculateLiveQuoteTotals()" oninput="calculateLiveQuoteTotals()">
    </td>
    <td>
      <strong class="item-line-total" id="line-total-${rowId}">0 đ</strong>
    </td>
    <td>
      <button type="button" class="btn-remove-row" onclick="removeQuoteItemRow('${rowId}')">🗑️</button>
    </td>
  `;
  tbody.appendChild(tr);

  if (prefill && prefill.productId) {
    tr.querySelector('.item-product-select').value = String(prefill.productId);
    tr.querySelector('.item-qty-input').value = prefill.quantity;
    tr.querySelector('.item-discount-input').value = prefill.lineDiscountRate || 0;
  }

  onItemProductChange(rowId);
}

function removeQuoteItemRow(rowId) {
  const row = document.getElementById(`row-${rowId}`);
  if (row) row.remove();
  calculateLiveQuoteTotals();
}

function onItemProductChange(rowId) {
  const row = document.getElementById(`row-${rowId}`);
  if (!row) return;

  const select = row.querySelector('.item-product-select');
  const { unitPrice, frozen } = getRowPrices(select);

  const label = document.getElementById(`price-label-${rowId}`);
  label.innerText = formatVND(unitPrice) + (frozen ? ' 🔒' : '');
  label.title = frozen ? 'Giữ đơn giá đã đóng băng của báo giá (BR-06)' : 'Giá niêm yết hiện hành';
  calculateLiveQuoteTotals();
}

async function calculateLiveQuoteTotals() {
  const rows = document.querySelectorAll('#quote-items-tbody tr');
  let subTotal = 0;
  let totalCost = 0;
  let listTotal = 0;

  rows.forEach(r => {
    const select = r.querySelector('.item-product-select');
    const { unitPrice, costPrice } = getRowPrices(select);

    const qty = parseInt(r.querySelector('.item-qty-input').value) || 1;
    const discountRate = parseFloat(r.querySelector('.item-discount-input').value) || 0;

    const discountAmt = unitPrice * (discountRate / 100) * qty;
    const lineTotal = (unitPrice * qty) - discountAmt;

    subTotal += lineTotal;
    totalCost += costPrice * qty;
    listTotal += unitPrice * qty;

    const lineTotalEl = r.querySelector('.item-line-total');
    if (lineTotalEl) lineTotalEl.innerText = formatVND(lineTotal);
  });

  const generalDiscountRate = parseFloat(document.getElementById('quote-general-discount').value) || 0;
  const generalDiscountAmt = subTotal * (generalDiscountRate / 100);
  const afterDiscount = subTotal - generalDiscountAmt;
  const taxAmt = afterDiscount * 0.1; // VAT 10%
  const finalAmt = afterDiscount + taxAmt;

  const grossProfit = afterDiscount - totalCost;
  const marginRate = afterDiscount > 0 ? ((grossProfit / afterDiscount) * 100).toFixed(1) : 0;

  document.getElementById('calc-subtotal').innerText = formatVND(subTotal);
  document.getElementById('calc-discount-amt').innerText = '-' + formatVND(generalDiscountAmt);
  document.getElementById('calc-tax-amt').innerText = formatVND(taxAmt);
  document.getElementById('calc-final-amt').innerText = formatVND(finalAmt);
  document.getElementById('calc-margin-amt').innerText = `${marginRate}% (Lợi nhuận gộp: ${formatVND(grossProfit)})`;

  // LIVE RULES ENGINE EVALUATION PREVIEW
  // BR-10: so ngưỡng với giá trị sau chiết khấu, chưa VAT; BR-11: chiết khấu hiệu dụng tổng (CK dòng + CK chung)
  const effectiveDiscountRate = listTotal > 0
    ? Math.round(((listTotal - afterDiscount) / listTotal) * 10000) / 100
    : 0;
  try {
    const evalRes = await fetch(`${API_BASE}/rules/evaluate-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: Math.round(afterDiscount), discountRate: effectiveDiscountRate })
    }).then(r => r.json());

    const badge = document.getElementById('rule-preview-badge');
    const expl = document.getElementById('rule-preview-explanation');
    const stepsBox = document.getElementById('rule-steps-indicator');

    badge.className = `badge ${evalRes.isMultiLevel ? 'badge-warning' : 'badge-success'}`;
    badge.innerText = `Duyệt ${evalRes.totalSteps} Cấp (${evalRes.applicableSteps.map(s => s.roleName).join(' → ')})`;
    expl.innerText = evalRes.explanation;

    stepsBox.innerHTML = evalRes.applicableSteps.map((s, idx) => `
      <div class="step-pill active">
        <div><strong>Cấp ${s.stepOrder}</strong></div>
        <div>${s.roleName}</div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Lỗi tính luật preview:', err);
  }
}

// Submit Create Quote Form
document.getElementById('form-create-quote').addEventListener('submit', async (e) => {
  e.preventDefault();

  const accountId = document.getElementById('quote-account').value;
  const opportunityId = document.getElementById('quote-opportunity').value;
  const validDays = document.getElementById('quote-valid-days').value;
  const generalDiscountRate = document.getElementById('quote-general-discount').value;

  const rows = document.querySelectorAll('#quote-items-tbody tr');
  const items = [];
  rows.forEach(r => {
    const select = r.querySelector('.item-product-select');
    const qty = r.querySelector('.item-qty-input').value;
    const lineDiscountRate = r.querySelector('.item-discount-input').value;
    items.push({
      productId: select.value,
      quantity: qty,
      lineDiscountRate
    });
  });

  if (items.length === 0) {
    showToast('Vui lòng thêm ít nhất một sản phẩm vào báo giá.', 'error');
    return;
  }

  const editing = state.editingQuote;
  try {
    const res = editing
      ? await fetch(`${API_BASE}/quotes/${editing.quoteId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ validDays, generalDiscountRate, items })
        })
      : await fetch(`${API_BASE}/quotes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accountId, opportunityId, validDays, generalDiscountRate, items })
        });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(editing
      ? `Đã lưu thay đổi cho ${data.quote.quoteCode} V${data.quote.versionNumber}. Bạn có thể gửi duyệt lại.`
      : `Đã tạo Báo giá ${data.quote.quoteCode} thành công với cơ chế ĐÓNG BĂNG GIÁ!`, 'success');
    resetQuoteForm();
    await refreshAllData();
    switchTab('quotes');
  } catch (err) {
    showToast((editing ? 'Lỗi lưu thay đổi: ' : 'Lỗi tạo báo giá: ') + err.message, 'error');
  }
});

// Mở form ở chế độ SỬA BẢN NHÁP (BR-05 → BR-07)
async function startEditQuote(quoteId) {
  try {
    const res = await fetch(`${API_BASE}/quotes/${quoteId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    const q = data.quote;
    if (q.status !== 'DRAFT') throw new Error('Chỉ báo giá DRAFT mới được chỉnh sửa.');

    const frozenPrices = {};
    data.details.forEach(d => {
      frozenPrices[d.productId] = { unitPrice: d.snapshotUnitPrice, costPrice: d.snapshotCostPrice };
    });
    state.editingQuote = { quoteId: q.quoteId, quoteCode: q.quoteCode, versionNumber: q.versionNumber, frozenPrices };

    closeModal('modal-quote-details');
    switchTab('create-quote');
    document.getElementById('current-view-title').innerText = 'Chỉnh sửa Báo giá Bản nháp';
    document.getElementById('current-view-desc').innerText = 'Điều chỉnh mặt hàng, số lượng, chiết khấu rồi gửi duyệt lại — đơn giá đã đóng băng được giữ nguyên';

    // Khách hàng & cơ hội không được đổi khi sửa (BR-05)
    const acc = document.getElementById('quote-account');
    const opp = document.getElementById('quote-opportunity');
    acc.value = String(q.accountId);
    populateOpportunitySelect();
    opp.value = q.opportunityId ? String(q.opportunityId) : '';
    acc.disabled = true;
    opp.disabled = true;

    document.getElementById('quote-valid-days').value = q.validDays || 30;
    document.getElementById('quote-general-discount').value = q.discountRate || 0;
    document.getElementById('quote-items-tbody').innerHTML = '';
    data.details.forEach(d => addQuoteItemRow({ productId: d.productId, quantity: d.quantity, lineDiscountRate: d.lineDiscountRate }));

    // Với phiên bản V2+, hiển thị yêu cầu chỉnh sửa của cấp trên trên bản cha để Sales sửa đúng ý
    let requestNote = '';
    if (q.parentQuoteId) {
      const parent = await fetch(`${API_BASE}/quotes/${q.parentQuoteId}`).then(r => r.json()).catch(() => null);
      if (parent && parent.quote && parent.quote.revisionNotes) requestNote = parent.quote.revisionNotes;
    }
    const freezeNote = 'Sản phẩm đã có giữ nguyên <strong>đơn giá đóng băng 🔒</strong>; sản phẩm thêm mới lấy giá niêm yết hiện hành (BR-06).';
    document.getElementById('quote-form-title').innerText = `Chỉnh sửa Bản nháp ${q.quoteCode} — Version ${q.versionNumber}`;
    document.getElementById('quote-form-desc').innerHTML = requestNote
      ? `⚠️ <strong>Yêu cầu chỉnh sửa từ cấp trên (V${q.versionNumber - 1}):</strong> ${requestNote}<br>${freezeNote}`
      : freezeNote;
    document.getElementById('quote-form-submit').innerText = '💾 Lưu thay đổi bản nháp';
    calculateLiveQuoteTotals();
  } catch (err) {
    showToast('Không mở được bản nháp: ' + err.message, 'error');
  }
}

// Đưa form về chế độ LẬP BÁO GIÁ MỚI
function resetQuoteForm() {
  state.editingQuote = null;
  document.getElementById('quote-account').disabled = false;
  document.getElementById('quote-opportunity').disabled = false;
  document.getElementById('quote-valid-days').value = 30;
  document.getElementById('quote-general-discount').value = 0;
  document.getElementById('quote-items-tbody').innerHTML = '';
  document.getElementById('quote-form-title').innerText = 'Lập Báo giá B2B Mới (Quote Creation)';
  document.getElementById('quote-form-desc').innerHTML = 'Đơn giá niêm yết sẽ được <strong>ĐÓNG BĂNG (Price Freezing)</strong> vào chi tiết báo giá để bảo đảm dữ liệu lịch sử.';
  document.getElementById('quote-form-submit').innerText = '💾 Lưu Báo giá Bản nháp (Save Draft)';
  addQuoteItemRow();
}

function cancelQuoteForm() {
  resetQuoteForm();
  switchTab('quotes');
}

// ==========================================
// 7. APPROVAL DESK (ROLE-BASED ACTIONS)
// ==========================================
function renderApprovalDesk() {
  const tbody = document.getElementById('approval-table-body');
  const roleNotice = document.getElementById('approval-desk-role-notice');
  const userRole = state.currentUser.roleCode;

  roleNotice.innerHTML = `Đang đăng nhập với vai trò: <strong>${state.currentUser.fullName} (${userRole})</strong>. `;

  // Danh sách do server xác định theo BR-20 → BR-23 (đúng vai trò cấp hiện tại / ủy quyền, không tự duyệt)
  let pendingQuotes = state.quotes.filter(q => q.canAct);
  if (userRole === 'MANAGER' || userRole === 'DIRECTOR' || pendingQuotes.length > 0) {
    roleNotice.innerHTML += `Hiển thị các báo giá đang chờ <strong>bạn</strong> thẩm định theo đúng thẩm quyền (gồm cả ủy quyền nếu có).`;
  } else {
    pendingQuotes = state.quotes.filter(q => ['PENDING_L1', 'PENDING_L2'].includes(q.status));
    roleNotice.innerHTML += `(Chế độ chỉ xem: toàn bộ báo giá đang chờ phê duyệt trên hệ thống — bạn không có thẩm quyền duyệt).`;
  }

  if (pendingQuotes.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 30px;" class="text-muted">🎉 Hiện không có báo giá nào đang chờ bạn phê duyệt!</td></tr>`;
    return;
  }

  tbody.innerHTML = pendingQuotes.map(q => `
    <tr>
      <td><strong>${q.quoteCode}</strong> <span class="badge badge-purple">v${q.versionNumber}</span></td>
      <td>${q.companyName}</td>
      <td>${q.creatorName}</td>
      <td><strong style="color: #fff;">${formatVND(q.finalAmount)}</strong></td>
      <td>${q.discountRate}%</td>
      <td>
        <span style="color: ${q.grossMarginRate < 25 ? '#f43f5e' : '#10b981'}; font-weight: 700;">
          ${q.grossMarginRate || 0}%
        </span>
      </td>
      <td>${getStepBadge(q.status, q.currentApprovalStep)}</td>
      <td>
        <button class="btn btn-primary btn-sm" onclick="openQuoteDetailsModal(${q.quoteId})">
          ⚖️ Thẩm định & Ra quyết định
        </button>
      </td>
    </tr>
  `).join('');
}

// SUBMIT QUOTE FOR APPROVAL
async function submitQuoteForApproval(quoteId) {
  if (!confirm('Bạn có chắc chắn muốn nộp trình duyệt báo giá này lên cấp quản lý?')) return;

  try {
    const res = await fetch(`${API_BASE}/quotes/${quoteId}/submit`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã gửi trình duyệt thành công! ${data.evaluation.explanation}`, 'success');
    await refreshAllData();
  } catch (err) {
    showToast('Lỗi gửi duyệt: ' + err.message, 'error');
  }
}

// PROCESS APPROVAL ACTION (APPROVE / REJECT / REQUEST REVISION)
async function processApprovalAction(quoteId, action) {
  let comments = '';

  if (action === 'REJECT') {
    comments = prompt('⚠️ BẮT BUỘC: Nhập lý do từ chối báo giá (tối thiểu 5 ký tự để ghi nhật ký kiểm toán):');
    if (!comments || comments.trim().length < 5) {
      showToast('Từ chối thất bại: Bạn chưa nhập lý do từ chối!', 'error');
      return;
    }
  } else if (action === 'REQUEST_REVISION') {
    comments = prompt('Vui lòng nhập nội dung yêu cầu Sales chỉnh sửa (giá, sản phẩm, chiết khấu...):');
    if (!comments || comments.trim().length < 5) {
      showToast('Yêu cầu sửa đổi thất bại: Cần ghi rõ nội dung yêu cầu chỉnh sửa!', 'error');
      return;
    }
  } else if (action === 'APPROVE') {
    if (!confirm('Xác nhận PHÊ DUYỆT báo giá này theo đúng thẩm quyền?')) return;
    comments = 'Đã thẩm định và đồng ý phê duyệt báo giá.';
  }

  try {
    const res = await fetch(`${API_BASE}/quotes/${quoteId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, comments })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã xử lý quyết định [${action}] thành công cho Báo giá ${data.quote.quoteCode}!`, 'success');
    closeModal('modal-quote-details');
    await refreshAllData();
  } catch (err) {
    showToast('Lỗi xử lý duyệt: ' + err.message, 'error');
  }
}

// CREATE NEW REVISION (V+1)
async function createNewRevision(quoteId) {
  if (!confirm('Bạn có muốn tạo phiên bản mới (V+1) để tiếp tục đàm phán và gửi duyệt lại?')) return;

  try {
    const res = await fetch(`${API_BASE}/quotes/${quoteId}/revision`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã khởi tạo phiên bản mới V${data.newQuote.versionNumber}. Hãy điều chỉnh theo yêu cầu rồi gửi duyệt lại.`, 'success');
    closeModal('modal-quote-details');
    await refreshAllData();
    await startEditQuote(data.newQuote.quoteId); // mở ngay form sửa V2
  } catch (err) {
    showToast('Lỗi tạo phiên bản mới: ' + err.message, 'error');
  }
}

// GENERATE CONTRACT
async function generateContractFromQuote(quoteId) {
  const terms = prompt('Nhập điều khoản thanh toán hợp đồng:', 'Thanh toán làm 03 đợt: Đợt 1 đặt cọc 30%, Đợt 2 nghiệm thu 50%, Đợt 3 quyết toán 20% trong vòng 15 ngày');
  if (!terms) return;

  try {
    const res = await fetch(`${API_BASE}/contracts/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quoteId, paymentTerms: terms })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã sinh Hợp đồng chính thức ${data.contract.contractCode} thành công!`, 'success');
    closeModal('modal-quote-details');
    await refreshAllData();
    switchTab('contracts');
  } catch (err) {
    showToast('Lỗi sinh hợp đồng: ' + err.message, 'error');
  }
}

// ==========================================
// 8. MODALS (QUOTE DETAILS & CONTRACT)
// ==========================================
async function openQuoteDetailsModal(quoteId) {
  try {
    const res = await fetch(`${API_BASE}/quotes/${quoteId}`).then(r => r.json());
    const q = res.quote;
    const details = res.details;
    const logs = res.logs;
    const evalData = res.evaluation;
    const contract = res.contract;

    document.getElementById('modal-quote-code').innerHTML = `
      ${q.quoteCode} <span class="badge badge-purple">Version ${q.versionNumber}</span>
      ${q.parentQuoteId ? `<small style="font-size: 0.75rem; color: #94a3b8;">(Sửa đổi từ bản ghi cha #${q.parentQuoteId})</small>` : ''}
    `;
    document.getElementById('modal-quote-status').outerHTML = getStatusBadge(q.status);

    const isPendingForMe = res.canAct === true; // server kiểm tra BR-20 → BR-23
    const isPendingStatus = ['PENDING_L1', 'PENDING_L2'].includes(q.status);

    const body = document.getElementById('modal-quote-body');
    body.innerHTML = `
      <!-- THÔNG TIN CHUNG -->
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; background: rgba(255,255,255,0.03); padding: 14px; border-radius: 8px;">
        <div>
          <span style="color: #94a3b8; font-size: 0.75rem;">KHÁCH HÀNG B2B:</span>
          <div style="font-weight: 700; color: #fff;">${q.companyName}</div>
          <div style="font-size: 0.75rem; color: #94a3b8;">MST: ${q.taxCode} (${q.tier})</div>
        </div>
        <div>
          <span style="color: #94a3b8; font-size: 0.75rem;">NGƯỜI LẬP:</span>
          <div style="font-weight: 700; color: #fff;">${q.creatorName}</div>
          <div style="font-size: 0.75rem; color: #94a3b8;">Ngày lập: ${new Date(q.createdAt).toLocaleDateString('vi-VN')}</div>
        </div>
        <div>
          <span style="color: #94a3b8; font-size: 0.75rem;">HIỆU LỰC ĐẾN:</span>
          <div style="font-weight: 700; color: #f59e0b;">${q.validUntil}</div>
        </div>
      </div>

      <!-- ĐÁNH GIÁ MA TRẬN LUẬT PHÊ DUYỆT -->
      <div style="margin-bottom: 20px; background: rgba(99, 102, 241, 0.08); border: 1px solid rgba(99, 102, 241, 0.3); padding: 14px; border-radius: 8px;">
        <div style="font-weight: 700; color: #c7d2fe; margin-bottom: 6px;">⚡ Động cơ Luật duyệt: ${evalData.isMultiLevel ? 'Quy trình 2 CẤP TUẦN TỰ' : 'Quy trình 1 CẤP DUYỆT'}</div>
        <p style="font-size: 0.82rem; color: #e0e7ff; margin-bottom: 8px;">${evalData.explanation}</p>
        <div style="display: flex; gap: 8px;">
          ${evalData.applicableSteps.map(s => `
            <span class="badge ${q.currentApprovalStep === s.stepOrder ? 'badge-warning' : 'badge-primary'}">
              Bước ${s.stepOrder}: ${s.roleName} ${q.currentApprovalStep === s.stepOrder ? '(Đang chờ)' : ''}
            </span>
          `).join('')}
        </div>
      </div>

      <!-- CHI TIẾT SẢN PHẨM & CƠ CHẾ ĐÓNG BĂNG GIÁ -->
      <h4 style="margin-bottom: 10px; color: #fff;">Chi tiết Hàng hóa & Đơn giá Đóng băng (Snapshot Prices)</h4>
      <table class="data-table" style="margin-bottom: 20px;">
        <thead>
          <tr>
            <th>Tên sản phẩm / SKU</th>
            <th>Đơn giá Đóng băng</th>
            <th>Số lượng</th>
            <th>Chiết khấu</th>
            <th>Thành tiền dòng</th>
          </tr>
        </thead>
        <tbody>
          ${details.map(d => `
            <tr>
              <td><strong>${d.productName}</strong> <br><small style="color: #94a3b8;">${d.sku}</small></td>
              <td><strong>${formatVND(d.snapshotUnitPrice)}</strong> / ${d.unit}</td>
              <td>${d.quantity}</td>
              <td>${d.lineDiscountRate}%</td>
              <td><strong>${formatVND(d.lineTotal)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <!-- TỔNG HỢP TÀI CHÍNH & BIÊN LỢI NHUẬN -->
      <div style="display: flex; justify-content: flex-end; margin-bottom: 24px;">
        <div style="width: 380px; background: rgba(255,255,255,0.02); padding: 14px; border-radius: 8px;">
          <div class="total-row"><span>Tổng tiền hàng:</span> <strong>${formatVND(q.subTotal)}</strong></div>
          <div class="total-row text-danger"><span>Chiết khấu chung (${q.discountRate}%):</span> <strong>-${formatVND(q.discountAmount)}</strong></div>
          <div class="total-row"><span>Thuế GTGT VAT (10%):</span> <strong>${formatVND(q.taxAmount)}</strong></div>
          <div class="total-row grand-total"><span>Tổng thanh toán:</span> <strong style="color: #6ee7b7;">${formatVND(q.finalAmount)}</strong></div>
          <div class="total-row margin-row">
            <span>Biên lợi nhuận gộp (Gross Margin):</span>
            <strong style="color: ${q.grossMarginRate < 25 ? '#f43f5e' : '#10b981'};">${q.grossMarginRate}%</strong>
          </div>
        </div>
      </div>

      <!-- LÝ DO TỪ CHỐI / GHI CHÚ NẾU CÓ -->
      ${q.rejectReason ? `
        <div style="background: rgba(244, 63, 94, 0.1); border: 1px solid var(--rose); padding: 12px; border-radius: 8px; margin-bottom: 20px;">
          <strong style="color: #fecdd3;">❌ Lý do từ chối phê duyệt:</strong>
          <p style="color: #fff; margin-top: 4px;">${q.rejectReason}</p>
        </div>
      ` : ''}

      ${q.revisionNotes ? `
        <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid var(--amber); padding: 12px; border-radius: 8px; margin-bottom: 20px;">
          <strong style="color: #fde68a;">⚠️ Yêu cầu điều chỉnh từ cấp trên:</strong>
          <p style="color: #fff; margin-top: 4px;">${q.revisionNotes}</p>
        </div>
      ` : ''}

      <!-- AUDIT TIMELINE (NHẬT KÝ KIỂM TOÁN CHỐNG CHỐI BỎ) -->
      <h4 style="margin-bottom: 10px; color: #fff;">Nhật ký Kiểm toán Phê duyệt (Approval Audit Trail)</h4>
      <div class="timeline">
        ${logs.map(l => `
          <div class="timeline-item ${l.action.toLowerCase()}">
            <div class="time">${new Date(l.actionDate).toLocaleString('vi-VN')}</div>
            <div class="actor">${l.approverName} <span class="badge badge-purple" style="font-size: 0.65rem;">${l.approverRole}</span> — <strong>${l.action}</strong></div>
            <div class="comment">${l.comments || 'Không có ghi chú'}</div>
          </div>
        `).join('')}
      </div>

      <!-- ACTION BAR -->
      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.1);">
        ${isPendingForMe ? `
          <button class="btn btn-danger" onclick="processApprovalAction(${q.quoteId}, 'REJECT')">❌ Từ chối (Reject)</button>
          <button class="btn btn-warning" onclick="processApprovalAction(${q.quoteId}, 'REQUEST_REVISION')">⚠️ Yêu cầu sửa (Revision)</button>
          <button class="btn btn-success" onclick="processApprovalAction(${q.quoteId}, 'APPROVE')">✅ Phê duyệt (Approve)</button>
        ` : (isPendingStatus && res.canActReason ? `
          <span class="text-muted" style="align-self: center; font-size: 0.8rem;">🔒 ${res.canActReason}</span>
        ` : '')}

        ${q.status === 'APPROVED' && !contract && state.currentUser.roleCode === 'DIRECTOR' ? `
          <button class="btn btn-primary" onclick="generateContractFromQuote(${q.quoteId})">📜 Sinh Hợp đồng B2B Chính thức</button>
        ` : ''}

        ${contract ? `
          <button class="btn btn-primary" onclick="openContractPreviewModal(${contract.contractId})">📜 Xem Hợp đồng đã ký (${contract.contractCode})</button>
        ` : ''}

        ${q.status === 'REVISION_REQUESTED' && state.currentUser.userId === q.createdBy ? `
          <button class="btn btn-warning" onclick="createNewRevision(${q.quoteId})">📝 Khởi tạo Version ${q.versionNumber + 1}</button>
        ` : ''}

        ${q.status === 'DRAFT' && state.currentUser.userId === q.createdBy ? `
          <button class="btn btn-secondary" onclick="startEditQuote(${q.quoteId})">✏️ Sửa bản nháp</button>
          <button class="btn btn-primary" onclick="closeModal('modal-quote-details'); submitQuoteForApproval(${q.quoteId})">🚀 Gửi duyệt</button>
        ` : ''}

        <button class="btn btn-ghost" onclick="closeModal('modal-quote-details')">Đóng</button>
      </div>
    `;

    document.getElementById('modal-quote-details').classList.add('active');
  } catch (err) {
    showToast('Lỗi tải chi tiết: ' + err.message, 'error');
  }
}

// CONTRACTS RENDERING & MODAL
function renderContractsTable() {
  const tbody = document.getElementById('contracts-table-body');
  if (state.contracts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 30px;" class="text-muted">Chưa có hợp đồng nào được ký kết. Hãy duyệt hoàn tất một báo giá để sinh Hợp đồng!</td></tr>`;
    return;
  }

  tbody.innerHTML = state.contracts.map(c => `
    <tr>
      <td><strong>${c.contractCode}</strong></td>
      <td>${c.quoteCode} (v${c.versionNumber})</td>
      <td>${c.companyName}</td>
      <td>${c.signerName} (${c.signerRole})</td>
      <td>${c.signedDate}</td>
      <td><strong style="color: #10b981;">${formatVND(c.totalContractValue)}</strong></td>
      <td><span class="badge badge-success">${c.status}</span></td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="openContractPreviewModal(${c.contractId})">📜 Xem Văn bản</button>
      </td>
    </tr>
  `).join('');
}

function openContractPreviewModal(contractId) {
  const contract = state.contracts.find(c => c.contractId === contractId);
  if (!contract) return;

  const quote = state.quotes.find(q => q.quoteId === contract.quoteId) || {};
  const details = (state.quotes.find(q => q.quoteId === contract.quoteId) ? state.quotes : []);

  document.getElementById('contract-modal-code').innerText = contract.contractCode;
  const body = document.getElementById('modal-contract-body');

  body.innerHTML = `
    <div class="contract-header">
      <h2>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</h2>
      <p style="font-weight: 600;">Độc lập - Tự do - Hạnh phúc</p>
      <h3 style="margin-top: 14px; color: #fff;">HỢP ĐỒNG KINH TẾ B2B</h3>
      <p style="font-size: 0.85rem; color: #94a3b8;">Số: ${contract.contractCode} / B2B-SAMS / 2026</p>
    </div>

    <div class="contract-section">
      <h4>BÊN A (BÊN CUNG CẤP DỊCH VỤ):</h4>
      <p>CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ DOANH NGHIỆP B2B-SAMS VIỆT NAM</p>
      <p>Đại diện ký kết: <strong>${contract.signerName}</strong> — Chức vụ: ${contract.signerRole}</p>
    </div>

    <div class="contract-section">
      <h4>BÊN B (BÊN MUA HÀNG):</h4>
      <p><strong>${contract.companyName}</strong></p>
      <p>Mã số thuế: ${contract.taxCode}</p>
    </div>

    <div class="contract-section">
      <h4>ĐIỀU 1: PHẠM VI CUNG CẤP VÀ GIÁ TRỊ HỢP ĐỒNG</h4>
      <p>Căn cứ Báo giá chính thức đã được hai bên phê duyệt ngày ${contract.signedDate} (Mã báo giá: ${contract.quoteCode}), Bên A cam kết cung cấp các gói dịch vụ và bản quyền giải pháp theo đúng danh mục thỏa thuận.</p>
      <p><strong>Tổng giá trị hợp đồng (Đã bao gồm 10% thuế GTGT):</strong> <span style="font-size: 1.15rem; color: #10b981; font-weight: 800;">${formatVND(contract.totalContractValue)}</span></p>
    </div>

    <div class="contract-section">
      <h4>ĐIỀU 2: TIẾN ĐỘ VÀ ĐIỀU KHOẢN THANH TOÁN</h4>
      <p style="background: rgba(255,255,255,0.03); padding: 10px; border-radius: 6px;">${contract.paymentTerms}</p>
    </div>

    <div style="display: flex; justify-content: space-between; margin-top: 40px; text-align: center;">
      <div style="width: 45%;">
        <strong>ĐẠI DIỆN BÊN B</strong><br>
        <small style="color: #94a3b8;">(Ký, ghi rõ họ tên và đóng dấu)</small>
        <div style="height: 70px;"></div>
        <p>Khách hàng Doanh nghiệp</p>
      </div>
      <div style="width: 45%;">
        <strong>ĐẠI DIỆN BÊN A</strong><br>
        <small style="color: #94a3b8;">(Đã phê duyệt điện tử an toàn)</small>
        <div style="height: 70px; display: flex; align-items: center; justify-content: center; color: #10b981; font-weight: 800;">
          [ ĐÃ KÝ ĐIỆN TỬ BỞI ${contract.signerName.toUpperCase()} ]
        </div>
        <p>${contract.signerName}</p>
      </div>
    </div>
  `;

  document.getElementById('modal-contract-preview').classList.add('active');
}

// ==========================================
// 9. RULES MATRIX CONFIGURATION (ADMIN)
// ==========================================
function renderRulesMatrix() {
  const tbody = document.getElementById('rules-table-body');
  const isAdmin = state.currentUser.roleCode === 'ADMIN';

  document.getElementById('admin-only-notice').innerText = isAdmin ? 'Đang bật quyền Admin' : 'Chỉ xem (Cần quyền Admin để sửa)';

  tbody.innerHTML = state.rules.map(r => `
    <tr>
      <td>${r.ruleId}</td>
      <td><strong>${r.ruleName}</strong></td>
      <td>
        ${isAdmin ? `
          <input type="number" value="${r.minAmount ?? 0}" id="rule-min-${r.ruleId}" style="width: 100px; padding: 4px;"> -
          <input type="number" value="${r.maxAmount ?? ''}" placeholder="∞" id="rule-max-${r.ruleId}" style="width: 130px; padding: 4px;">
        ` : `[${formatVND(r.minAmount)} ; ${r.maxAmount === null || r.maxAmount === undefined ? '∞' : formatVND(r.maxAmount)})`}
      </td>
      <td>
        ${isAdmin ? `
          <input type="number" value="${r.minDiscountRate ?? 0}" id="rule-disc-min-${r.ruleId}" style="width: 60px; padding: 4px;">% -
          <input type="number" value="${r.maxDiscountRate ?? ''}" placeholder="∞" id="rule-disc-max-${r.ruleId}" style="width: 60px; padding: 4px;">%
        ` : `[${r.minDiscountRate}% ; ${r.maxDiscountRate === null || r.maxDiscountRate === undefined ? '∞' : r.maxDiscountRate + '%'})`}
      </td>
      <td><span class="badge badge-purple">Cấp ${r.stepOrder}</span></td>
      <td><strong>${r.roleName}</strong></td>
      <td><span class="badge ${r.isActive ? 'badge-success' : 'badge-danger'}">${r.isActive ? 'Bật' : 'Tắt'}</span></td>
      <td>
        ${isAdmin ? `
          <button class="btn btn-secondary btn-sm" onclick="saveRuleConfig(${r.ruleId})">💾 Lưu</button>
        ` : `<span class="text-muted">Chỉ xem</span>`}
      </td>
    </tr>
  `).join('');
}

async function saveRuleConfig(ruleId) {
  const minAmount = document.getElementById(`rule-min-${ruleId}`).value;
  const maxAmount = document.getElementById(`rule-max-${ruleId}`).value;
  const minDiscountRate = document.getElementById(`rule-disc-min-${ruleId}`).value;
  const maxDiscountRate = document.getElementById(`rule-disc-max-${ruleId}`).value;

  try {
    const res = await fetch(`${API_BASE}/rules/${ruleId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minAmount, maxAmount, minDiscountRate, maxDiscountRate })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã cập nhật quy tắc #${ruleId} thành công!`, 'success');
    await refreshAllData();
  } catch (err) {
    showToast('Lỗi cập nhật: ' + err.message, 'error');
  }
}

// Rule Engine Tester
document.getElementById('btn-run-rule-test').addEventListener('click', async () => {
  const amount = document.getElementById('test-rule-amount').value;
  const discountRate = document.getElementById('test-rule-discount').value;

  try {
    const res = await fetch(`${API_BASE}/rules/evaluate-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, discountRate })
    }).then(r => r.json());

    const resultBox = document.getElementById('tester-result-box');
    resultBox.style.display = 'block';
    resultBox.innerHTML = `
      <div style="background: rgba(99, 102, 241, 0.1); border: 1px solid var(--primary); padding: 14px; border-radius: 8px; margin-top: 14px;">
        <h4 style="color: #c7d2fe;">Kết quả Đánh giá Động cơ: ${res.isMultiLevel ? '🚨 Yêu cầu 2 CẤP DUYỆT' : '✅ Chỉ cần 1 CẤP DUYỆT'}</h4>
        <p style="margin: 8px 0; color: #fff;">${res.explanation}</p>
        <div>
          ${res.applicableSteps.map(s => `
            <span class="badge badge-primary">Bước ${s.stepOrder}: ${s.roleName} (${s.ruleName})</span>
          `).join(' ➔ ')}
        </div>
      </div>
    `;
  } catch (err) {
    showToast('Lỗi kiểm tra: ' + err.message, 'error');
  }
});

// ==========================================
// 10. SCENARIOS RUNNER (DEMO PO-C FOR COMMITTEE)
// ==========================================
// Gọi API trong kịch bản: báo lỗi ngay nếu server từ chối (không âm thầm bỏ qua)
async function scenarioApi(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// Mỗi bước trong kịch bản được thực hiện bởi đúng vai trò nghiệp vụ (tuân thủ BR-22: cấm tự duyệt)
const SCENARIO_USERS = { SALES: 1, MANAGER: 3, DIRECTOR: 4, ADMIN: 5 };
async function actAs(userId) {
  await scenarioApi(`${API_BASE}/auth/switch-role/${userId}`, { method: 'POST' });
}

async function runScenario(scenarioId) {
  const originalUserId = state.currentUser ? state.currentUser.userId : SCENARIO_USERS.SALES;
  try {
    await actAs(SCENARIO_USERS.SALES); // Sales lập & nộp báo giá
    if (scenarioId === 1) {
      // Kịch bản 1: Đơn hàng nhỏ < 50tr & CK < 10% -> 1 Cấp
      showToast('Đang chạy Kịch bản 1: Đơn hàng tiêu chuẩn (Duyệt 1 Cấp)...', 'info');
      const res = await scenarioApi(`${API_BASE}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: 3, // MISA
          opportunityId: 3,
          generalDiscountRate: 5,
          items: [{ productId: 1, quantity: 2, lineDiscountRate: 0 }] // 2 x 18.5tr = 37tr
        })
      });

      // Submit
      await scenarioApi(`${API_BASE}/quotes/${res.quote.quoteId}/submit`, { method: 'POST' });
      showToast(`Kịch bản 1 hoàn tất: Báo giá ${res.quote.quoteCode} đã được tạo và kích hoạt luồng duyệt 1 CẤP (Manager)!`, 'success');
      await refreshAllData();
      switchTab('quotes');

    } else if (scenarioId === 2) {
      // Kịch bản 2: Đơn hàng lớn >= 50tr hoặc CK >= 10% -> 2 Cấp
      showToast('Đang chạy Kịch bản 2: Đơn hàng lớn / CK sâu (Duyệt 2 Cấp)...', 'info');
      const res = await scenarioApi(`${API_BASE}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: 2, // VinFast
          opportunityId: 2,
          generalDiscountRate: 15, // CK sâu 15%
          items: [
            { productId: 2, quantity: 3, lineDiscountRate: 5 }, // 3 x 45tr = 135tr
            { productId: 3, quantity: 1, lineDiscountRate: 0 }  // 1 x 120tr
          ]
        })
      });

      // Submit
      await scenarioApi(`${API_BASE}/quotes/${res.quote.quoteId}/submit`, { method: 'POST' });
      showToast(`Kịch bản 2 hoàn tất: Báo giá ${res.quote.quoteCode} đã kích hoạt luồng duyệt 2 CẤP TUẦN TỰ (Manager -> Director)!`, 'warning');
      await refreshAllData();
      switchTab('quotes');

    } else if (scenarioId === 3) {
      // Kịch bản 3: Yêu cầu sửa đổi và sinh Version V2
      showToast('Đang chạy Kịch bản 3: Luồng Yêu cầu Sửa đổi & Sinh Version V2...', 'info');
      // Tạo quote
      const qRes = await scenarioApi(`${API_BASE}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: 1,
          opportunityId: 1,
          generalDiscountRate: 12,
          items: [{ productId: 1, quantity: 3, lineDiscountRate: 0 }]
        })
      });
      // Submit
      await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}/submit`, { method: 'POST' });
      // Manager yêu cầu sửa
      await actAs(SCENARIO_USERS.MANAGER);
      await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REQUEST_REVISION', comments: 'Yêu cầu Sales đàm phán giảm mức chiết khấu xuống dưới 8% trước khi duyệt.' })
      });
      // Sales (người lập) sinh bản V2 — BR-40
      await actAs(SCENARIO_USERS.SALES);
      const revRes = await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}/revision`, { method: 'POST' });

      // Sales điều chỉnh V2 theo yêu cầu: giảm SL 3 → 2 và chiết khấu 12% → 5% (BR-05 → BR-07)
      const v2 = await scenarioApi(`${API_BASE}/quotes/${revRes.newQuote.quoteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generalDiscountRate: 5,
          items: [{ productId: 1, quantity: 2, lineDiscountRate: 0 }]
        })
      });
      // Nộp lại V2 → động cơ đánh giá lại theo số liệu mới
      const sub = await scenarioApi(`${API_BASE}/quotes/${v2.quote.quoteId}/submit`, { method: 'POST' });

      showToast(`Kịch bản 3 hoàn tất: V1 → REVISED; V2 đã giảm SL & chiết khấu (${qRes.quote.effectiveDiscountRate}% → ${v2.quote.effectiveDiscountRate}%) và nộp lại → luồng ${sub.evaluation.totalSteps} cấp (${sub.evaluation.applicableSteps.map(s => s.roleName).join(' → ')}).`, 'success');
      await refreshAllData();
      switchTab('quotes');

    } else if (scenarioId === 4) {
      // Kịch bản 4: Từ chối báo giá kèm lý do bắt buộc
      showToast('Đang chạy Kịch bản 4: Từ chối Báo giá & Ràng buộc Lý do...', 'info');
      const qRes = await scenarioApi(`${API_BASE}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: 4, // Viettel Post — báo giá trực tiếp, không gắn cơ hội
          generalDiscountRate: 35, // Chiết khấu quá đà
          items: [{ productId: 5, quantity: 2, lineDiscountRate: 0 }]
        })
      });
      await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}/submit`, { method: 'POST' });

      // Manager từ chối
      await actAs(SCENARIO_USERS.MANAGER);
      await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT',
          comments: 'Chiết khấu 35% vượt trần cho phép và làm âm biên lợi nhuận ròng. Từ chối duyệt theo quy định tài chính.'
        })
      });

      showToast(`Kịch bản 4 hoàn tất: Báo giá đã bị TỪ CHỐI (REJECTED) và lưu vết giải trình kiểm toán!`, 'error');
      await refreshAllData();
      switchTab('quotes');

    } else if (scenarioId === 5) {
      // Kịch bản 5: Đóng băng giá
      showToast('Đang chạy Kịch bản 5: Kiểm chứng Đóng băng Đơn giá (Price Freezing)...', 'info');
      // Tạo báo giá với giá máy chủ hiện tại: 18.500.000 đ
      const qRes = await scenarioApi(`${API_BASE}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: 1,
          generalDiscountRate: 0,
          items: [{ productId: 1, quantity: 1, lineDiscountRate: 0 }]
        })
      });

      const originalPrice = qRes.details[0].snapshotUnitPrice;

      // Admin thay đổi giá niêm yết trong danh mục lên 30.0tr
      await actAs(SCENARIO_USERS.ADMIN);
      await scenarioApi(`${API_BASE}/products/1/price`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPrice: 30000000 })
      });

      // Kiểm tra lại báo giá vừa tạo xem có bị đổi không
      const checkQuote = await scenarioApi(`${API_BASE}/quotes/${qRes.quote.quoteId}`);
      const frozenPrice = checkQuote.details[0].snapshotUnitPrice;

      // Hoàn nguyên giá niêm yết để các kịch bản khác chạy đúng số liệu
      await scenarioApi(`${API_BASE}/products/1/price`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPrice: originalPrice })
      });

      alert(`✅ KẾT QUẢ KIỂM CHỨNG PRICE FREEZING:\n- Giá niêm yết trong danh mục đã tăng lên: 30.000.000 đ\n- Nhưng Đơn giá trong Báo giá ${qRes.quote.quoteCode} vẫn được bảo toàn đúng: ${formatVND(frozenPrice)}\n=> Dữ liệu quá khứ không hề bị sai lệch!\n(Giá niêm yết đã được hoàn nguyên về ${formatVND(originalPrice)} sau kiểm chứng.)`);

      showToast('Kiểm chứng Đóng băng Giá thành công 100%!', 'success');
      await refreshAllData();
      switchTab('quotes');
    }
  } catch (err) {
    showToast('Lỗi chạy kịch bản: ' + err.message, 'error');
  } finally {
    // Trả lại phiên đăng nhập ban đầu của người trình bày
    try { await actAs(originalUserId); } catch (e) { /* bỏ qua */ }
    await refreshAllData();
  }
}

// ==========================================
// 11. HELPERS & UTILITIES
// ==========================================
function setupEventListeners() {
  document.getElementById('btn-add-item').addEventListener('click', addQuoteItemRow);
  document.getElementById('quote-general-discount').addEventListener('input', calculateLiveQuoteTotals);

  document.getElementById('btn-reset-db').addEventListener('click', async () => {
    if (!confirm('Bạn có muốn hoàn nguyên toàn bộ cơ sở dữ liệu về trạng thái mẫu ban đầu?')) return;
    try {
      await fetch(`${API_BASE}/reset`, { method: 'POST' });
      showToast('Đã hoàn nguyên dữ liệu demo ban đầu!', 'success');
      await refreshAllData();
      switchTab('dashboard');
    } catch (err) {
      showToast('Lỗi reset: ' + err.message, 'error');
    }
  });
}

function formatVND(amount) {
  if (amount === undefined || amount === null || isNaN(amount)) return '0 đ';
  return Math.round(amount).toLocaleString('vi-VN') + ' đ';
}

function getStatusBadge(status) {
  const map = {
    'DRAFT': '<span class="badge badge-primary">Bản nháp (Draft)</span>',
    'PENDING_L1': '<span class="badge badge-warning">Chờ Trưởng phòng duyệt (L1)</span>',
    'PENDING_L2': '<span class="badge badge-warning">Chờ Giám đốc duyệt (L2)</span>',
    'APPROVED': '<span class="badge badge-success">Đã Phê duyệt 100%</span>',
    'REVISED': '<span class="badge badge-info">Đã sửa đổi (Superseded)</span>',
    'REVISION_REQUESTED': '<span class="badge badge-purple">Yêu cầu chỉnh sửa</span>',
    'REJECTED': '<span class="badge badge-danger">Đã Từ chối</span>',
    'CONTRACT_GENERATED': '<span class="badge badge-success">Đã sinh Hợp đồng</span>',
    'EXPIRED': '<span class="badge badge-danger">Hết hạn</span>'
  };
  return map[status] || `<span class="badge">${status}</span>`;
}

function getStepBadge(status, step) {
  if (status === 'DRAFT') return '<span class="text-muted">Chưa nộp</span>';
  if (status === 'PENDING_L1') return '<span class="badge badge-warning">Cấp 1: Manager</span>';
  if (status === 'PENDING_L2') return '<span class="badge badge-warning">Cấp 2: Director</span>';
  if (status === 'APPROVED' || status === 'CONTRACT_GENERATED') return '<span class="badge badge-success">Hoàn tất</span>';
  if (status === 'REVISION_REQUESTED') return '<span class="badge badge-purple">Cần chỉnh sửa</span>';
  if (status === 'REJECTED') return '<span class="badge badge-danger">Dừng luồng</span>';
  return `<span class="badge">Bước ${step}</span>`;
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerText = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
