-- ==============================================================================
-- DỰ LIỆU MẪU BAN ĐẦU (SEED DATA) CHO B2B-SAMS
-- ==============================================================================

-- 1. ROLES
INSERT INTO Roles (RoleID, RoleCode, RoleName, Description) VALUES
(1, 'SALES', N'Sales Executive', N'Nhân viên Kinh doanh - Quản lý khách hàng của mình, tạo báo giá và cơ hội'),
(2, 'MANAGER', N'Sales Manager', N'Trưởng phòng Kinh doanh - Phê duyệt báo giá cấp 1, quản lý toàn team'),
(3, 'DIRECTOR', N'Director / Finance', N'Ban Giám đốc & Kế toán trưởng - Phê duyệt báo giá cấp 2 và ký hợp đồng'),
(4, 'ADMIN', N'System Administrator', N'Quản trị hệ thống - Cấu hình bảng giá và ma trận luật duyệt');

-- 2. DEPARTMENTS
INSERT INTO Departments (DepartmentID, DepartmentName, Description) VALUES
(1, N'Phòng Kinh doanh B2B 01', N'Phụ trách khối Doanh nghiệp Vừa và Nhỏ (SME)'),
(2, N'Phòng Kinh doanh B2B Enterprise', N'Phụ trách khối Khách hàng Tập đoàn lớn'),
(3, N'Ban Giám đốc & Tài chính', N'Khối Điều hành và Quản lý Tài chính');

-- 3. USERS
INSERT INTO Users (UserID, FullName, Email, PasswordHash, RoleID, DepartmentID, Phone) VALUES
(1, N'Ngô Công Tuấn Anh', 'tuananh.sales@b2b.vn', 'hash_pass123', 1, 1, '0981234567'),
(2, N'Lê Minh Hoàng', 'hoang.sales@b2b.vn', 'hash_pass123', 1, 1, '0987654321'),
(3, N'Trần Thị Bích Ngọc', 'ngoc.manager@b2b.vn', 'hash_pass123', 2, 1, '0912345678'),
(4, N'TS. Trần Vĩnh Đức', 'duc.director@b2b.vn', 'hash_pass123', 3, 3, '0903456789'),
(5, N'Quản Trị Viên Hệ Thống', 'admin@b2b.vn', 'hash_pass123', 4, 3, '0999999999');

-- 4. ACCOUNTS (Khách hàng doanh nghiệp B2B)
INSERT INTO Accounts (AccountID, CompanyName, TaxCode, Industry, Address, OwnerID, Tier) VALUES
(1, N'Công ty Cổ phần Công nghệ FPT Telecom', '0101778163', N'Viễn thông & CNTT', N'Tòa nhà FPT, Cầu Giấy, Hà Nội', 1, 'PLATINUM'),
(2, N'Tập đoàn Vingroup - Chi nhánh VinFast', '0108922119', N'Sản xuất Ô tô & Xe điện', N'Khu đô thị Vinhomes Riverside, Long Biên, Hà Nội', 1, 'PLATINUM'),
(3, N'Công ty TNHH Giải pháp Phần mềm Misa', '0102123456', N'Phần mềm Kế toán & Quản trị', N'Tầng 9, Tòa nhà Technosoft, Cầu Giấy, Hà Nội', 1, 'GOLD'),
(4, N'Công ty Cổ phần Logistics Viettel Post', '0104045678', N'Vận tải & Chuyển phát', N'Tòa nhà Viettel, Yên Hòa, Cầu Giấy, Hà Nội', 2, 'GOLD'),
(5, N'Tập đoàn Dệt may Phong Phú', '0300456789', N'Dệt may & Xuất khẩu', N'Tăng Nhơn Phú B, TP. Thủ Đức, TP. HCM', 2, 'SILVER');

-- 5. CONTACTS
INSERT INTO Contacts (ContactID, AccountID, FullName, Position, Email, Phone, IsPrimary) VALUES
(1, 1, N'Nguyễn Văn Hùng', N'Giám đốc Mua sắm (Procurement Director)', 'hung.nv@fpt.com.vn', '0912334455', TRUE),
(2, 1, N'Vũ Phương Thảo', N'Trưởng ban CNTT', 'thaovp@fpt.com.vn', '0912334456', FALSE),
(3, 2, N'Đặng Quốc Huy', N'Giám đốc Dự án Chuyển đổi số', 'huy.dq@vinfast.vn', '0988776655', TRUE),
(4, 3, N'Phạm Thu Hà', N'Trưởng phòng Mua hàng', 'hapham@misa.com.vn', '0977889900', TRUE),
(5, 4, N'Nguyễn Minh Quang', N'Giám đốc Vận hành', 'quangnm@viettelpost.vn', '0966554433', TRUE);

-- 6. PRODUCTS (Danh mục sản phẩm/dịch vụ B2B & Giá niêm yết hiện hành)
INSERT INTO Products (ProductID, SKU, ProductName, UnitPrice, CostPrice, Unit, Category) VALUES
(1, 'SRV-CLOUD-01', N'Máy chủ Đám mây Doanh nghiệp (Cloud Server Dedicated 32 vCPU / 64GB RAM)', 18500000, 11000000, N'Tháng', N'Hạ tầng Đám mây'),
(2, 'SEC-SOC-01', N'Dịch vụ Giám sát An toàn Thông tin SOC 24/7 (Gói Doanh nghiệp Enterprise)', 45000000, 25000000, N'Tháng', N'An toàn Thông tin'),
(3, 'ERP-LIC-USER', N'Bản quyền Phần mềm Quản trị Doanh nghiệp ERP B2B (Gói 50 Named Users)', 120000000, 50000000, N'Gói/Năm', N'Phần mềm Quản trị'),
(4, 'CRM-CUSTOM-01', N'Gói Triển khai & Tùy biến Hệ thống CRM B2B chuyên sâu (On-Premises)', 85000000, 40000000, N'Hợp đồng', N'Dịch vụ Triển khai'),
(5, 'CONSULT-IT-HR', N'Dịch vụ Tư vấn Chuyển đổi số & Tối ưu Quy trình (Man-Month Senior Architect)', 35000000, 20000000, N'Tháng', N'Tư vấn Chuyên gia');

-- 7. OPPORTUNITIES (Cơ hội kinh doanh)
INSERT INTO Opportunities (OpportunityID, AccountID, OwnerID, OpportunityName, Stage, EstimatedValue, ExpectedCloseDate) VALUES
(1, 1, 1, N'Dự án Nâng cấp Hạ tầng Cloud Dedicated FPT Telecom 2026', 'QUOTING', 120000000, '2026-11-30'),
(2, 2, 1, N'Gói Giám sát An toàn Thông tin SOC 24/7 Nhà máy VinFast Hải Phòng', 'NEGOTIATION', 270000000, '2026-12-15'),
(3, 3, 1, N'Triển khai Module CRM Tùy biến cho 500 chi nhánh MISA', 'PROSPECT', 85000000, '2026-12-31');

-- 8. APPROVAL_RULES (Ma trận luật phê duyệt cấu hình động)
-- Quy tắc Cấp 1 (Manager): Áp dụng cho các đơn hàng < 50,000,000 VNĐ VÀ chiết khấu < 10%
INSERT INTO ApprovalRules (RuleID, RuleName, MinAmount, MaxAmount, MinDiscountRate, MaxDiscountRate, StepOrder, RequiredRoleID, IsActive) VALUES
(1, N'Luật duyệt Cấp 1 - Đơn hàng Tiêu chuẩn (Manager)', 0, 50000000, 0, 9.99, 1, 2, TRUE),

-- Quy tắc Cấp 2 (Bắt buộc qua 2 cấp: Manager duyệt Cấp 1 -> Director duyệt Cấp 2)
-- Kích hoạt khi: Giá trị >= 50,000,000 VNĐ HOẶC Chiết khấu >= 10%
(2, N'Luật duyệt Cấp 1 cho Đơn hàng Lớn/Chiết khấu Sâu (Manager thẩm định)', 50000000, 999999999999, 0, 100, 1, 2, TRUE),
(3, N'Luật duyệt Cấp 2 - Phê duyệt Tối cao (Giám đốc / Kế toán trưởng)', 50000000, 999999999999, 10, 100, 2, 3, TRUE);
