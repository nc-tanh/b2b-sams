# BIÊN BẢN KIỂM THỬ & MA TRẬN TRUY VẾT

> Tài liệu thuộc Hồ sơ đề tài B2B-SAMS (GR2 — HK 20261). Phiên bản 1.0 — 01/12/2026.
> Đối chiếu: luật nghiệp vụ `docs/01_LUAT_NGHIEP_VU.md`; Use Case ở Phần 5 của báo cáo.

---

## 1. Phạm vi & Phương pháp

| Mức kiểm thử | Đối tượng | Kỹ thuật thiết kế test case | Công cụ |
|---|---|---|---|
| **Đơn vị (Unit)** | `ApprovalEngine`: tính giá, phân luồng, thẩm quyền, vòng đời, phiên bản, ủy quyền | Phân vùng tương đương; **giá trị biên**; **bảng quyết định**; **chuyển trạng thái** | `node:test` — `tests/businessRules.test.js` |
| **Tích hợp (Integration)** | REST API: phân quyền, kiểm tra đầu vào, luồng đầu–cuối | Kiểm thử theo luật ở tầng API, mã HTTP trả về | `node:test` + `fetch` — `tests/api.test.js` |
| **Chấp nhận (Acceptance)** | Giao diện web: 5 kịch bản PoC và các luồng giao diện chính | Kịch bản nghiệp vụ đầu–cuối | Trình duyệt, chạy thủ công / 1-click |

**Môi trường:** Node.js 24, Windows 11. Kiểm thử tự động chạy bằng `npm test` trên **file dữ liệu tạm** (biến môi trường `B2B_SAMS_DB_FILE`), không ảnh hưởng dữ liệu demo. Mỗi test khởi tạo lại dữ liệu mẫu (`db.reset()`) nên các test độc lập với nhau.

**Tài khoản dữ liệu mẫu:** #1, #2 Sales · #3 Manager · #4 Director · #5 Admin. Sản phẩm #1 giá 18.500.000 đ; #2 giá 45.000.000 đ; #3 giá 120.000.000 đ; #5 giá 35.000.000 đ.

---

## 2. Danh sách Test case

Cột **Tự động** ghi tên test tương ứng: **U** = `businessRules.test.js`, **A** = `api.test.js`, **M** = kiểm thử thủ công trên giao diện.

### 2.1. Giá trị biên & Bảng quyết định phân luồng (UC04)
| Mã | Mục tiêu | Đầu vào (NetAmount / EffDisc) | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-B01 | Ngay dưới ngưỡng tiền | 49.999.999 / 0% | 1 cấp | BR-12, BR-13 | PASS | U: TC-B01..B06 |
| TC-B02 | Đúng ngưỡng tiền (biên trái tính vào) | 50.000.000 / 0% | 2 cấp | BR-13 | PASS | U |
| TC-B03 | Ngay dưới ngưỡng CK | 10.000.000 / 9,99% | 1 cấp | BR-13 | PASS | U |
| TC-B04 | Đúng ngưỡng CK | 10.000.000 / 10% | 2 cấp | BR-13 | PASS | U |
| TC-B05 | Cả hai ngay dưới ngưỡng | 49.999.999 / 9,99% | 1 cấp | BR-12 | PASS | U |
| TC-B06 | Giá trị tối thiểu | 0 / 0% | 1 cấp | BR-12 | PASS | U |
| TC-B07 | Ngưỡng tính trên giá chưa VAT | 1 × 45tr → Net 45tr, Final 49,5tr | 1 cấp | BR-10 | PASS | U: TC-B07 |
| TC-B08 | Chặn lách luật bằng CK dòng | CK dòng 6% + CK chung 5% → EffDisc 10,7% | 2 cấp | BR-11 | PASS | U: TC-B08 |
| TC-QD1 | Bảng quyết định D1 | 30tr / 5% | Manager | BR-12 | PASS | U: Bảng quyết định |
| TC-QD2 | D2 — chỉ vượt ngưỡng tiền | 80tr / 5% | Manager → Director | BR-12 | PASS | U |
| TC-QD3 | D3 — chỉ vượt ngưỡng CK | 30tr / 15% | Manager → Director | BR-12 | PASS | U |
| TC-QD4 | D4 — vượt cả hai | 270tr / 15% | Manager → Director | BR-12 | PASS | U |
| TC-QD5 | D5 — tắt hết luật | bất kỳ | Mặc định 2 cấp | BR-15 | PASS | U: D5 / BR-15 |
| TC-R04 | Admin đổi ngưỡng, động cơ áp dụng ngay cho đánh giá mới | R2 = 60tr; thử 55tr | 1 cấp; Max để trống = ∞ | BR-13, BR-70 | PASS | A: TC-R04 |

### 2.2. Lập báo giá & Tính giá (UC03)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-P01 | Tính tiền đúng theo ví dụ tài liệu | 3×45tr (CK dòng 5%) + 1×120tr, CK chung 15% | ListTotal 255.000.000; SubTotal 248.250.000; Net 211.012.500; EffDisc 17,25% | BR-03, BR-04, BR-11 | PASS | U: Ví dụ tính tay |
| TC-P02 | Báo giá rỗng | items = [] | Lỗi BR-02 | BR-02 | PASS | U: BR-02 |
| TC-P03 | Số lượng 0 | SL = 0 | Lỗi BR-02 | BR-02 | PASS | U |
| TC-P04 | Số lượng không nguyên | SL = 1,5 | Lỗi BR-02 | BR-02 | PASS | U |
| TC-P05 | CK dòng âm | −1% | Lỗi BR-02 | BR-02 | PASS | U |
| TC-P06 | CK chung > 100% | 120% | Lỗi BR-02 | BR-02 | PASS | U |
| TC-P07 | Đóng băng giá | Lập báo giá, rồi đổi giá SP#1 lên 30tr | Snapshot vẫn 18.500.000 | BR-01 | PASS | U: BR-01 |
| TC-P08 | Director không lập báo giá | Director lập | Lỗi BR-08 | BR-08 | PASS | U: BR-08 |
| TC-P09 | Admin không lập báo giá | Admin lập | Lỗi BR-08 | BR-08 | PASS | U |
| TC-P10 | Manager lập báo giá hỗ trợ | Manager lập | Thành công | BR-08 | PASS | U |
| TC-P11 | Cơ hội không thuộc khách hàng | Khách hàng #4 + cơ hội #1 (của KH #1) | Lỗi BR-09 | BR-09 | PASS | U: BR-09 |
| TC-P12 | Báo giá trực tiếp | Khách hàng #4, không chọn cơ hội | Thành công, `opportunityId = null` | BR-09 | PASS | U |

### 2.3. Sửa bản nháp (UC03 — luồng A)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-E01 | Người khác sửa | Manager sửa báo giá của Sales | Lỗi BR-05 | BR-05 | PASS | U: BR-05 |
| TC-E02 | Sửa sau khi đã nộp | Nộp duyệt, rồi sửa | Lỗi BR-05 | BR-05 | PASS | U |
| TC-E03 | Giữ giá đóng băng của SP đã có | Đổi giá SP#1 lên 30tr, rồi sửa SL | Đơn giá SP#1 vẫn 18,5tr | BR-06 | PASS | U: BR-06 |
| TC-E04 | SP mới lấy giá hiện hành | Thêm SP#5 sau khi giá đổi thành 36tr | Đơn giá SP#5 = 36tr | BR-06 | PASS | U |
| TC-E05 | Tính lại tiền & lộ trình, ghi log | 3×18,5tr CK 12% → 2×18,5tr CK 5% | Net 35.150.000; Final 38.665.000; 2 cấp → 1 cấp; có log EDIT | BR-07 | PASS | U: BR-07 |
| TC-E06 | Không sửa được báo giá quá hạn | ValidUntil = 2020-01-01 | Bị từ chối | BR-05, BR-32 | PASS | U: BR-32 |
| TC-E07 | Form sửa trên giao diện | Bấm "Sửa" → đổi SL & CK → Lưu | Khách hàng bị khóa; giá có 🔒; xem trước luồng đổi từ 2 cấp → 1 cấp; form trở lại chế độ lập mới sau khi lưu | BR-05 → BR-07 | PASS | M |

### 2.4. Nộp duyệt & Thẩm định (UC04, UC05)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-A01 | Chỉ người lập được nộp | Manager nộp báo giá của Sales | Lỗi BR-30 | BR-30 | PASS | U: Luồng 2 cấp |
| TC-A02 | Nộp → đóng băng lộ trình | Sales nộp báo giá 211tr / 17,25% | PENDING_L1; lộ trình 2 bước được lưu | BR-14, BR-16 | PASS | U |
| TC-A03 | Director không duyệt Cấp 1 | Director APPROVE ở PENDING_L1 | Lỗi BR-21 | BR-20, BR-21 | PASS | U; A: TC-S10 |
| TC-A04 | Cấm tự duyệt | Sales APPROVE báo giá của mình | Lỗi BR-22 | BR-22 | PASS | U |
| TC-A05 | Manager duyệt Cấp 1 | Manager APPROVE | PENDING_L2 | BR-14 | PASS | U |
| TC-A06 | Một người không duyệt 2 cấp | Manager APPROVE tiếp ở PENDING_L2 | Lỗi BR-23 | BR-23 | PASS | U |
| TC-A07 | Director duyệt Cấp 2 | Director APPROVE | APPROVED | BR-14 | PASS | U |
| TC-A08 | Sửa luật không ảnh hưởng báo giá đang chờ | Nộp 37tr (1 cấp) → hạ ngưỡng R2 xuống 30tr → Manager duyệt | APPROVED sau 1 cấp | BR-16 | PASS | U: BR-16 |
| TC-A09 | Luật mới áp dụng cho báo giá nộp sau | Báo giá 37tr mới sau khi hạ ngưỡng | 2 cấp | BR-16 | PASS | U |
| TC-A10 | Từ chối thiếu lý do | Lý do "abc" | Lỗi BR-24 | BR-24 | PASS | U: BR-24, BR-31 |
| TC-A11 | Từ chối hợp lệ | Lý do đủ dài | REJECTED; lưu RejectReason | BR-24 | PASS | U |
| TC-A12 | REJECTED là kết thúc | APPROVE báo giá đã REJECTED | Lỗi "không ở trạng thái chờ duyệt" | BR-31, BR-33 | PASS | U |
| TC-A13 | Yêu cầu sửa thiếu nội dung | Nội dung rỗng | Lỗi BR-24 | BR-24 | PASS | U: BR-40 → BR-42 |
| TC-A14 | Bàn duyệt theo thẩm quyền thực tế | Đăng nhập Director khi chỉ có báo giá chờ Cấp 1 | Không có báo giá trong bàn duyệt; mở chi tiết thấy lý do 🔒, không có nút duyệt | BR-21 | PASS | M; A: TC-S10 (`canAct`) |

### 2.5. Phiên bản (UC03 — luồng B)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-V01 | Chỉ người lập tạo phiên bản | Manager tạo V2 | Lỗi BR-40 | BR-40 | PASS | U: BR-40 → BR-42 |
| TC-V02 | Thuộc tính của V2 | Sales tạo V2 | V1 REVISED; V2 DRAFT, Version 2, Parent = V1, cùng QuoteCode | BR-41 | PASS | U |
| TC-V03 | Không tạo phiên bản từ bản REVISED | Tạo V3 từ V1 | Lỗi BR-40 | BR-40 | PASS | U |
| TC-V04 | Sửa V2 rồi nộp lại | V2: SL 2, CK 5% → nộp | Động cơ đánh giá lại: 1 cấp, PENDING_L1 | BR-07, BR-16 | PASS | U |
| TC-V05 | Giao diện tạo V2 | Bấm "Khởi tạo Version 2" | Form sửa mở ngay, hiện yêu cầu chỉnh sửa của cấp trên | BR-40 | PASS | M |

### 2.6. Hết hạn (BR-32)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-X01 | Nộp báo giá quá hạn | ValidUntil = 2020-01-01, nộp | Lỗi BR-32; EXPIRED; log EXPIRE với ApproverID = NULL | BR-32, BR-71 | PASS | U: BR-32 |

### 2.7. Ủy quyền (UC06)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-G01 | Duyệt thay theo ủy quyền | Manager ủy quyền cho Sales #2 hôm nay; Sales #2 duyệt Cấp 1 | Được phép | BR-62 | PASS | U: BR-60 → BR-62 |
| TC-G02 | Log ghi rõ ủy quyền | Xem log của bước trên | "duyệt thay theo ủy quyền của Trần Thị Bích Ngọc" | BR-62 | PASS | U |
| TC-G03 | Không duyệt 2 cấp qua ủy quyền | Sales #2 có thêm ủy quyền của Director, duyệt tiếp Cấp 2 | Lỗi BR-23 | BR-23 | PASS | U |
| TC-G04 | Ủy quyền hết hạn | EndDate = 2020-01-01 | Không còn quyền | BR-61 | PASS | U |
| TC-G05 | Sales không được tạo ủy quyền | POST /delegations với vai trò Sales | HTTP 403 | BR-60 | PASS | A: TC-G05 |
| TC-G06 | Không tự ủy quyền | Manager ủy quyền cho chính mình | HTTP 400 | BR-60 | PASS | A: TC-G06 |
| TC-G07 | Ngày không hợp lệ | EndDate < StartDate | HTTP 400 | BR-61 | PASS | A: TC-G07 |
| TC-G08 | Ủy quyền hợp lệ | Manager → Sales #2, hôm nay | HTTP 200 | BR-60, BR-61 | PASS | A: TC-G08 |

### 2.8. Hợp đồng (UC07) & Quản trị (UC08)
| Mã | Mục tiêu | Dữ liệu / Bước | Kết quả mong đợi | Luật | Kết quả | Tự động |
|---|---|---|---|---|:---:|---|
| TC-C01 | Sales không sinh hợp đồng | Sales sinh hợp đồng | Lỗi BR-51 | BR-51 | PASS | U: Luồng 2 cấp |
| TC-C02 | Director sinh hợp đồng | Director sinh từ báo giá APPROVED | CONTRACT_GENERATED; giá trị = FinalAmount; người ký = Director | BR-50 → BR-52 | PASS | U; A: TC-S10 |
| TC-R01 | Manager không sửa luật | PUT /rules/2 | HTTP 403 | BR-70 | PASS | A: TC-R01 |
| TC-R02 | Ngưỡng âm | minAmount = −5 | HTTP 400 | BR-70 | PASS | A: TC-R02 |
| TC-R03 | Min ≥ Max | 80tr / 70tr | HTTP 400 | BR-70 | PASS | A: TC-R03 |
| TC-R05 | Sales không đổi giá niêm yết | PUT /products/1/price | HTTP 403 | Ma trận RBAC | PASS | A: TC-R05 |
| TC-R06 | Giá niêm yết không hợp lệ | newPrice = 0 | HTTP 400 | — | PASS | A: TC-R06 |

### 2.9. Kịch bản chấp nhận (PoC) & Phạm vi dữ liệu
| Mã | Kịch bản | Kết quả mong đợi | Kết quả | Tự động |
|---|---|---|:---:|---|
| TC-S01 | KC1 — Đơn tiêu chuẩn: 2 × SP#1, CK 5% | Duyệt 1 cấp (Manager) | PASS | M (1-click) |
| TC-S02 | KC2 — Đơn lớn / CK sâu: 211tr, EffDisc 17,25% | Duyệt 2 cấp Manager → Director | PASS | M (1-click) |
| TC-S03 | KC3 — Yêu cầu sửa → V2 giảm SL & CK → nộp lại | V1 REVISED; V2 chỉ còn 1 cấp | PASS | M (1-click) |
| TC-S04 | KC4 — Từ chối CK 35% kèm lý do | REJECTED, lý do trong nhật ký | PASS | M (1-click) |
| TC-S05 | KC5 — Đổi giá niêm yết sau khi lập báo giá | Giá trong báo giá không đổi; giá niêm yết được hoàn nguyên sau kịch bản | PASS | M (1-click) |
| TC-S10 | Luồng đầu–cuối qua API | Lập → nộp → Director bị chặn ở Cấp 1 → Manager → Director → hợp đồng | PASS | A: TC-S10 |
| TC-S11 | Phạm vi dữ liệu Owner | Sales #2 chỉ thấy báo giá của mình | PASS | A: TC-S11 |

---

## 3. Tổng hợp kết quả

| Nhóm | Số test case | PASS | FAIL |
|---|:---:|:---:|:---:|
| 2.1 Giá trị biên & bảng quyết định | 14 | 14 | 0 |
| 2.2 Lập báo giá & tính giá | 12 | 12 | 0 |
| 2.3 Sửa bản nháp | 7 | 7 | 0 |
| 2.4 Nộp duyệt & thẩm định | 14 | 14 | 0 |
| 2.5 Phiên bản | 5 | 5 | 0 |
| 2.6 Hết hạn | 1 | 1 | 0 |
| 2.7 Ủy quyền | 8 | 8 | 0 |
| 2.8 Hợp đồng & quản trị | 7 | 7 | 0 |
| 2.9 Kịch bản chấp nhận | 7 | 7 | 0 |
| **Tổng** | **75** | **75** | **0** |

Trong đó **67 test case được tự động hóa** (gom trong 31 test của `npm test`: 19 unit + 12 tích hợp API) và **8 test case kiểm thử thủ công trên giao diện** (5 kịch bản PoC, TC-E07, TC-A14, TC-V05).

**Chưa kiểm thử:** hiệu năng (NFR-06, chưa đo chính thức); kiểm thử giao diện tự động; các chức năng ở mức thiết kế (UC02, đăng nhập bằng mật khẩu, phạm vi dữ liệu cấp phòng ban). Xem `docs/02_PHAM_VI_POC_VA_HAN_CHE.md`.

---

## 4. Ma trận truy vết (Use Case → Luật → API → Test case)

| Use Case | Luật nghiệp vụ | API | Test case |
|---|---|---|---|
| UC01 Phân quyền | Ma trận RBAC; BR-08, BR-22, BR-30, BR-51, BR-60, BR-70 | Mọi API (kiểm tra ở server) | TC-P08 → P10, TC-A01, TC-A04, TC-C01, TC-G05, TC-R01, TC-R05, TC-S11 |
| UC02 Khách hàng | (thiết kế) | `GET /api/accounts`, `GET /api/opportunities` | — *(ngoài phạm vi PoC)* |
| UC03 Lập / sửa / phiên bản | BR-01 → BR-09, BR-40 → BR-42 | `POST /api/quotes`, `PUT /api/quotes/:id`, `POST /api/quotes/:id/revision` | TC-P01 → P12, TC-E01 → E07, TC-V01 → V05, TC-S03, TC-S05 |
| UC04 Phân luồng | BR-10 → BR-16, BR-30 | `POST /api/quotes/:id/submit`, `POST /api/rules/evaluate-test` | TC-B01 → B08, TC-QD1 → QD5, TC-A02, TC-A08, TC-A09, TC-R04, TC-S01, TC-S02 |
| UC05 Thẩm định | BR-20 → BR-24, BR-31 → BR-33 | `POST /api/quotes/:id/action`, `GET /api/quotes` (`canAct`) | TC-A03 → A14, TC-X01, TC-S04, TC-S10 |
| UC06 Ủy quyền | BR-60 → BR-62, BR-23 | `POST /api/delegations` | TC-G01 → G08 |
| UC07 Hợp đồng | BR-50 → BR-52 | `POST /api/contracts/generate` | TC-C01, TC-C02, TC-S10 |
| UC08 Cấu hình | BR-70, BR-01 | `PUT /api/rules/:id`, `PUT /api/products/:id/price` | TC-R01 → R06, TC-P07, TC-S05 |
| Kiểm toán | BR-71 | (ghi log trong mọi thao tác) | TC-E05, TC-G02, TC-X01, TC-A11 |
