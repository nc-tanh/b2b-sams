# PHẠM VI BẢN DEMO (PoC) & HẠN CHẾ

> Tài liệu thuộc Hồ sơ đề tài B2B-SAMS (GR2 — HK 20261). Phiên bản 1.0 — 01/12/2026.
> Mục đích: đối chiếu **minh bạch** giữa những gì Hồ sơ đặc tả (SRS) cam kết và những gì bản Web Demo đã hiện thực, kèm lý do cho từng giản lược và hướng phát triển.

---

## 1. Nguyên tắc xác định phạm vi

Theo Mô tả đề tài, trọng số của đề tài là **70% Phân tích & Thiết kế** và **30% Demo PoC**. Mục tiêu của PoC là **kiểm chứng phần lõi nghiệp vụ** của thiết kế, không phải xây dựng một sản phẩm hoàn chỉnh. Vì vậy:

- **Làm đầy đủ và kiểm thử kỹ** các chức năng là đóng góp chính của đề tài:
  - động cơ phân luồng phê duyệt theo luật động;
  - đóng băng giá;
  - quản lý phiên bản;
  - xử lý ngoại lệ (Reject / Revision / Ủy quyền / Hết hạn);
  - nhật ký kiểm toán.
- **Giản lược có chủ đích** các chức năng mang tính hạ tầng hoặc CRUD thông thường, vốn không phải điểm mới của đề tài. Phần thiết kế của các chức năng này vẫn **đầy đủ trong hồ sơ** (ERD, `schema.sql`, Use Case).

Ký hiệu: ✅ Đã hiện thực · 🟡 Hiện thực một phần / giản lược · ⛔ Chỉ có ở mức thiết kế (ngoài phạm vi PoC).

---

## 2. Đối chiếu chức năng (Use Case)

| UC | Chức năng | Trạng thái | Hiện thực trong PoC | Phần giản lược & lý do |
|---|---|:---:|---|---|
| UC01 | Đăng nhập & phân quyền RBAC | 🟡 | **Phân quyền hành động** được kiểm tra ở server cho mọi thao tác nghiệp vụ (BR-05, BR-08, BR-20 → BR-24, BR-30, BR-40, BR-51, BR-60, BR-70). Sales chỉ thấy báo giá của mình. | Chưa có đăng nhập bằng mật khẩu: dùng **bộ chuyển vai trò** để trình diễn nhanh 4 vai trò trước hội đồng. Phiên đăng nhập dùng chung toàn server. Phạm vi dữ liệu **cấp phòng ban** của Manager chưa lọc (Manager xem toàn công ty). |
| UC02 | Quản lý Khách hàng & Người liên hệ | ⛔ | Có dữ liệu mẫu Accounts, Contacts, Opportunities. Có API chỉ đọc cho Accounts và Opportunities; Contacts chưa có API. | Chưa có màn hình thêm/sửa/xóa. Đây là CRUD thông thường, không thuộc phần lõi cần kiểm chứng. |
| — | Quản lý Pipeline (giai đoạn cơ hội) | ⛔ | Hiển thị cơ hội khi lập báo giá. | Giai đoạn (Stage) chưa tự cập nhật theo vòng đời báo giá/hợp đồng; chưa có ghi vết tương tác (cuộc họp, ghi chú). |
| UC03 | Lập báo giá, đóng băng giá, phiên bản | ✅ | Lập báo giá, **sửa bản nháp** (BR-05 → BR-07), đóng băng giá (BR-01, BR-06), V1 → V2 → V3 có liên kết cha–con (BR-40 → BR-42), tính VAT, chiết khấu hiệu dụng, biên lợi nhuận. | — |
| UC04 | Phân luồng theo ma trận luật động | ✅ | Ma trận luật cấu hình trong CSDL, logic VÀ/HOẶC, khoảng nửa mở, mặc định an toàn, đóng băng lộ trình lúc nộp (BR-10 → BR-16). Xem trước luồng duyệt ngay khi lập báo giá. | — |
| UC05 | Thẩm định: Approve / Reject / Revision | ✅ | Duyệt tuần tự theo cấp, bắt buộc lý do, cấm tự duyệt, phân tách trách nhiệm (BR-20 → BR-24). | **Thông báo** cho người liên quan (email/in-app) chưa có; số lượng chờ duyệt hiển thị bằng huy hiệu trên menu. |
| UC06 | Ủy quyền phê duyệt | 🟡 | Đầy đủ ở backend: tạo ủy quyền có kiểm tra (BR-60, BR-61), duyệt thay và ghi log rõ "duyệt thay theo ủy quyền" (BR-62). | Chưa có **màn hình** tạo ủy quyền; thao tác qua API `POST /api/delegations`. |
| UC07 | Sinh hợp đồng từ báo giá đã duyệt | ✅ | Chỉ Director, quan hệ 1–1, giá trị = FinalAmount (BR-50 → BR-52). Xem trước văn bản hợp đồng, in / xuất PDF qua chức năng in của trình duyệt. | Chưa theo dõi tiến độ thanh toán theo đợt. |
| UC08 | Cấu hình danh mục & ma trận luật | 🟡 | Admin sửa ngưỡng luật có kiểm tra ràng buộc (BR-70) và có công cụ thử luật. Đổi giá niêm yết qua API (chỉ Admin). | Chưa có màn hình quản lý danh mục sản phẩm, chưa thêm/xóa được dòng luật trên giao diện. |
| — | Dashboard & báo cáo | 🟡 | Tổng số báo giá, số chờ duyệt theo cấp, giá trị pipeline, giá trị hợp đồng, báo giá gần đây. | Chưa có tỷ lệ chuyển đổi, dự báo doanh số, chiết khấu bình quân theo phòng ban. |

---

## 3. Đối chiếu kiến trúc kỹ thuật

| Hạng mục | Thiết kế (SRS) | PoC hiện thực | Lý do / Ghi chú |
|---|---|---|---|
| Hệ quản trị CSDL | PostgreSQL / MySQL | **Kho dữ liệu nhúng dạng JSON** (`database/store.json`), mô phỏng đúng cấu trúc các bảng | Giúp demo **chạy ngay bằng `npm start`** trên máy hội đồng, không cần cài đặt CSDL. Thiết kế CSDL đầy đủ vẫn nằm trong `database/schema.sql` (14 bảng, khóa chính/ngoại, ràng buộc CHECK) và `seed.sql`. |
| Giao dịch ACID | Bắt buộc cho thao tác duyệt & sinh hợp đồng | **Chưa có giao dịch thực sự** | Node.js xử lý mỗi yêu cầu tuần tự trên một luồng, và các kiểm tra luật nghiệp vụ được thực hiện **trước** khi thay đổi trạng thái báo giá, nên trong demo một thao tác nghiệp vụ hoặc hoàn tất, hoặc không đổi trạng thái. Tuy nhiên chưa có đảm bảo khi mất điện giữa lúc ghi file, và chưa hỗ trợ nhiều tiến trình. Khi chuyển sang PostgreSQL, mỗi hàm của `ApprovalEngine` tương ứng một giao dịch `BEGIN … COMMIT`. |
| Frontend | ReactJS / HTML5 | HTML5 + JavaScript thuần (SPA) | Không cần bước build; đủ để trình diễn các luồng nghiệp vụ. |
| Kiến trúc tầng | Controller / ApprovalEngine / AuditService | `server.js` (API) + `ApprovalEngine` (nghiệp vụ, kiểm tra luật, ghi log) + `database.js` (lưu trữ) | Phần nghiệp vụ được **tách riêng khỏi API**, nên kiểm thử trực tiếp được và đổi được tầng lưu trữ mà không sửa luật. |
| Kiểm thử | Unit Test & Integration Test | **31 test tự động** (`npm test`): 19 unit cho `ApprovalEngine` + 12 tích hợp REST API; kèm 5 kịch bản PoC chạy bằng 1 click. Tổng **75 test case** — `docs/03_KIEM_THU_VA_TRUY_VET.md` | Chưa có kiểm thử giao diện tự động và đo hiệu năng. |

---

## 4. Đối chiếu yêu cầu phi chức năng

| Yêu cầu | Trạng thái | Ghi chú |
|---|:---:|---|
| Toàn vẹn dữ liệu: đóng băng giá | ✅ | BR-01, BR-06; có kiểm thử tự động và kịch bản PoC 5. |
| Toàn vẹn dữ liệu: ACID | 🟡 | Xem Mục 3. |
| Bảo mật RBAC (hành động) | ✅ | Kiểm tra ở server, không chỉ ẩn nút trên giao diện. |
| Bảo mật RBAC (phạm vi dữ liệu Owner / Team / Company) | 🟡 | Owner (Sales) đã áp dụng cho danh sách báo giá; Team chưa có. |
| Khả năng mở rộng luật duyệt không sửa code | ✅ | Thêm ngưỡng hoặc cấp duyệt chỉ cần thêm dòng trong `ApprovalRules`. |
| Nhật ký kiểm toán bất biến | ✅ | Chỉ thêm, không có API sửa/xóa (BR-71). |
| Hiệu năng (< 500 ms phân luồng, < 1,5 s Dashboard) | 🟡 | Chưa đo chính thức. Bộ kiểm thử cho thấy mỗi lần đánh giá luật mất vài mili-giây với dữ liệu demo. |

---

## 5. Tình trạng tài liệu bàn giao (theo danh mục ở Mục 2.4 của Hồ sơ phân tích)

| # | Tài liệu | Trạng thái | Vị trí / Việc còn lại |
|---|---|:---:|---|
| 1 | Project Charter | ✅ | Báo cáo `docs/00`, Phần 1 |
| 2 | SRS | ✅ | Báo cáo `docs/00`, Phần 5: sơ đồ Use Case, đặc tả đủ 8 UC, yêu cầu phi chức năng; luật nghiệp vụ `docs/01`. |
| 3 | Thiết kế hệ thống & CSDL | ✅ | Báo cáo `docs/00`, Phần 6–7: ERD, phân tích chuẩn hóa, từ điển dữ liệu 14 bảng, 4 sơ đồ tuần tự; `schema.sql`. |
| 4 | Wireframe & luồng màn hình | 🟡 | Giao diện demo đóng vai trò bản mẫu độ trung thực cao; cần chụp màn hình và mô tả luồng màn hình. |
| 5 | Đặc tả API | 🟡 | Danh mục API (phương thức, quyền, luật, mã lỗi) ở báo cáo `docs/00`, mục 7.2. Chưa có mô tả chi tiết tham số và ví dụ request/response cho từng endpoint. |
| 6 | Kiểm thử & kịch bản demo | ✅ | `docs/03` (75 test case, ma trận truy vết); `tests/`; kịch bản demo `docs/04`. |
| 7 | Mã nguồn & script CSDL | ✅ | Repo `b2b-sams` |

---

## 6. Hướng phát triển

**Ngắn hạn (làm nếu còn thời gian trước hạn nộp):**
1. Luật duyệt theo **biên lợi nhuận** (gồm chi phí phục vụ), bổ sung cho luật theo % chiết khấu.
2. **Phân loại tình huống mua (Buyclass)**: New Task / Modified Rebuy / Straight Rebuy. Hệ thống tự xác nhận Straight Rebuy dựa trên hợp đồng còn hiệu lực, không để Sales tự khai.

**Dài hạn (ngoài phạm vi đề tài):**
- Chuyển tầng lưu trữ sang PostgreSQL với giao dịch thực sự; đăng nhập có mật khẩu (băm) và phiên theo người dùng.
- Phạm vi dữ liệu cấp phòng ban; màn hình CRUD khách hàng, người liên hệ, sản phẩm, ủy quyền.
- Mô hình **Trung tâm mua hàng (Buying Center)**: gán vai trò người liên hệ trong từng cơ hội.
- Thông báo email/in-app; theo dõi thanh toán hợp đồng theo đợt; báo cáo tỷ lệ chuyển đổi và dự báo doanh số.
- **Cổng khách hàng tự phục vụ**: khách hàng xem báo giá, phản hồi và theo dõi hợp đồng trực tuyến.
