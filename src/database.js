// ==============================================================================
// B2B-SAMS DATABASE LAYER (STANDALONE 3NF RELATIONAL STORE)
// Hệ cơ sở dữ liệu quan hệ mô phỏng 12 bảng 3NF với khả năng lưu vết & Transaction
// ==============================================================================

const fs = require('fs');
const path = require('path');

// Cho phép bộ kiểm thử dùng file dữ liệu riêng, không đụng vào dữ liệu demo
const DATA_FILE = process.env.B2B_SAMS_DB_FILE || path.join(__dirname, '../database/store.json');

// Dữ liệu hạt giống mặc định (Seed Data)
const initialData = {
  roles: [
    { roleId: 1, roleCode: 'SALES', roleName: 'Sales Executive', description: 'Nhân viên Kinh doanh' },
    { roleId: 2, roleCode: 'MANAGER', roleName: 'Sales Manager', description: 'Trưởng phòng Kinh doanh' },
    { roleId: 3, roleCode: 'DIRECTOR', roleName: 'Director / Finance', description: 'Giám đốc / Kế toán trưởng' },
    { roleId: 4, roleCode: 'ADMIN', roleName: 'System Administrator', description: 'Quản trị hệ thống' }
  ],
  departments: [
    { departmentId: 1, departmentName: 'Phòng Kinh doanh B2B 01' },
    { departmentId: 2, departmentName: 'Phòng Kinh doanh B2B Enterprise' },
    { departmentId: 3, departmentName: 'Ban Giám đốc & Tài chính' }
  ],
  users: [
    { userId: 1, fullName: 'Ngô Công Tuấn Anh', email: 'tuananh.sales@b2b.vn', roleId: 1, departmentId: 1, roleCode: 'SALES', phone: '0981234567' },
    { userId: 2, fullName: 'Lê Minh Hoàng', email: 'hoang.sales@b2b.vn', roleId: 1, departmentId: 1, roleCode: 'SALES', phone: '0987654321' },
    { userId: 3, fullName: 'Trần Thị Bích Ngọc', email: 'ngoc.manager@b2b.vn', roleId: 2, departmentId: 1, roleCode: 'MANAGER', phone: '0912345678' },
    { userId: 4, fullName: 'TS. Trần Vĩnh Đức', email: 'duc.director@b2b.vn', roleId: 3, departmentId: 3, roleCode: 'DIRECTOR', phone: '0903456789' },
    { userId: 5, fullName: 'Quản Trị Viên Hệ Thống', email: 'admin@b2b.vn', roleId: 4, departmentId: 3, roleCode: 'ADMIN', phone: '0999999999' }
  ],
  accounts: [
    { accountId: 1, companyName: 'Công ty Cổ phần Viễn thông FPT', taxCode: '0101778163', industry: 'Viễn thông & CNTT', address: 'Tòa nhà FPT, Cầu Giấy, Hà Nội', ownerId: 1, tier: 'PLATINUM' },
    { accountId: 2, companyName: 'Tập đoàn Vingroup - VinFast', taxCode: '0108922119', industry: 'Sản xuất Ô tô & Xe điện', address: 'Vinhomes Riverside, Long Biên, Hà Nội', ownerId: 1, tier: 'PLATINUM' },
    { accountId: 3, companyName: 'Công ty TNHH Giải pháp Phần mềm MISA', taxCode: '0102123456', industry: 'Phần mềm Quản trị', address: 'Tòa nhà Technosoft, Cầu Giấy, Hà Nội', ownerId: 1, tier: 'GOLD' },
    { accountId: 4, companyName: 'Tổng Công ty Bưu chính Viettel Post', taxCode: '0104045678', industry: 'Logistics', address: 'Tòa nhà Viettel, Yên Hòa, Hà Nội', ownerId: 2, tier: 'GOLD' }
  ],
  contacts: [
    { contactId: 1, accountId: 1, fullName: 'Nguyễn Văn Hùng', position: 'Giám đốc Mua sắm (Procurement Director)', email: 'hung.nv@fpt.com.vn', phone: '0912334455', isPrimary: true },
    { contactId: 2, accountId: 2, fullName: 'Đặng Quốc Huy', position: 'Giám đốc Chuyển đổi số', email: 'huy.dq@vinfast.vn', phone: '0988776655', isPrimary: true },
    { contactId: 3, accountId: 3, fullName: 'Phạm Thu Hà', position: 'Trưởng phòng Mua hàng', email: 'hapham@misa.com.vn', phone: '0977889900', isPrimary: true }
  ],
  products: [
    { productId: 1, sku: 'SRV-CLOUD-01', productName: 'Máy chủ Đám mây Cloud Dedicated 32 vCPU / 64GB RAM', unitPrice: 18500000, costPrice: 11000000, unit: 'Tháng', category: 'Hạ tầng Cloud', isActive: true },
    { productId: 2, sku: 'SEC-SOC-01', productName: 'Dịch vụ Giám sát An toàn Thông tin SOC 24/7 Enterprise', unitPrice: 45000000, costPrice: 25000000, unit: 'Tháng', category: 'An toàn Thông tin', isActive: true },
    { productId: 3, sku: 'ERP-LIC-50', productName: 'Bản quyền Phần mềm ERP B2B (Gói 50 Named Users)', unitPrice: 120000000, costPrice: 50000000, unit: 'Gói/Năm', category: 'Phần mềm Doanh nghiệp', isActive: true },
    { productId: 4, sku: 'CRM-CUSTOM-01', productName: 'Gói Triển khai & Tùy biến Hệ thống CRM B2B chuyên sâu', unitPrice: 85000000, costPrice: 40000000, unit: 'Hợp đồng', category: 'Dịch vụ Triển khai', isActive: true },
    { productId: 5, sku: 'CONSULT-IT-HR', productName: 'Dịch vụ Tư vấn Chuyển đổi số (Man-Month Senior Architect)', unitPrice: 35000000, costPrice: 20000000, unit: 'Tháng', category: 'Tư vấn Chuyên gia', isActive: true }
  ],
  opportunities: [
    { opportunityId: 1, accountId: 1, ownerId: 1, opportunityName: 'Nâng cấp Hạ tầng Cloud Dedicated FPT Telecom 2026', stage: 'QUOTING', estimatedValue: 120000000, expectedCloseDate: '2026-11-30' },
    { opportunityId: 2, accountId: 2, ownerId: 1, opportunityName: 'Gói Giám sát SOC 24/7 Nhà máy VinFast Hải Phòng', stage: 'NEGOTIATION', estimatedValue: 270000000, expectedCloseDate: '2026-12-15' },
    { opportunityId: 3, accountId: 3, ownerId: 1, opportunityName: 'Triển khai Module CRM Tùy biến MISA', stage: 'PROSPECT', estimatedValue: 85000000, expectedCloseDate: '2026-12-31' }
  ],
  // Ma trận luật phê duyệt cấu hình động (Approval Rules Matrix) — xem docs/01_LUAT_NGHIEP_VU.md mục 2.2
  // Ngữ nghĩa (BR-12, BR-13): mỗi dòng = điều kiện VÀ trên khoảng [min, max); các dòng nối nhau bằng HOẶC;
  // max = null nghĩa là không giới hạn. Giá trị so với NetAmount (chưa VAT), chiết khấu so với EffDisc.
  rulesVersion: 2,
  approvalRules: [
    {
      ruleId: 1,
      ruleName: 'R1 - Mọi báo giá phải qua Trưởng phòng KD thẩm định',
      minAmount: 0,
      maxAmount: null,
      minDiscountRate: 0,
      maxDiscountRate: null,
      stepOrder: 1,
      requiredRoleId: 2, // MANAGER
      roleName: 'Sales Manager',
      description: 'Cấp 1 áp dụng cho mọi báo giá',
      isActive: true
    },
    {
      ruleId: 2,
      ruleName: 'R2 - Đơn hàng giá trị lớn (≥ 50 triệu, chưa VAT)',
      minAmount: 50000000,
      maxAmount: null,
      minDiscountRate: 0,
      maxDiscountRate: null,
      stepOrder: 2,
      requiredRoleId: 3, // DIRECTOR
      roleName: 'Director / Finance',
      description: 'Kích hoạt Cấp 2 khi giá trị sau chiết khấu, chưa VAT ≥ 50.000.000 đ',
      isActive: true
    },
    {
      ruleId: 3,
      ruleName: 'R3 - Chiết khấu sâu (chiết khấu hiệu dụng ≥ 10%)',
      minAmount: 0,
      maxAmount: null,
      minDiscountRate: 10,
      maxDiscountRate: null,
      stepOrder: 2,
      requiredRoleId: 3, // DIRECTOR
      roleName: 'Director / Finance',
      description: 'Kích hoạt Cấp 2 khi chiết khấu hiệu dụng tổng ≥ 10%',
      isActive: true
    }
  ],
  quotes: [],
  quoteDetails: [],
  approvalLogs: [],
  contracts: [],
  approvalDelegations: []
};

class Database {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return this.migrate(JSON.parse(raw));
      }
    } catch (err) {
      console.warn('Could not read existing store.json, re-initializing seed data:', err.message);
    }
    this.save(initialData);
    return JSON.parse(JSON.stringify(initialData));
  }

  // Nâng cấp store.json cũ lên ma trận luật phiên bản 2 (logic HOẶC, khoảng nửa mở).
  // Báo giá đang chờ duyệt từ trước sẽ được đóng băng lộ trình theo luật mới ở lần duyệt kế tiếp.
  migrate(data) {
    if (data.rulesVersion !== initialData.rulesVersion) {
      data.approvalRules = JSON.parse(JSON.stringify(initialData.approvalRules));
      data.rulesVersion = initialData.rulesVersion;
      console.log('ℹ️  Đã nâng cấp ma trận luật duyệt lên phiên bản', data.rulesVersion);
      this.save(data);
    }
    return data;
  }

  save(dataToSave = this.data) {
    try {
      const dir = path.dirname(DATA_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(dataToSave, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to save store.json:', err);
    }
  }

  reset() {
    this.data = JSON.parse(JSON.stringify(initialData));
    this.save();
    return this.data;
  }
}

const dbInstance = new Database();
module.exports = dbInstance;
