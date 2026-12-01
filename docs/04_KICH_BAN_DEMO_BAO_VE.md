# KỊCH BẢN DEMO & CHUẨN BỊ BẢO VỆ

> Tài liệu thuộc Hồ sơ đề tài B2B-SAMS (GR2 — HK 20261). Phiên bản 1.0 — 01/12/2026.

---

## 1. Chuẩn bị trước buổi bảo vệ

- [ ] `npm install` rồi `npm test`: phải thấy **31 pass, 0 fail**. Giữ sẵn cửa sổ terminal có kết quả này.
- [ ] `npm start`, mở `http://localhost:3000`.
- [ ] Bấm **Reset Dữ liệu Demo** (thanh bên trái) để có dữ liệu sạch, giá sản phẩm #1 về 18.500.000 đ.
- [ ] Chọn vai trò **Sales — Ngô Công Tuấn Anh**.
- [ ] Mở sẵn báo cáo (`docs/00_BAO_CAO_PHAN_TICH_THIET_KE.md`) ở sơ đồ Swimlane và bảng quyết định.
- [ ] Phương án dự phòng: chụp sẵn màn hình các bước chính phòng khi máy chiếu hoặc mạng gặp sự cố. Demo không cần Internet.

---

## 2. Kịch bản demo (~10 phút)

Nguyên tắc: **làm thủ công trên giao diện** cho luồng chính (KC2) để hội đồng thấy từng bước; các kịch bản còn lại dùng nút **1-click** ở tab "Kịch bản Kiểm chứng PoC" để tiết kiệm thời gian.

| Thời gian | Vai trò | Thao tác | Điểm cần nói |
|---|---|---|---|
| 0:00 – 1:00 | — | Slide bài toán | Báo giá B2B giá trị lớn, nhiều vòng đàm phán, duyệt nhiều cấp; làm thủ công qua Excel/Zalo dễ duyệt sai thẩm quyền, trôi giá, mất dấu vết. |
| 1:00 – 2:30 | **Admin** | Tab *Ma trận luật*: chỉ R1, R2, R3. Dùng công cụ thử: **49.999.999 đ / 0%** → 1 cấp; **50.000.000 đ / 0%** → 2 cấp; **10tr / 10%** → 2 cấp. | Mỗi dòng luật là điều kiện VÀ, các dòng nối bằng HOẶC; khoảng [Min; Max) nên không có khe hở ở biên. Chính sách nằm trong dữ liệu, không nằm trong code. |
| 2:30 – 4:00 | **Sales** | Tab *Lập báo giá*: khách hàng VinFast → 3 × SOC (CK dòng 5%) + 1 × ERP, CK chung 15%. Chỉ vào khung **Dự báo luồng phê duyệt** đổi màu khi nhập. Lưu → Gửi duyệt. | Ngưỡng so với giá **chưa VAT**; chiết khấu là **hiệu dụng tổng** = 17,25%, không phải 15%, vì nếu chỉ xét CK chung thì Sales có thể lách luật bằng CK dòng. |
| 4:00 – 4:30 | **Director** | Mở *Bàn phê duyệt* → trống. Mở báo giá → thấy 🔒 lý do, không có nút duyệt. | Director chỉ duyệt Cấp 2 (BR-21). Hệ thống kiểm tra ở server, không chỉ ẩn nút. |
| 4:30 – 5:30 | **Manager** → **Director** | Manager duyệt → `PENDING_L2`. Director duyệt → `APPROVED` → **Sinh hợp đồng** → xem trước, in. | Nhật ký kiểm toán ghi ai, lúc nào, cấp nào. Một người không thể duyệt cả hai cấp (BR-23). |
| 5:30 – 7:00 | — | **KC3** (1-click), mở V2 xem nhật ký. *(Hoặc làm tay: Manager "Yêu cầu sửa" → Sales "Khởi tạo V2" → form mở sẵn kèm yêu cầu → sửa CK 5% → Gửi.)* | V1 thành REVISED, V2 liên kết cha; sửa V2 giữ giá đóng băng 🔒; động cơ đánh giá lại: **2 cấp → 1 cấp**. |
| 7:00 – 7:30 | — | **KC4** (1-click) | Từ chối bắt buộc lý do; REJECTED là trạng thái kết thúc. |
| 7:30 – 8:30 | — | **KC5** (1-click) | Đổi giá niêm yết 18,5tr → 30tr, giá trong báo giá cũ không đổi. |
| 8:30 – 9:15 | — | Terminal `npm test` | 75 test case, 67 được tự động hóa, gồm giá trị biên, bảng quyết định, thẩm quyền và API. |
| 9:15 – 10:00 | — | Slide kết luận | Đóng góp: luật nghiệp vụ có mã, động cơ luật động có đóng băng lộ trình, kiểm soát nội bộ, truy vết UC → Luật → API → Test. Nêu giới hạn và hướng phát triển. |

---

## 3. Câu hỏi bảo vệ dự kiến & gợi ý trả lời

| # | Câu hỏi | Gợi ý trả lời |
|---|---|---|
| 1 | Đề cương ghi PostgreSQL/MySQL, sao demo dùng file JSON? | PoC ưu tiên kiểm chứng **luật nghiệp vụ**, và cần chạy được ngay trên máy bất kỳ bằng `npm start`. Thiết kế CSDL đầy đủ nằm ở `schema.sql` (14 bảng, khóa ngoại, CHECK). Toàn bộ luật nằm trong `ApprovalEngine`, tách khỏi tầng lưu trữ, nên chuyển sang PostgreSQL chỉ cần thay `database.js` và bọc mỗi hàm trong một giao dịch. |
| 2 | Không có đăng nhập thì bảo mật ở đâu? | Bộ chuyển vai trò chỉ để trình diễn 4 vai trò. Quyền hành động được kiểm tra **ở server** cho mọi API, có test tích hợp chứng minh (403/400). Đăng nhập bằng mật khẩu băm và phiên làm việc đã có trong thiết kế UC01. |
| 3 | Vì sao ngưỡng không tính VAT? | VAT là khoản thu hộ ngân sách, không phải rủi ro kinh doanh của doanh nghiệp; nếu thuế suất đổi thì ngưỡng duyệt sẽ bị lệch theo. Ví dụ TC-B07: 45tr chưa VAT (49,5tr gồm VAT) chỉ cần 1 cấp. |
| 4 | Vì sao dùng chiết khấu hiệu dụng? | Nếu chỉ xét CK chung, Sales có thể đặt CK chung 5% và CK dòng 6% để tránh ngưỡng 10%. Chiết khấu hiệu dụng gộp cả hai thì ra 10,7%, phải duyệt 2 cấp (TC-B08). |
| 5 | Admin sửa luật khi đang có báo giá chờ duyệt thì sao? | Lộ trình được **đóng băng lúc nộp** (BR-16, bảng `QuoteApprovalSteps`); luật mới chỉ áp dụng cho báo giá nộp sau (TC-A08, TC-A09). Trước khi có luật này, hệ thống có thể lỗi vì cấp đang chờ không còn trong lộ trình mới. |
| 6 | Manager vắng thì báo giá có bị tắc không? Director có duyệt thay được không? | Director không tự duyệt thay Cấp 1, để giữ phân tách trách nhiệm. Manager dùng **ủy quyền có thời hạn** (UC06) cho người khác, kể cả Director; nhật ký ghi rõ "duyệt thay theo ủy quyền". |
| 7 | Bảng `Quotes` lưu các cột tổng tiền, có vi phạm 3NF không? | Đó là dữ liệu dẫn xuất được lưu **có chủ đích**: cố định số liệu đã trình duyệt để phục vụ kiểm toán và truy vấn luật nhanh; chỉ `ApprovalEngine` được ghi các cột này. Giá đóng băng không phải dư thừa mà là sự kiện lịch sử (báo cáo mục 6.2). |
| 8 | Muốn thêm Cấp 3 (Hội đồng quản trị khi CK ≥ 25%) thì làm sao? | Thêm vai trò mới và **một dòng luật** `[0, ∞) × [25%, ∞) → StepOrder 3`; động cơ tự gom thành 3 cấp tuần tự. Không cần sửa code duyệt. |
| 9 | Chiết khấu thấp nhưng vẫn lỗ thì sao? | Đây là hướng phát triển gần nhất: thêm chiều điều kiện **biên lợi nhuận** vào ma trận luật. Dữ liệu giá vốn đã được đóng băng sẵn (`SnapshotCostPrice`), giao diện đã cảnh báo đỏ khi biên < 25%. |
| 10 | Hệ thống khác gì một CRM thương mại? | Đề tài không thay thế CRM mà đi sâu vào **phân luồng phê duyệt báo giá**: luật có mã và có kiểm thử, đóng băng lộ trình, chiết khấu hiệu dụng, phân tách trách nhiệm. Mục tiêu là hồ sơ phân tích thiết kế có truy vết đầy đủ và một PoC chứng minh được. |
| 11 | Manager tự lập báo giá thì ai duyệt Cấp 1? | Luật cấm tự duyệt (BR-22) vẫn áp dụng, nên Cấp 1 phải do một Manager khác hoặc người được ủy quyền duyệt. Đây là vấn đề mở O-2 đã ghi trong tài liệu luật. |
| 12 | Kiểm thử bao phủ đến đâu? | 75 test case theo giá trị biên, bảng quyết định, chuyển trạng thái; 67 được tự động hóa (unit + tích hợp API). Có ma trận truy vết UC → Luật → API → Test. Chưa có: đo hiệu năng, test giao diện tự động. |
| 13 | Buying Center / Buyclass thể hiện ở đâu? | Phần 1.2 của báo cáo là cơ sở lý thuyết. Thiết kế hiện tại: một khách hàng có nhiều người liên hệ; ma trận luật mở rộng được thêm chiều "tình huống mua". Gán vai trò Buying Center và luật theo Buyclass nằm ở Hướng phát triển. |

---

## 4. Cấu trúc slide đề xuất (12–14 slide)

1. Tên đề tài, sinh viên, giảng viên hướng dẫn
2. Bài toán & tính cấp thiết (3–4 ý, có số liệu minh họa)
3. Cơ sở lý thuyết: Buying Center, Buyclass, phân tách trách nhiệm
4. Mục tiêu & phạm vi (70% phân tích / 30% PoC)
5. Ma trận RBAC (rút gọn)
6. Swimlane quy trình phê duyệt
7. **Động cơ luật động**: ma trận R1–R3, ngữ nghĩa VÀ/HOẶC, bảng quyết định
8. Máy trạng thái báo giá
9. ERD (rút gọn: Quotes, QuoteDetails, ApprovalRules, QuoteApprovalSteps, ApprovalLogs)
10. Kiến trúc & danh mục API (1 slide)
11. **Demo** (chuyển sang trình duyệt)
12. Kiểm thử: bảng tổng hợp 75 TC + ma trận truy vết
13. Hạn chế của PoC & hướng phát triển
14. Kết luận & cảm ơn
