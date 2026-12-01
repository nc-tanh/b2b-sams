# B2B-SAMS: HỆ THỐNG QUẢN LÝ BÁN HÀNG B2B & ĐỘNG CƠ PHÂN LUỒNG PHÊ DUYỆT BÁO GIÁ ĐA CẤP (B2B CRM & DYNAMIC QUOTE APPROVAL ENGINE)

> **Đề tài Nghiên cứu Tốt nghiệp 2 (GR2)** — Học kỳ 20261  
> **Sinh viên thực hiện:** Ngô Công Tuấn Anh (MSSV: 20235645 - Lớp: Việt Nhật 04-K68)  
> **Trường:** Công nghệ Thông tin & Truyền thông — Đại học Bách khoa Hà Nội  
> **Cán bộ hướng dẫn:** TS. Trần Vĩnh Đức  

---

## 🌟 TỔNG QUAN HỆ THỐNG
**B2B-SAMS** (*B2B Sales & Approval Management System*) là giải pháp phần mềm chuyên sâu giải quyết bài toán cốt lõi trong bán hàng doanh nghiệp (B2B): **Kiểm soát rủi ro tài chính và Tự động hóa Ma trận Phê duyệt Báo giá Đa cấp theo Luật động**.

### Các Đặc điểm Kỹ thuật & Nghiệp vụ Nổi bật:
1. **Động cơ Phê duyệt theo Luật động (Dynamic Rule-Based Approval Engine):**
   * Tách rời hoàn toàn logic kiểm tra khỏi mã nguồn cứng (*No Hardcoding*).
   * Cho phép cấu hình ngưỡng tiền, tỷ lệ chiết khấu, cấp duyệt và vai trò duyệt linh hoạt trong CSDL (`APPROVAL_RULES`).
   * Tự động điều hướng: Đơn tiêu chuẩn (`< 50tr` **và** `CK < 10%`) chỉ duyệt 1 cấp (Manager); Đơn lớn **hoặc** chiết khấu sâu (`>= 50tr` hoặc `CK >= 10%`) tự động kích hoạt duyệt 2 cấp tuần tự (Manager $\rightarrow$ Director).
   * Giá trị so với tiền **sau chiết khấu, chưa VAT**; chiết khấu so với **chiết khấu hiệu dụng tổng** (gồm CK dòng + CK chung). Lộ trình duyệt được đóng băng tại thời điểm nộp.
   * Đặc tả đầy đủ các luật nghiệp vụ (BR-xx), bảng quyết định và bảng chuyển trạng thái: [`docs/01_LUAT_NGHIEP_VU.md`](docs/01_LUAT_NGHIEP_VU.md).
2. **Cơ chế Đóng băng Giá & Chiết khấu (Price Freezing / Snapshot):**
   * Đơn giá niêm yết tại thời điểm tạo báo giá được lưu cố định vào `QUOTE_DETAILS.SnapshotUnitPrice`.
   * Mọi biến động giá sau này trong danh mục sản phẩm không làm sai lệch các báo giá và hợp đồng trong quá khứ.
3. **Quản lý Phiên bản Thương thảo Báo giá (Quote Versioning):**
   * Tự động lưu vết chuỗi đàm phán qua `VersionNumber` (V1, V2, V3...) và liên kết cha-con `ParentQuoteID`.
   * Khi cấp quản lý yêu cầu chỉnh sửa, hệ thống cho phép sinh phiên bản mới trong khi bản cũ được lưu trữ bất biến (`REVISED`).
4. **Xử lý Toàn diện các Tình huống Ngoại lệ (Edge Cases):**
   * **Từ chối (Reject):** Bắt buộc giải trình lý do (`RejectReason`) để ghi vết kiểm toán.
   * **Yêu cầu sửa đổi (Request Revision):** Gửi phản hồi kèm ghi chú để Sales tạo version mới.
   * **Ủy quyền duyệt (Approval Delegation):** Quản lý vắng mặt có thể ủy quyền cho nhân sự cấp dưới duyệt thay có thời hạn.
5. **Mô hình Dữ liệu Chuẩn hóa 3NF:**
   * 12 bảng cốt lõi loại bỏ hoàn toàn dư thừa dữ liệu và hỗ trợ ACID Transactions.
6. **Bảo mật & Phân quyền RBAC:**
   * Kết hợp phân quyền hành vi (*Action*) và phân quyền phạm vi dữ liệu (*Data Visibility: Owner vs Team vs Company*).

---

## 🏗️ CẤU TRÚC THƯ MỤC DỰ ÁN
```
b2b-sams/
├── database/
│   ├── schema.sql        # Kịch bản DDL tạo 12 bảng chuẩn hóa 3NF (PostgreSQL/MySQL)
│   ├── seed.sql          # Dữ liệu hạt giống mẫu ban đầu
│   └── store.json        # Dữ liệu nhúng độc lập tự động lưu vết
├── src/
│   ├── database.js       # Tầng truy xuất dữ liệu & quản lý giao dịch
│   ├── services/
│   │   └── approvalEngine.js # Động cơ phân luồng duyệt, đóng băng giá & versioning
│   └── server.js         # RESTful API Server Express.js
├── public/
│   ├── index.html        # Giao diện Single Page Application (SPA)
│   ├── styles.css        # Hệ thống giao diện hiện đại Glassmorphism Dark Mode
│   └── app.js            # Logic frontend tương tác, phân quyền RBAC & PoC Scenarios
├── package.json
└── README.md
```

---

## 🚀 HƯỚNG DẪN KHỞI CHẠY HỆ THỐNG

### Yêu cầu Tiên quyết:
* Đã cài đặt **Node.js** (Phiên bản >= 16.x).

### Các bước khởi chạy:
1. Mở cửa sổ dòng lệnh (Terminal / PowerShell) tại thư mục dự án:
   ```bash
   cd "d:\ĐẠI HỌC\Năm 4\Kỳ 20261\GR2\b2b-sams"
   ```
2. Cài đặt các thư viện cần thiết:
   ```bash
   npm install
   ```
3. Khởi động máy chủ ứng dụng:
   ```bash
   npm start
   ```
4. Mở trình duyệt Web và truy cập:
   👉 **http://localhost:3000**

### Chạy kiểm thử tự động luật nghiệp vụ:
```bash
npm test
```
Bộ kiểm thử dùng file dữ liệu tạm nên không ảnh hưởng dữ liệu demo trong `database/store.json`.

### Hồ sơ phân tích thiết kế:
* [`docs/00_BAO_CAO_PHAN_TICH_THIET_KE.md`](docs/00_BAO_CAO_PHAN_TICH_THIET_KE.md) — **Báo cáo chính (bản 2.0)**: RBAC, luật động, Swimlane, State Machine, SRS 8 UC, ERD, từ điển dữ liệu, API, sơ đồ tuần tự.
* [`docs/01_LUAT_NGHIEP_VU.md`](docs/01_LUAT_NGHIEP_VU.md) — Luật nghiệp vụ, bảng quyết định, bảng chuyển trạng thái.
* [`docs/02_PHAM_VI_POC_VA_HAN_CHE.md`](docs/02_PHAM_VI_POC_VA_HAN_CHE.md) — Đối chiếu đặc tả và bản demo, hạn chế, hướng phát triển.
* [`docs/03_KIEM_THU_VA_TRUY_VET.md`](docs/03_KIEM_THU_VA_TRUY_VET.md) — 75 test case & ma trận truy vết.
* [`docs/04_KICH_BAN_DEMO_BAO_VE.md`](docs/04_KICH_BAN_DEMO_BAO_VE.md) — Kịch bản demo 10 phút & câu hỏi bảo vệ.

---

## 🧪 5 KỊCH BẢN KIỂM CHỨNG NGHIỆP VỤ (DEMO PO-C TRƯỚC HỘI ĐỒNG)
Ứng dụng đã tích hợp sẵn tab **"Kịch bản Kiểm chứng PoC"** với các nút 1-Click giúp người dùng trình bày trực tiếp các ca kiểm thử:

* **Kịch bản 1: Đơn hàng Tiêu chuẩn (Duyệt 1 Cấp):**
  Tạo báo giá 37.000.000 đ, chiết khấu 5%. Động cơ tự động phân luồng duy nhất cho Trưởng phòng KD duyệt.
* **Kịch bản 2: Đơn hàng Lớn / Chiết khấu Sâu (Duyệt 2 Cấp):**
  Tạo báo giá 270.000.000 đ, chiết khấu 15%. Động cơ kích hoạt quy trình 2 cấp tuần tự (Trưởng phòng thẩm định $\rightarrow$ Giám đốc duyệt chốt).
* **Kịch bản 3: Yêu cầu Sửa đổi & Quản lý Phiên bản V2:**
  Trưởng phòng bấm "Yêu cầu chỉnh sửa". Sales khởi tạo phiên bản mới V2 kế thừa bản cũ và lưu vết kiểm toán.
* **Kịch bản 4: Từ chối Báo giá & Bắt buộc Nhập Lý do:**
  Người duyệt từ chối báo giá có chiết khấu bất thường. Hệ thống bắt buộc nhập lý do giải trình và khóa vĩnh viễn báo giá.
* **Kịch bản 5: Đóng băng Đơn giá (Price Freezing):**
  Tăng giá niêm yết trong danh mục sản phẩm từ 18.5 triệu lên 30 triệu; hệ thống chứng minh đơn giá trong báo giá đã lập vẫn được bảo toàn nguyên vẹn 18.5 triệu!
