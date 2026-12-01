-- ==============================================================================
-- DỰ ÁN NGHIÊN CỨU TỐT NGHIỆP 2: B2B SALES & QUOTE APPROVAL SYSTEM (B2B-SAMS)
-- Sinh viên: Ngô Công Tuấn Anh - MSSV: 20235645 - Lớp: Việt Nhật 04-K68
-- Cán bộ hướng dẫn: TS. Trần Vĩnh Đức
-- HỆ CƠ SỞ DỮ LIỆU QUAN HỆ CHUẨN HÓA DẠNG 3NF (12 THỰC THỂ CỐT LÕI + 2 MỞ RỘNG)
-- ==============================================================================

-- 1. BẢNG ROLES (Vai trò người dùng)
CREATE TABLE Roles (
    RoleID INT PRIMARY KEY,
    RoleCode VARCHAR(30) UNIQUE NOT NULL, -- 'SALES', 'MANAGER', 'DIRECTOR', 'ADMIN'
    RoleName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(255)
);

-- 2. BẢNG DEPARTMENTS (Phòng ban - Phục vụ phân quyền cấp Team)
CREATE TABLE Departments (
    DepartmentID INT PRIMARY KEY,
    DepartmentName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(255)
);

-- 3. BẢNG USERS (Tài khoản người dùng)
CREATE TABLE Users (
    UserID INT PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    Email VARCHAR(100) UNIQUE NOT NULL,
    PasswordHash VARCHAR(255) NOT NULL,
    RoleID INT NOT NULL,
    DepartmentID INT NOT NULL,
    Phone VARCHAR(20),
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (RoleID) REFERENCES Roles(RoleID),
    FOREIGN KEY (DepartmentID) REFERENCES Departments(DepartmentID)
);

-- 4. BẢNG ACCOUNTS (Khách hàng doanh nghiệp B2B)
CREATE TABLE Accounts (
    AccountID INT PRIMARY KEY,
    CompanyName NVARCHAR(200) NOT NULL,
    TaxCode VARCHAR(50) UNIQUE NOT NULL,
    Industry NVARCHAR(100),
    Address NVARCHAR(255),
    OwnerID INT NOT NULL, -- Sales phụ trách chính (Owner-level RBAC)
    Tier VARCHAR(20) DEFAULT 'SILVER', -- 'SILVER', 'GOLD', 'PLATINUM'
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (OwnerID) REFERENCES Users(UserID)
);

-- 5. BẢNG CONTACTS (Đầu mối liên hệ tại doanh nghiệp đối tác)
CREATE TABLE Contacts (
    ContactID INT PRIMARY KEY,
    AccountID INT NOT NULL,
    FullName NVARCHAR(100) NOT NULL,
    Position NVARCHAR(100),
    Email VARCHAR(100),
    Phone VARCHAR(20),
    IsPrimary BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (AccountID) REFERENCES Accounts(AccountID) ON DELETE CASCADE
);

-- 6. BẢNG OPPORTUNITIES (Cơ hội kinh doanh / Pipeline Deals)
CREATE TABLE Opportunities (
    OpportunityID INT PRIMARY KEY,
    AccountID INT NOT NULL,
    OwnerID INT NOT NULL,
    OpportunityName NVARCHAR(200) NOT NULL,
    Stage VARCHAR(50) NOT NULL, -- 'PROSPECT', 'QUOTING', 'NEGOTIATION', 'WON', 'LOST'
    EstimatedValue DECIMAL(15,2) DEFAULT 0,
    ExpectedCloseDate DATE,
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (AccountID) REFERENCES Accounts(AccountID),
    FOREIGN KEY (OwnerID) REFERENCES Users(UserID)
);

-- 7. BẢNG PRODUCTS (Danh mục sản phẩm/dịch vụ B2B & Giá niêm yết hiện hành)
CREATE TABLE Products (
    ProductID INT PRIMARY KEY,
    SKU VARCHAR(50) UNIQUE NOT NULL,
    ProductName NVARCHAR(200) NOT NULL,
    UnitPrice DECIMAL(15,2) NOT NULL, -- Giá niêm yết hiện hành
    CostPrice DECIMAL(15,2) NOT NULL, -- Giá vốn để tính Gross Margin
    Unit NVARCHAR(30) DEFAULT N'Gói',
    Category NVARCHAR(50),
    IsActive BOOLEAN DEFAULT TRUE
);

-- 8. BẢNG QUOTES (Báo giá B2B & Quản lý phiên bản)
CREATE TABLE Quotes (
    QuoteID INT PRIMARY KEY,
    QuoteCode VARCHAR(50) NOT NULL, -- Mã báo giá hiển thị: BG-2026-0001
    VersionNumber INT DEFAULT 1 NOT NULL, -- Phiên bản đàm phán: 1, 2, 3...
    ParentQuoteID INT NULL, -- Liên kết tới báo giá cha khi revision
    AccountID INT NOT NULL, -- Khách hàng nhận báo giá
    OpportunityID INT NULL, -- NULL = báo giá trực tiếp không gắn cơ hội; nếu có phải cùng AccountID (BR-09)
    CreatedBy INT NOT NULL,
    SubTotal DECIMAL(15,2) NOT NULL, -- Tổng tiền hàng trước chiết khấu
    DiscountRate DECIMAL(5,2) DEFAULT 0, -- Chiết khấu chung (%)
    DiscountAmount DECIMAL(15,2) DEFAULT 0, -- Tổng tiền chiết khấu chung
    ListTotal DECIMAL(15,2) NOT NULL, -- Tổng giá niêm yết (Σ đơn giá đóng băng × SL)
    NetAmount DECIMAL(15,2) NOT NULL, -- Giá trị sau mọi chiết khấu, CHƯA VAT — đầu vào luật duyệt (BR-10)
    EffectiveDiscountRate DECIMAL(5,2) NOT NULL, -- Chiết khấu hiệu dụng tổng (%) — đầu vào luật duyệt (BR-11)
    TaxRate DECIMAL(5,2) DEFAULT 10, -- Thuế GTGT VAT (%)
    TaxAmount DECIMAL(15,2) DEFAULT 0,
    FinalAmount DECIMAL(15,2) NOT NULL, -- Tổng tiền thanh toán cuối cùng
    Status VARCHAR(30) NOT NULL, -- 'DRAFT','PENDING_L1','PENDING_L2','APPROVED','REVISION_REQUESTED','REVISED','REJECTED','CONTRACT_GENERATED','EXPIRED' (xem docs/01_LUAT_NGHIEP_VU.md mục 4)
    CurrentApprovalStep INT DEFAULT 0, -- 0: không chờ duyệt; k: đang chờ cấp k
    ValidDays INT DEFAULT 30 NOT NULL, -- Số ngày hiệu lực (dùng khi sinh phiên bản mới — BR-42)
    ValidUntil DATE NOT NULL, -- Hạn hiệu lực của báo giá (BR-32)
    RejectReason NVARCHAR(500) NULL, -- Bắt buộc nhập khi Rejected
    RevisionNotes NVARCHAR(500) NULL, -- Ghi chú khi Request Revision
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ParentQuoteID) REFERENCES Quotes(QuoteID),
    FOREIGN KEY (AccountID) REFERENCES Accounts(AccountID),
    FOREIGN KEY (OpportunityID) REFERENCES Opportunities(OpportunityID),
    FOREIGN KEY (CreatedBy) REFERENCES Users(UserID)
);

-- 9. BẢNG QUOTE_DETAILS (Chi tiết mặt hàng báo giá & ĐÓNG BĂNG ĐƠN GIÁ)
CREATE TABLE QuoteDetails (
    DetailID INT PRIMARY KEY,
    QuoteID INT NOT NULL,
    ProductID INT NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity > 0),
    SnapshotUnitPrice DECIMAL(15,2) NOT NULL, -- ĐÓNG BĂNG GIÁ BÁN TẠI THỜI ĐIỂM TẠO
    SnapshotCostPrice DECIMAL(15,2) NOT NULL, -- ĐÓNG BĂNG GIÁ VỐN
    LineDiscountRate DECIMAL(5,2) DEFAULT 0,
    LineDiscountAmount DECIMAL(15,2) DEFAULT 0,
    LineTotal DECIMAL(15,2) NOT NULL,
    FOREIGN KEY (QuoteID) REFERENCES Quotes(QuoteID) ON DELETE CASCADE,
    FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
);

-- 10. BẢNG APPROVAL_RULES (Ma trận luật phê duyệt cấu hình động)
CREATE TABLE ApprovalRules (
    RuleID INT PRIMARY KEY,
    RuleName NVARCHAR(100) NOT NULL,
    -- Ngữ nghĩa (BR-12, BR-13): mỗi dòng = điều kiện VÀ trên khoảng nửa mở [Min, Max); các dòng nối bằng HOẶC.
    MinAmount DECIMAL(15,2) DEFAULT 0 NOT NULL,      -- so với Quotes.NetAmount (chưa VAT)
    MaxAmount DECIMAL(15,2) NULL,                    -- NULL = không giới hạn trên
    MinDiscountRate DECIMAL(5,2) DEFAULT 0 NOT NULL, -- so với Quotes.EffectiveDiscountRate
    MaxDiscountRate DECIMAL(5,2) NULL,               -- NULL = không giới hạn trên
    StepOrder INT DEFAULT 1 NOT NULL, -- Thứ tự bước duyệt: 1 (Manager), 2 (Director)
    RequiredRoleID INT NOT NULL,
    IsActive BOOLEAN DEFAULT TRUE,
    CHECK (MinAmount >= 0 AND (MaxAmount IS NULL OR MinAmount < MaxAmount)),
    CHECK (MinDiscountRate >= 0 AND (MaxDiscountRate IS NULL OR MinDiscountRate < MaxDiscountRate)),
    FOREIGN KEY (RequiredRoleID) REFERENCES Roles(RoleID)
);

-- 11. BẢNG APPROVAL_LOGS (Nhật ký kiểm toán phê duyệt - Audit Trail)
CREATE TABLE ApprovalLogs (
    LogID INT PRIMARY KEY,
    QuoteID INT NOT NULL,
    ApproverID INT NULL, -- NULL = tác nhân Hệ thống (ví dụ tự động hết hạn)
    StepNumber INT NOT NULL,
    Action VARCHAR(30) NOT NULL, -- 'SUBMIT','EDIT','APPROVE','REJECT','REQUEST_REVISION','CREATE_REVISION','CONTRACT','EXPIRE' (BR-71: chỉ thêm, không sửa/xóa)
    Comments NVARCHAR(500),
    ActionDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (QuoteID) REFERENCES Quotes(QuoteID),
    FOREIGN KEY (ApproverID) REFERENCES Users(UserID)
);

-- 12. BẢNG CONTRACTS (Hợp đồng kinh tế B2B chính thức sinh từ Quote)
CREATE TABLE Contracts (
    ContractID INT PRIMARY KEY,
    ContractCode VARCHAR(50) UNIQUE NOT NULL, -- HD-2026-0001
    QuoteID INT UNIQUE NOT NULL, -- Ràng buộc 1-1 với Quote đã APPROVED
    SignerID INT NOT NULL, -- Giám đốc đại diện ký kết
    SignedDate DATE NOT NULL,
    EffectiveDate DATE NOT NULL,
    TotalContractValue DECIMAL(15,2) NOT NULL,
    PaymentTerms NVARCHAR(500) NOT NULL,
    Status VARCHAR(30) DEFAULT 'SIGNED', -- 'DRAFT', 'SIGNED', 'ACTIVE', 'COMPLETED'
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (QuoteID) REFERENCES Quotes(QuoteID),
    FOREIGN KEY (SignerID) REFERENCES Users(UserID)
);

-- 13. BẢNG APPROVAL_DELEGATIONS (Mở rộng: Ủy quyền phê duyệt khi vắng mặt)
CREATE TABLE ApprovalDelegations (
    DelegationID INT PRIMARY KEY,
    DelegatorID INT NOT NULL, -- Cấp quản lý vắng mặt
    DelegateeID INT NOT NULL, -- Người được ủy quyền duyệt thay
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Reason NVARCHAR(255),
    IsActive BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (DelegatorID) REFERENCES Users(UserID),
    FOREIGN KEY (DelegateeID) REFERENCES Users(UserID)
);

-- 14. BẢNG QUOTE_APPROVAL_STEPS (Lộ trình duyệt được ĐÓNG BĂNG tại thời điểm Submit — BR-16)
-- Sửa ma trận luật sau khi nộp không làm thay đổi lộ trình của báo giá đang chờ duyệt.
CREATE TABLE QuoteApprovalSteps (
    QuoteID INT NOT NULL,
    StepOrder INT NOT NULL,
    RequiredRoleID INT NOT NULL,
    TriggeredRuleIDs VARCHAR(100), -- RuleID đã kích hoạt cấp này (NULL khi áp dụng mặc định an toàn BR-15)
    PRIMARY KEY (QuoteID, StepOrder),
    FOREIGN KEY (QuoteID) REFERENCES Quotes(QuoteID) ON DELETE CASCADE,
    FOREIGN KEY (RequiredRoleID) REFERENCES Roles(RoleID)
);
