// ==============================================================================
// APPROVAL ENGINE & QUOTE SERVICE (B2B-SAMS)
// Xử lý Phân luồng duyệt theo Luật động, Đóng băng giá, Quản lý phiên bản & Audit Log
// ==============================================================================

const db = require('../database');

class ApprovalEngine {
  // 1. ĐÁNH GIÁ MA TRẬN LUẬT PHÊ DUYỆT ĐỘNG (DYNAMIC RULES EVALUATION)
  evaluateRules(totalAmount, discountRate) {
    const rules = db.data.approvalRules.filter(r => r.isActive).sort((a, b) => a.stepOrder - b.stepOrder);
    const applicableSteps = [];
    const triggeredRules = [];

    // Kiểm tra từng luật
    for (const rule of rules) {
      const matchAmount = totalAmount >= rule.minAmount && totalAmount <= rule.maxAmount;
      const matchDiscount = discountRate >= rule.minDiscountRate && discountRate <= rule.maxDiscountRate;

      // Với luật cấp 1 và cấp 2:
      if (matchAmount && matchDiscount) {
        if (!applicableSteps.some(s => s.stepOrder === rule.stepOrder)) {
          applicableSteps.push({
            stepOrder: rule.stepOrder,
            requiredRoleId: rule.requiredRoleId,
            roleName: rule.roleName,
            ruleId: rule.ruleId,
            ruleName: rule.ruleName
          });
          triggeredRules.push(rule.ruleName);
        }
      }
    }

    // Nếu không khớp luật cụ thể nào, mặc định áp dụng 2 cấp duyệt an toàn
    if (applicableSteps.length === 0) {
      applicableSteps.push(
        { stepOrder: 1, requiredRoleId: 2, roleName: 'Sales Manager', ruleName: 'Mặc định Cấp 1' },
        { stepOrder: 2, requiredRoleId: 3, roleName: 'Director / Finance', ruleName: 'Mặc định Cấp 2' }
      );
    }

    // Sắp xếp lại theo thứ tự bước
    applicableSteps.sort((a, b) => a.stepOrder - b.stepOrder);

    const isMultiLevel = applicableSteps.length > 1;
    let explanation = '';
    if (isMultiLevel) {
      explanation = `Báo giá có giá trị lớn (${totalAmount.toLocaleString('vi-VN')} đ) hoặc chiết khấu cao (${discountRate}%). Kích hoạt quy trình duyệt 2 CẤP TUẦN TỰ: Trưởng phòng KD thẩm định -> Giám đốc phê duyệt chốt.`;
    } else {
      explanation = `Báo giá nằm trong hạn mức tiêu chuẩn (< 50 triệu và chiết khấu < 10%). Chỉ cần 1 CẤP DUYỆT bởi Trưởng phòng Kinh doanh.`;
    }

    return {
      applicableSteps,
      totalSteps: applicableSteps.length,
      isMultiLevel,
      triggeredRules,
      explanation
    };
  }

  // 2. TẠO BÁO GIÁ MỚI VỚI CƠ CHẾ ĐÓNG BĂNG ĐƠN GIÁ (PRICE FREEZING)
  createQuote({ opportunityId, accountId, createdById, items, generalDiscountRate = 0, validDays = 30 }) {
    const opp = db.data.opportunities.find(o => o.opportunityId === parseInt(opportunityId));
    const acc = db.data.accounts.find(a => a.accountId === parseInt(accountId || (opp && opp.accountId)));
    const creator = db.data.users.find(u => u.userId === parseInt(createdById));

    if (!acc) throw new Error('Không tìm thấy thông tin khách hàng đối tác B2B.');
    if (!items || items.length === 0) throw new Error('Báo giá phải chứa ít nhất một sản phẩm/dịch vụ.');

    const newQuoteId = db.data.quotes.length > 0 ? Math.max(...db.data.quotes.map(q => q.quoteId)) + 1 : 1;
    const quoteCode = `BG-${new Date().getFullYear()}-${String(newQuoteId).padStart(4, '0')}`;

    let subTotal = 0;
    let totalCost = 0;
    const processedDetails = [];

    // Xử lý đóng băng đơn giá (Price Freezing) cho từng sản phẩm
    items.forEach((item, index) => {
      const prod = db.data.products.find(p => p.productId === parseInt(item.productId));
      if (!prod) throw new Error(`Không tìm thấy sản phẩm có ID: ${item.productId}`);

      const qty = parseInt(item.quantity) || 1;
      const snapshotUnitPrice = parseFloat(prod.unitPrice); // ĐÓNG BĂNG GIÁ BÁN
      const snapshotCostPrice = parseFloat(prod.costPrice); // ĐÓNG BĂNG GIÁ VỐN
      const lineDiscountRate = parseFloat(item.lineDiscountRate || 0);

      const lineDiscountAmount = snapshotUnitPrice * (lineDiscountRate / 100) * qty;
      const lineTotal = (snapshotUnitPrice * qty) - lineDiscountAmount;

      subTotal += lineTotal;
      totalCost += snapshotCostPrice * qty;

      const detailId = db.data.quoteDetails.length > 0 ? Math.max(...db.data.quoteDetails.map(d => d.detailId)) + index + 1 : index + 1;
      processedDetails.push({
        detailId,
        quoteId: newQuoteId,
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
      });
    });

    const discountRate = parseFloat(generalDiscountRate || 0);
    const discountAmount = subTotal * (discountRate / 100);
    const afterDiscount = subTotal - discountAmount;
    const taxRate = 10; // VAT 10%
    const taxAmount = afterDiscount * (taxRate / 100);
    const finalAmount = afterDiscount + taxAmount;

    // Tính Gross Margin (%)
    const grossProfit = afterDiscount - totalCost;
    const grossMarginRate = afterDiscount > 0 ? ((grossProfit / afterDiscount) * 100).toFixed(1) : 0;

    const validUntilDate = new Date();
    validUntilDate.setDate(validUntilDate.getDate() + (parseInt(validDays) || 30));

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
      subTotal,
      discountRate,
      discountAmount,
      taxRate,
      taxAmount,
      finalAmount,
      grossProfit,
      grossMarginRate: parseFloat(grossMarginRate),
      status: 'DRAFT',
      currentApprovalStep: 0,
      totalApprovalSteps: 0,
      validUntil: validUntilDate.toISOString().split('T')[0],
      rejectReason: null,
      revisionNotes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Lưu vào database
    db.data.quotes.push(newQuote);
    processedDetails.forEach(d => db.data.quoteDetails.push(d));
    db.save();

    return { quote: newQuote, details: processedDetails };
  }

  // 3. TRÌNH DUYỆT BÁO GIÁ (SUBMIT FOR APPROVAL)
  submitQuote(quoteId, currentUser) {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');
    if (quote.status !== 'DRAFT') throw new Error(`Chỉ có báo giá DRAFT mới được nộp duyệt (Trạng thái hiện tại: ${quote.status}).`);

    // Đánh giá luật
    const evaluation = this.evaluateRules(quote.finalAmount, quote.discountRate);
    quote.status = 'PENDING_L1';
    quote.currentApprovalStep = 1;
    quote.totalApprovalSteps = evaluation.totalSteps;
    quote.updatedAt = new Date().toISOString();

    // Ghi nhật ký kiểm toán (Audit Log)
    const logId = db.data.approvalLogs.length > 0 ? Math.max(...db.data.approvalLogs.map(l => l.logId)) + 1 : 1;
    db.data.approvalLogs.push({
      logId,
      quoteId: quote.quoteId,
      approverId: currentUser.userId,
      approverName: currentUser.fullName,
      approverRole: currentUser.roleCode,
      stepNumber: 0,
      action: 'SUBMIT',
      comments: `Sales nộp duyệt báo giá. ${evaluation.explanation}`,
      actionDate: new Date().toISOString()
    });

    db.save();
    return { quote, evaluation };
  }

  // 4. XỬ LÝ PHÊ DUYỆT / TỪ CHỐI / YÊU CẦU SỬA (APPROVE / REJECT / REQUEST_REVISION)
  processApproval(quoteId, approverUser, action, comments = '') {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');

    // Kiểm tra trạng thái hiện tại
    if (!['PENDING_L1', 'PENDING_L2'].includes(quote.status)) {
      throw new Error(`Báo giá không ở trạng thái chờ duyệt (Trạng thái hiện tại: ${quote.status}).`);
    }

    const currentStep = quote.currentApprovalStep; // 1 hoặc 2
    const evaluation = this.evaluateRules(quote.finalAmount, quote.discountRate);
    const requiredStepInfo = evaluation.applicableSteps.find(s => s.stepOrder === currentStep);

    // Kiểm tra quyền hạn (Role check hoặc Delegation check)
    let hasPermission = approverUser.roleId === requiredStepInfo.requiredRoleId;
    let isDelegated = false;

    // Kiểm tra ủy quyền nếu người duyệt không khớp Role
    if (!hasPermission) {
      const today = new Date().toISOString().split('T')[0];
      const activeDelegation = db.data.approvalDelegations.find(d => 
        d.delegateeId === approverUser.userId &&
        d.isActive &&
        today >= d.startDate &&
        today <= d.endDate
      );
      if (activeDelegation) {
        const delegator = db.data.users.find(u => u.userId === activeDelegation.delegatorId);
        if (delegator && delegator.roleId === requiredStepInfo.requiredRoleId) {
          hasPermission = true;
          isDelegated = true;
        }
      }
    }

    // Ngoại lệ: Giám đốc (Director) có quyền duyệt vượt cấp hoặc duyệt thay Manager
    if (approverUser.roleCode === 'DIRECTOR') {
      hasPermission = true;
    }

    if (!hasPermission) {
      throw new Error(`Bạn không có quyền thực hiện bước duyệt ${currentStep} (${requiredStepInfo.roleName}).`);
    }

    const logId = db.data.approvalLogs.length > 0 ? Math.max(...db.data.approvalLogs.map(l => l.logId)) + 1 : 1;
    const delegationNotice = isDelegated ? ' (Được ủy quyền duyệt thay)' : '';

    if (action === 'APPROVE') {
      // Nếu là bước cuối cùng hoặc chỉ có 1 bước:
      if (currentStep >= evaluation.totalSteps || approverUser.roleCode === 'DIRECTOR') {
        quote.status = 'APPROVED';
        quote.currentApprovalStep = 0;
      } else {
        // Chuyển sang cấp 2 (PENDING_L2)
        quote.status = 'PENDING_L2';
        quote.currentApprovalStep = 2;
      }

      db.data.approvalLogs.push({
        logId,
        quoteId: quote.quoteId,
        approverId: approverUser.userId,
        approverName: approverUser.fullName + delegationNotice,
        approverRole: approverUser.roleCode,
        stepNumber: currentStep,
        action: 'APPROVE',
        comments: comments || (quote.status === 'APPROVED' ? 'Phê duyệt chính thức toàn bộ báo giá.' : 'Phê duyệt Cấp 1, chuyển tiếp Giám đốc duyệt Cấp 2.'),
        actionDate: new Date().toISOString()
      });

    } else if (action === 'REJECT') {
      if (!comments || comments.trim().length < 5) {
        throw new Error('Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự) để phục vụ giải trình kiểm toán.');
      }
      quote.status = 'REJECTED';
      quote.rejectReason = comments.trim();
      quote.currentApprovalStep = 0;

      db.data.approvalLogs.push({
        logId,
        quoteId: quote.quoteId,
        approverId: approverUser.userId,
        approverName: approverUser.fullName + delegationNotice,
        approverRole: approverUser.roleCode,
        stepNumber: currentStep,
        action: 'REJECT',
        comments: `TỪ CHỐI BÁO GIÁ: ${comments.trim()}`,
        actionDate: new Date().toISOString()
      });

    } else if (action === 'REQUEST_REVISION') {
      if (!comments || comments.trim().length < 5) {
        throw new Error('Vui lòng ghi rõ nội dung yêu cầu chỉnh sửa (sản phẩm, tỷ lệ chiết khấu, giá...)');
      }
      quote.status = 'REVISION_REQUESTED';
      quote.revisionNotes = comments.trim();
      quote.currentApprovalStep = 0;

      db.data.approvalLogs.push({
        logId,
        quoteId: quote.quoteId,
        approverId: approverUser.userId,
        approverName: approverUser.fullName + delegationNotice,
        approverRole: approverUser.roleCode,
        stepNumber: currentStep,
        action: 'REQUEST_REVISION',
        comments: `YÊU CẦU ĐIỀU CHỈNH: ${comments.trim()}`,
        actionDate: new Date().toISOString()
      });

    } else {
      throw new Error(`Hành động không hợp lệ: ${action}`);
    }

    quote.updatedAt = new Date().toISOString();
    db.save();

    return { quote, action, step: currentStep };
  }

  // 5. CƠ CHẾ QUẢN LÝ PHIÊN BẢN (QUOTE REVISION / VERSIONING)
  createRevision(quoteId, currentUser) {
    const oldQuote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!oldQuote) throw new Error('Không tìm thấy báo giá cần điều chỉnh.');

    if (!['REVISION_REQUESTED', 'DRAFT'].includes(oldQuote.status)) {
      throw new Error(`Chỉ có báo giá bị yêu cầu sửa hoặc bản nháp mới được sinh phiên bản mới (Trạng thái hiện tại: ${oldQuote.status}).`);
    }

    const oldDetails = db.data.quoteDetails.filter(d => d.quoteId === oldQuote.quoteId);

    // Đánh dấu bản cũ là REVISED (lưu trữ lịch sử)
    oldQuote.status = 'REVISED';
    oldQuote.updatedAt = new Date().toISOString();

    // Tạo bản mới
    const newQuoteId = Math.max(...db.data.quotes.map(q => q.quoteId)) + 1;
    const newVersion = oldQuote.versionNumber + 1;

    const newQuote = {
      ...JSON.parse(JSON.stringify(oldQuote)),
      quoteId: newQuoteId,
      versionNumber: newVersion,
      parentQuoteId: oldQuote.quoteId,
      status: 'DRAFT',
      currentApprovalStep: 0,
      totalApprovalSteps: 0,
      rejectReason: null,
      revisionNotes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.data.quotes.push(newQuote);

    // Sao chép chi tiết mặt hàng sang bản mới
    oldDetails.forEach((d, idx) => {
      const newDetailId = Math.max(...db.data.quoteDetails.map(item => item.detailId)) + idx + 1;
      db.data.quoteDetails.push({
        ...JSON.parse(JSON.stringify(d)),
        detailId: newDetailId,
        quoteId: newQuoteId
      });
    });

    // Ghi nhật ký
    const logId = db.data.approvalLogs.length > 0 ? Math.max(...db.data.approvalLogs.map(l => l.logId)) + 1 : 1;
    db.data.approvalLogs.push({
      logId,
      quoteId: newQuoteId,
      approverId: currentUser.userId,
      approverName: currentUser.fullName,
      approverRole: currentUser.roleCode,
      stepNumber: 0,
      action: 'SUBMIT',
      comments: `Khởi tạo phiên bản điều chỉnh V${newVersion} từ bản V${oldQuote.versionNumber}.`,
      actionDate: new Date().toISOString()
    });

    db.save();
    return { newQuote, oldQuote };
  }

  // 6. SINH HỢP ĐỒNG B2B CHÍNH THỨC (CONTRACT GENERATION)
  generateContract(quoteId, signerUser, paymentTerms = 'Thanh toán làm 03 đợt: Đợt 1 đặt cọc 30%, Đợt 2 nghiệm thu 50%, Đợt 3 quyết toán 20%') {
    const quote = db.data.quotes.find(q => q.quoteId === parseInt(quoteId));
    if (!quote) throw new Error('Không tìm thấy báo giá.');
    if (quote.status !== 'APPROVED') {
      throw new Error(`Chỉ có báo giá đã được phê duyệt 100% (APPROVED) mới được chuyển thành Hợp đồng (Trạng thái hiện tại: ${quote.status}).`);
    }

    // Kiểm tra xem đã có hợp đồng cho quote này chưa
    const existingContract = db.data.contracts.find(c => c.quoteId === quote.quoteId);
    if (existingContract) return existingContract;

    const contractId = db.data.contracts.length > 0 ? Math.max(...db.data.contracts.map(c => c.contractId)) + 1 : 1;
    const contractCode = `HD-${quote.quoteCode.replace('BG-', '')}`;

    const newContract = {
      contractId,
      contractCode,
      quoteId: quote.quoteId,
      quoteCode: quote.quoteCode,
      versionNumber: quote.versionNumber,
      companyName: quote.companyName,
      taxCode: quote.taxCode,
      signerId: signerUser.userId,
      signerName: signerUser.fullName,
      signerRole: signerUser.roleCode,
      signedDate: new Date().toISOString().split('T')[0],
      effectiveDate: new Date().toISOString().split('T')[0],
      totalContractValue: quote.finalAmount,
      paymentTerms,
      status: 'SIGNED',
      createdAt: new Date().toISOString()
    };

    quote.status = 'CONTRACT_GENERATED';
    quote.updatedAt = new Date().toISOString();

    db.data.contracts.push(newContract);
    db.save();

    return newContract;
  }
}

const engine = new ApprovalEngine();
module.exports = engine;
