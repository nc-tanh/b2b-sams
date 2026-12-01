// ==============================================================================
// APPROVAL ENGINE & QUOTE SERVICE (B2B-SAMS)
// Xử lý Phân luồng duyệt theo Luật động, Đóng băng giá, Quản lý phiên bản & Audit Log
// Đặc tả luật nghiệp vụ: docs/01_LUAT_NGHIEP_VU.md (các mã BR-xx bên dưới tham chiếu tới tài liệu này)
// ==============================================================================

const db = require('../database');

const VAT_RATE = 10; // BR-03
const PENDING_STATUSES = ['PENDING_L1', 'PENDING_L2'];
const EXPIRABLE_STATUSES = ['DRAFT', 'PENDING_L1', 'PENDING_L2', 'APPROVED']; // BR-32

const round = (n) => Math.round(n); // BR-04
const round2 = (n) => Math.round(n * 100) / 100;
const todayStr = () => new Date().toISOString().split('T')[0];
const nowIso = () => new Date().toISOString();
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN');

// BR-13: khoảng nửa mở [min, max), max = null nghĩa là không giới hạn trên
function inRange(value, min, max) {
  const lo = (min === null || min === undefined) ? 0 : min;
  const hasMax = !(max === null || max === undefined);
  return value >= lo && (!hasMax || value < max);
}

function nextId(list, key) {
  return list.length > 0 ? Math.max(...list.map(x => x[key])) + 1 : 1;
}

function pendingStatusFor(stepOrder) {
  return `PENDING_L${stepOrder}`;
}

class ApprovalEngine {
  // ---------------------------------------------------------------------------
  // ĐẠI LƯỢNG ĐẦU VÀO CỦA LUẬT (BR-10, BR-11)
  // ---------------------------------------------------------------------------
  computeRuleInputs(quote) {
    if (quote.netAmount !== undefined && quote.effectiveDiscountRate !== undefined) {
      return { netAmount: quote.netAmount, effectiveDiscountRate: quote.effectiveDiscountRate };
    }
    // Tương thích dữ liệu cũ: tính lại từ chi tiết đã đóng băng giá
    const details = db.data.quoteDetails.filter(d => d.quoteId === quote.quoteId);
    const listTotal = details.reduce((s, d) => s + d.snapshotUnitPrice * d.quantity, 0);
    const netAmount = round(quote.subTotal - quote.discountAmount);
    const effectiveDiscountRate = listTotal > 0 ? round2(((listTotal - netAmount) / listTotal) * 100) : 0;
    return { netAmount, effectiveDiscountRate };
  }

  // ---------------------------------------------------------------------------
  // 1. ĐÁNH GIÁ MA TRẬN LUẬT PHÊ DUYỆT ĐỘNG (BR-12 → BR-15)
  //    Mỗi dòng luật = điều kiện VÀ; các dòng luật nối với nhau bằng HOẶC.
  // ---------------------------------------------------------------------------
  evaluateRules(netAmount, effectiveDiscountRate) {
    const amount = Number(netAmount) || 0;
    const disc = Number(effectiveDiscountRate) || 0;

    const rules = db.data.approvalRules
      .filter(r => r.isActive)
      .sort((a, b) => a.stepOrder - b.stepOrder || a.ruleId - b.ruleId);

    const matched = rules.filter(r =>
      inRange(amount, r.minAmount, r.maxAmount) &&
      inRange(disc, r.minDiscountRate, r.maxDiscountRate)
    );

    // Gom các luật khớp theo cấp (StepOrder)
    const stepsByOrder = new Map();
    for (const rule of matched) {
      if (!stepsByOrder.has(rule.stepOrder)) {
        stepsByOrder.set(rule.stepOrder, {
          stepOrder: rule.stepOrder,
          requiredRoleId: rule.requiredRoleId, // O-3: lấy vai trò của luật có RuleID nhỏ nhất
          roleName: rule.roleName,
          ruleIds: [],
          ruleName: rule.ruleName
        });
      }
      stepsByOrder.get(rule.stepOrder).ruleIds.push(rule.ruleId);
    }

    let applicableSteps = [...stepsByOrder.values()].sort((a, b) => a.stepOrder - b.stepOrder);
    const isFallback = applicableSteps.length === 0;

    // BR-15: Mặc định an toàn — duyệt đủ 2 cấp
    if (isFallback) {
      applicableSteps = [
        { stepOrder: 1, requiredRoleId: 2, roleName: 'Sales Manager', ruleIds: [], ruleName: 'Mặc định an toàn Cấp 1 (BR-15)' },
        { stepOrder: 2, requiredRoleId: 3, roleName: 'Director / Finance', ruleIds: [], ruleName: 'Mặc định an toàn Cấp 2 (BR-15)' }
      ];
    }

    const triggeredRules = matched.map(r => r.ruleName);
    const route = applicableSteps.map(s => s.roleName).join(' → ');
    const inputsText = `Giá trị sau chiết khấu (chưa VAT): ${fmtVND(amount)} đ; chiết khấu hiệu dụng: ${disc}%.`;
    const explanation = isFallback
      ? `${inputsText} Không khớp luật nào đang bật → áp dụng mặc định an toàn: duyệt ${applicableSteps.length} cấp (${route}).`
      : `${inputsText} Luật kích hoạt: ${triggeredRules.join('; ')}. → Quy trình ${applicableSteps.length} cấp: ${route}.`;

    return {
      inputs: { netAmount: amount, effectiveDiscountRate: disc },
      applicableSteps,
      totalSteps: applicableSteps.length,
      isMultiLevel: applicableSteps.length > 1,
      isFallback,
      triggeredRules,
      explanation
    };
  }

  // Lộ trình duyệt của một báo giá: dùng bản đã đóng băng lúc Submit (BR-16) nếu có
  getRoute(quote) {
    if (Array.isArray(quote.approvalSteps) && quote.approvalSteps.length > 0) {
      return {
        inputs: quote.ruleInputs || this.computeRuleInputs(quote),
        applicableSteps: quote.approvalSteps,
        totalSteps: quote.approvalSteps.length,
        isMultiLevel: quote.approvalSteps.length > 1,
        isFallback: false,
        triggeredRules: quote.triggeredRules || [],
        explanation: quote.routingExplanation,
        frozen: true
      };
    }
    const inputs = this.computeRuleInputs(quote);
    return { ...this.evaluateRules(inputs.netAmount, inputs.effectiveDiscountRate), frozen: false };
  }

  freezeRoute(quote) {
    const route = this.getRoute(quote);
    if (!route.frozen) {
      quote.approvalSteps = route.applicableSteps;
      quote.ruleInputs = route.inputs;
      quote.triggeredRules = route.triggeredRules;
      quote.routingExplanation = route.explanation;
      quote.totalApprovalSteps = route.totalSteps;
    }
    return this.getRoute(quote);
  }

  // ---------------------------------------------------------------------------
  // NHẬT KÝ KIỂM TOÁN (BR-71) — chỉ thêm, không sửa / xóa
  // ---------------------------------------------------------------------------
  appendLog(quoteId, user, stepNumber, action, comments) {
    db.data.approvalLogs.push({
      logId: nextId(db.data.approvalLogs, 'logId'),
      quoteId,
      approverId: user ? user.userId : null, // null = Hệ thống (O-4)
      approverName: user ? user.fullName : 'Hệ thống',
      approverRole: user ? user.roleCode : 'SYSTEM',
      stepNumber,
      action,
      comments,
      actionDate: nowIso()
    });
  }

  // ---------------------------------------------------------------------------
  // HẾT HẠN BÁO GIÁ (BR-32)
  // ---------------------------------------------------------------------------
  expireIfOverdue(quote) {
    if (EXPIRABLE_STATUSES.includes(quote.status) && quote.validUntil && todayStr() > quote.validUntil) {
      const oldStatus = quote.status;
      quote.status = 'EXPIRED';
      quote.currentApprovalStep = 0;
      quote.updatedAt = nowIso();
      this.appendLog(quote.quoteId, null, 0, 'EXPIRE',
        `Báo giá hết hiệu lực ngày ${quote.validUntil} (trạng thái trước đó: ${oldStatus}). Tự động chuyển EXPIRED theo BR-32.`);
      return true;
    }
    return false;
  }

  expireOverdueQuotes() {
    let changed = false;
    db.data.quotes.forEach(q => { if (this.expireIfOverdue(q)) changed = true; });
    if (changed) db.save();
  }

  assertNotExpired(quote) {
    if (this.expireIfOverdue(quote)) {
      db.save();
      throw new Error(`Báo giá đã hết hiệu lực từ ngày ${quote.validUntil} và được chuyển sang EXPIRED (BR-32).`);
    }
  }

  // ---------------------------------------------------------------------------
  // TÍNH TIỀN CÁC DÒNG BÁO GIÁ (BR-01 → BR-04, BR-06)
  // frozenPrices: Map<productId, {unitPrice, costPrice}> — đơn giá đã đóng băng cần giữ nguyên khi sửa
  // ---------------------------------------------------------------------------
  priceQuote(items, generalDiscountRate, quoteId, frozenPrices = new Map()) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Báo giá phải chứa ít nhất một sản phẩm/dịch vụ (BR-02).');
    }
    const discountRate = parseFloat(generalDiscountRate || 0);
    if (isNaN(discountRate) || discountRate < 0 || discountRate > 100) {
      throw new Error('Chiết khấu chung phải nằm trong khoảng 0–100% (BR-02).');
    }

    const baseDetailId = nextId(db.data.quoteDetails, 'detailId');
    let listTotal = 0;
    let subTotal = 0;
    let totalCost = 0;

    const details = items.map((item, index) => {
      const prod = db.data.products.find(p => p.productId === parseInt(item.productId));
      if (!prod) throw new Error(`Không tìm thấy sản phẩm có ID: ${item.productId}`);

      const qty = Number(item.quantity === undefined || item.quantity === '' ? 1 : item.quantity);
      if (!Number.isInteger(qty) || qty < 1) throw new Error(`Số lượng của "${prod.productName}" phải là số nguyên ≥ 1 (BR-02).`);

      const lineDiscountRate = parseFloat(item.lineDiscountRate || 0);
      if (isNaN(lineDiscountRate) || lineDiscountRate < 0 || lineDiscountRate > 100) {
        throw new Error(`Chiết khấu dòng của "${prod.productName}" phải nằm trong khoảng 0–100% (BR-02).`);
      }

      // BR-01: đóng băng giá bán & giá vốn hiện hành; BR-06: giữ giá đã đóng băng của sản phẩm đã có
      const frozen = frozenPrices.get(prod.productId);
      const snapshotUnitPrice = frozen ? frozen.unitPrice : parseFloat(prod.unitPrice);
      const snapshotCostPrice = frozen ? frozen.costPrice : parseFloat(prod.costPrice);
      const lineGross = snapshotUnitPrice * qty;
      const lineDiscountAmount = round(lineGross * lineDiscountRate / 100);
      const lineTotal = round(lineGross - lineDiscountAmount);

      listTotal += lineGross;
      subTotal += lineTotal;
      totalCost += snapshotCostPrice * qty;

      return {
        detailId: baseDetailId + index,
        quoteId,
        productId: prod.productId,
        productName: prod.productName,
        sku: prod.sku,
        unit: prod.unit,
        quantity: qty,
        snapshotUnitPrice,
        snapshotCostPrice,
        lineDiscountRate,
        lineDiscountAmount,
        lineTotal
      };
    });

    const discountAmount = round(subTotal * discountRate / 100);
    const netAmount = round(subTotal - discountAmount);               // BR-10
    const taxAmount = round(netAmount * VAT_RATE / 100);              // BR-03
    const grossProfit = round(netAmount - totalCost);

    return {
      details,
      totals: {
        listTotal: round(listTotal),
        subTotal,
        discountRate,
        discountAmount,
        netAmount,
        effectiveDiscountRate: listTotal > 0 ? round2(((listTotal - netAmount) / listTotal) * 100) : 0, // BR-11
        taxRate: VAT_RATE,
        taxAmount,
        finalAmount: netAmount + taxAmount,
        grossProfit,
        grossMarginRate: netAmount > 0 ? parseFloat(((grossProfit / netAmount) * 100).toFixed(1)) : 0
      }
    };
  }

  validityFromToday(validDays) {
    const days = parseInt(validDays) || 30;
    if (days < 1 || days > 365) throw new Error('Thời hạn hiệu lực phải từ 1 đến 365 ngày.');
    const d = new Date();
    d.setDate(d.getDate() + days);
    return { validDays: days, validUntil: d.toISOString().split('T')[0] };
  }

  // ---------------------------------------------------------------------------
  // 2. TẠO BÁO GIÁ MỚI VỚI CƠ CHẾ ĐÓNG BĂNG ĐƠN GIÁ (BR-01 → BR-04)
  // ---------------------------------------------------------------------------
  createQuote({ opportunityId, accountId, createdById, items, generalDiscountRate = 0, validDays = 30 }) {
    const opp = db.data.opportunities.find(o => o.opportunityId === parseInt(opportunityId));
    const acc = db.data.accounts.find(a => a.accountId === parseInt(accountId || (opp && opp.accountId)));
    const creator = db.data.users.find(u => u.userId === parseInt(createdById));

    if (!acc) throw new Error('Không tìm thấy thông tin khách hàng đối tác B2B.');
    if (opportunityId && !opp) throw new Error('Không tìm thấy cơ hội bán hàng.');
    if (opp && opp.accountId !== acc.accountId) {
      throw new Error(`Cơ hội "${opp.opportunityName}" không thuộc khách hàng ${acc.companyName} (BR-09).`);
    }
    if (!creator || !['SALES', 'MANAGER'].includes(creator.roleCode)) {
      throw new Error('Chỉ Nhân viên Kinh doanh hoặc Trưởng phòng Kinh doanh mới được lập báo giá (BR-08).');
    }

    const newQuoteId = nextId(db.data.quotes, 'quoteId');
    const quoteCode = `BG-${new Date().getFullYear()}-${String(newQuoteId).padStart(4, '0')}`;
    const { details: processedDetails, totals } = this.priceQuote(items, generalDiscountRate, newQuoteId);
    const validity = this.validityFromToday(validDays);

    const newQuote = {
      quoteId: newQuoteId,
      quoteCode,
      versionNumber: 1,
      parentQuoteId: null,
      opportunityId: opp ? opp.opportunityId : null,
      opportunityName: opp ? opp.opportunityName : 'Cơ hội bán hàng B2B trực tiếp',
      accountId: acc.accountId,
      companyName: acc.companyName,
      taxCode: acc.taxCode,
      tier: acc.tier,
      createdBy: creator ? creator.userId : 1,
      creatorName: creator ? creator.fullName : 'Sales Executive',
      ...totals,
      status: 'DRAFT',
      currentApprovalStep: 0,
      totalApprovalSteps: 0,
      approvalSteps: null,
      ...validity,
      rejectReason: null,
      revisionNotes: null,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };

    db.data.quotes.push(newQuote);
    processedDetails.forEach(d => db.data.quoteDetails.push(d));
    db.save();

    return { quote: newQuote, details: processedDetails };
  }

  // ---------------------------------------------------------------------------
  // 2b. SỬA BÁO GIÁ BẢN NHÁP (BR-05 → BR-07)
  //     Cho phép Sales điều chỉnh mặt hàng / số lượng / chiết khấu của V1 hoặc phiên bản V2, V3...
  // ---------------------------------------------------------------------------
  updateQuote(quoteId, currentUser, { items, generalDiscountRate = 0, validDays } = {}) {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');
    this.assertNotExpired(quote);
    if (quote.status !== 'DRAFT') {
      throw new Error(`Chỉ báo giá DRAFT mới được chỉnh sửa (Trạng thái hiện tại: ${quote.status}) (BR-05).`);
    }
    if (quote.createdBy !== currentUser.userId) {
      throw new Error('Chỉ người lập báo giá mới được chỉnh sửa (BR-05).');
    }

    const oldDetails = db.data.quoteDetails.filter(d => d.quoteId === quote.quoteId);
    const frozenPrices = new Map(oldDetails.map(d => [d.productId, { unitPrice: d.snapshotUnitPrice, costPrice: d.snapshotCostPrice }]));
    const { details, totals } = this.priceQuote(items, generalDiscountRate, quote.quoteId, frozenPrices);
    const validity = this.validityFromToday(validDays !== undefined ? validDays : quote.validDays);

    const before = { netAmount: quote.netAmount, effectiveDiscountRate: quote.effectiveDiscountRate, lines: oldDetails.length };

    db.data.quoteDetails = db.data.quoteDetails.filter(d => d.quoteId !== quote.quoteId);
    details.forEach(d => db.data.quoteDetails.push(d));
    Object.assign(quote, totals, validity, { updatedAt: nowIso() });

    const keptFrozen = details.filter(d => frozenPrices.has(d.productId)).length;
    this.appendLog(quote.quoteId, currentUser, 0, 'EDIT',
      `Chỉnh sửa bản nháp V${quote.versionNumber}: ${before.lines} → ${details.length} dòng; ` +
      `giá trị chưa VAT ${fmtVND(before.netAmount || 0)} → ${fmtVND(quote.netAmount)} đ; ` +
      `chiết khấu hiệu dụng ${before.effectiveDiscountRate ?? 0}% → ${quote.effectiveDiscountRate}%. ` +
      `Giữ đơn giá đóng băng cho ${keptFrozen} dòng (BR-06).`);

    db.save();
    return { quote, details };
  }

  // ---------------------------------------------------------------------------
  // 3. TRÌNH DUYỆT BÁO GIÁ (BR-30, BR-16)
  // ---------------------------------------------------------------------------
  submitQuote(quoteId, currentUser) {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');
    this.assertNotExpired(quote);
    if (quote.status !== 'DRAFT') throw new Error(`Chỉ có báo giá DRAFT mới được nộp duyệt (Trạng thái hiện tại: ${quote.status}).`);
    if (quote.createdBy !== currentUser.userId) {
      throw new Error('Chỉ người lập báo giá mới được nộp duyệt (BR-30).');
    }

    // BR-16: tính lộ trình duyệt MỘT LẦN và đóng băng vào báo giá
    quote.approvalSteps = null;
    const evaluation = this.freezeRoute(quote);
    const firstStep = evaluation.applicableSteps[0];

    quote.status = pendingStatusFor(firstStep.stepOrder);
    quote.currentApprovalStep = firstStep.stepOrder;
    quote.updatedAt = nowIso();

    this.appendLog(quote.quoteId, currentUser, 0, 'SUBMIT', `Nộp duyệt báo giá. ${evaluation.explanation}`);
    db.save();
    return { quote, evaluation };
  }

  // ---------------------------------------------------------------------------
  // KIỂM TRA THẨM QUYỀN DUYỆT (BR-20 → BR-23, BR-62)
  // ---------------------------------------------------------------------------
  checkApprovalPermission(quote, user) {
    if (!user) return { allowed: false, reason: 'Chưa đăng nhập.' };
    if (!PENDING_STATUSES.includes(quote.status)) {
      return { allowed: false, reason: `Báo giá không ở trạng thái chờ duyệt (Trạng thái hiện tại: ${quote.status}).` };
    }

    const route = this.getRoute(quote);
    const step = route.applicableSteps.find(s => s.stepOrder === quote.currentApprovalStep);
    if (!step) return { allowed: false, reason: `Không xác định được cấp duyệt ${quote.currentApprovalStep} trong lộ trình của báo giá.` };

    // BR-22: cấm tự duyệt
    if (quote.createdBy === user.userId) {
      return { allowed: false, step, reason: 'Người lập báo giá không được tự thẩm định báo giá của chính mình (BR-22).' };
    }

    // BR-23: một người không duyệt 2 cấp của cùng báo giá
    const alreadyApproved = db.data.approvalLogs.some(l =>
      l.quoteId === quote.quoteId && l.action === 'APPROVE' && l.approverId === user.userId);
    if (alreadyApproved) {
      return { allowed: false, step, reason: 'Bạn đã phê duyệt một cấp khác của báo giá này. Mỗi cấp phải do người khác nhau duyệt (BR-23).' };
    }

    // BR-20 / BR-21: đúng vai trò của cấp hiện tại (Director không có quyền ở cấp 1)
    if (user.roleId === step.requiredRoleId) {
      return { allowed: true, isDelegated: false, step };
    }

    // BR-60 → BR-62: ủy quyền hợp lệ từ người có vai trò yêu cầu
    const today = todayStr();
    const delegation = db.data.approvalDelegations.find(d => {
      if (d.delegateeId !== user.userId || !d.isActive) return false;
      if (today < d.startDate || today > d.endDate) return false;
      const delegator = db.data.users.find(u => u.userId === d.delegatorId);
      return delegator && delegator.roleId === step.requiredRoleId;
    });
    if (delegation) {
      const delegator = db.data.users.find(u => u.userId === delegation.delegatorId);
      return { allowed: true, isDelegated: true, delegatorName: delegator.fullName, step };
    }

    return {
      allowed: false,
      step,
      reason: `Bạn không có thẩm quyền ở cấp duyệt ${step.stepOrder}. Cấp này yêu cầu vai trò ${step.roleName} hoặc ủy quyền hợp lệ (BR-20, BR-21).`
    };
  }

  // ---------------------------------------------------------------------------
  // 4. XỬ LÝ PHÊ DUYỆT / TỪ CHỐI / YÊU CẦU SỬA
  // ---------------------------------------------------------------------------
  processApproval(quoteId, approverUser, action, comments = '') {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');
    this.assertNotExpired(quote);

    if (!['APPROVE', 'REJECT', 'REQUEST_REVISION'].includes(action)) {
      throw new Error(`Hành động không hợp lệ: ${action}`);
    }

    // Báo giá cũ (nộp trước khi có BR-16) chưa có lộ trình đóng băng → đóng băng ngay bây giờ
    const route = this.freezeRoute(quote);

    const perm = this.checkApprovalPermission(quote, approverUser);
    if (!perm.allowed) throw new Error(perm.reason);

    const currentStep = quote.currentApprovalStep;
    const note = (comments || '').trim();
    const actorSuffix = perm.isDelegated ? ` (duyệt thay theo ủy quyền của ${perm.delegatorName})` : '';
    const actor = { ...approverUser, fullName: approverUser.fullName + actorSuffix };

    if (action === 'APPROVE') {
      const idx = route.applicableSteps.findIndex(s => s.stepOrder === currentStep);
      const next = route.applicableSteps[idx + 1];
      if (next) {
        quote.status = pendingStatusFor(next.stepOrder);
        quote.currentApprovalStep = next.stepOrder;
      } else {
        quote.status = 'APPROVED';
        quote.currentApprovalStep = 0;
      }
      this.appendLog(quote.quoteId, actor, currentStep, 'APPROVE',
        note || (next
          ? `Phê duyệt Cấp ${currentStep}, chuyển tiếp ${next.roleName} duyệt Cấp ${next.stepOrder}.`
          : 'Phê duyệt cấp cuối — báo giá được phê duyệt chính thức.'));

    } else if (action === 'REJECT') {
      if (note.length < 5) {
        throw new Error('Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự) để phục vụ giải trình kiểm toán (BR-24).');
      }
      quote.status = 'REJECTED';
      quote.rejectReason = note;
      quote.currentApprovalStep = 0;
      this.appendLog(quote.quoteId, actor, currentStep, 'REJECT', `TỪ CHỐI BÁO GIÁ: ${note}`);

    } else {
      if (note.length < 5) {
        throw new Error('Vui lòng ghi rõ nội dung yêu cầu chỉnh sửa (tối thiểu 5 ký tự) (BR-24).');
      }
      quote.status = 'REVISION_REQUESTED';
      quote.revisionNotes = note;
      quote.currentApprovalStep = 0;
      this.appendLog(quote.quoteId, actor, currentStep, 'REQUEST_REVISION', `YÊU CẦU ĐIỀU CHỈNH: ${note}`);
    }

    quote.updatedAt = nowIso();
    db.save();
    return { quote, action, step: currentStep };
  }

  // ---------------------------------------------------------------------------
  // 5. QUẢN LÝ PHIÊN BẢN (BR-40 → BR-42)
  // ---------------------------------------------------------------------------
  createRevision(quoteId, currentUser) {
    const oldQuote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!oldQuote) throw new Error('Không tìm thấy báo giá cần điều chỉnh.');

    if (oldQuote.status !== 'REVISION_REQUESTED') {
      throw new Error(`Chỉ báo giá bị yêu cầu chỉnh sửa (REVISION_REQUESTED) mới được sinh phiên bản mới (Trạng thái hiện tại: ${oldQuote.status}) (BR-40).`);
    }
    if (oldQuote.createdBy !== currentUser.userId) {
      throw new Error('Chỉ người lập báo giá mới được tạo phiên bản điều chỉnh (BR-40).');
    }

    const oldDetails = db.data.quoteDetails.filter(d => d.quoteId === oldQuote.quoteId);

    oldQuote.status = 'REVISED';
    oldQuote.updatedAt = nowIso();

    const newQuoteId = nextId(db.data.quotes, 'quoteId');
    const newVersion = oldQuote.versionNumber + 1;
    const validity = this.validityFromToday(oldQuote.validDays || 30); // BR-42

    const newQuote = {
      ...JSON.parse(JSON.stringify(oldQuote)),
      quoteId: newQuoteId,
      versionNumber: newVersion,
      parentQuoteId: oldQuote.quoteId,
      status: 'DRAFT',
      currentApprovalStep: 0,
      totalApprovalSteps: 0,
      approvalSteps: null,
      ruleInputs: null,
      triggeredRules: null,
      routingExplanation: null,
      ...validity,
      rejectReason: null,
      revisionNotes: null,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    db.data.quotes.push(newQuote);

    const baseDetailId = nextId(db.data.quoteDetails, 'detailId');
    oldDetails.forEach((d, idx) => {
      db.data.quoteDetails.push({ ...JSON.parse(JSON.stringify(d)), detailId: baseDetailId + idx, quoteId: newQuoteId });
    });

    this.appendLog(newQuoteId, currentUser, 0, 'CREATE_REVISION',
      `Khởi tạo phiên bản điều chỉnh V${newVersion} từ bản V${oldQuote.versionNumber} (#${oldQuote.quoteId}).`);
    this.appendLog(oldQuote.quoteId, currentUser, 0, 'CREATE_REVISION',
      `Bản V${oldQuote.versionNumber} được thay thế bởi V${newVersion} (#${newQuoteId}) → REVISED.`);

    db.save();
    return { newQuote, oldQuote };
  }

  // ---------------------------------------------------------------------------
  // 6. SINH HỢP ĐỒNG B2B (BR-50 → BR-52)
  // ---------------------------------------------------------------------------
  generateContract(quoteId, signerUser, paymentTerms = 'Thanh toán làm 03 đợt: Đợt 1 đặt cọc 30%, Đợt 2 nghiệm thu 50%, Đợt 3 quyết toán 20%') {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');

    if (signerUser.roleCode !== 'DIRECTOR') {
      throw new Error('Chỉ Giám đốc / Kế toán trưởng mới được sinh và ký hợp đồng (BR-51).');
    }

    const existingContract = db.data.contracts.find(c => c.quoteId === quote.quoteId);
    if (existingContract) return existingContract; // BR-50: quan hệ 1–1

    this.assertNotExpired(quote);
    if (quote.status !== 'APPROVED') {
      throw new Error(`Chỉ có báo giá đã được phê duyệt (APPROVED) mới được chuyển thành Hợp đồng (Trạng thái hiện tại: ${quote.status}) (BR-50).`);
    }

    const newContract = {
      contractId: nextId(db.data.contracts, 'contractId'),
      contractCode: `HD-${quote.quoteCode.replace('BG-', '')}${quote.versionNumber > 1 ? `-V${quote.versionNumber}` : ''}`,
      quoteId: quote.quoteId,
      quoteCode: quote.quoteCode,
      versionNumber: quote.versionNumber,
      companyName: quote.companyName,
      taxCode: quote.taxCode,
      signerId: signerUser.userId,
      signerName: signerUser.fullName,
      signerRole: signerUser.roleCode,
      signedDate: todayStr(),
      effectiveDate: todayStr(),
      totalContractValue: quote.finalAmount, // BR-52
      paymentTerms,
      status: 'SIGNED',
      createdAt: nowIso()
    };

    quote.status = 'CONTRACT_GENERATED';
    quote.updatedAt = nowIso();
    db.data.contracts.push(newContract);
    this.appendLog(quote.quoteId, signerUser, 0, 'CONTRACT', `Sinh và ký hợp đồng ${newContract.contractCode}.`);
    db.save();

    return newContract;
  }
}

module.exports = new ApprovalEngine();
