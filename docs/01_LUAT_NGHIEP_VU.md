# ĐẶC TẢ LUẬT NGHIỆP VỤ & BẢNG QUYẾT ĐỊNH PHÂN LUỒNG PHÊ DUYỆT

> Tài liệu thuộc Hồ sơ SRS của đề tài B2B-SAMS (GR2 — HK 20261).
> Phiên bản: 1.1 — 01/12/2026 (bổ sung BR-05 → BR-07: sửa báo giá bản nháp).
> Mục đích: chuẩn hóa toàn bộ quy tắc nghiệp vụ thành các luật có mã định danh (BR-xx) để có thể truy vết sang Use Case, mã nguồn và Test Case. Khi tài liệu khác mâu thuẫn với tài liệu này, **tài liệu này là chuẩn**.

---

## 1. Định nghĩa các đại lượng tiền tệ

Mọi giá trị tiền được tính bằng VNĐ và **làm tròn đến đồng** (`round`) tại mỗi bước lưu trữ.

| Ký hiệu | Tên | Công thức |
|---|---|---|
| `P_i` | Đơn giá đóng băng dòng *i* | = `Products.UnitPrice` **tại thời điểm tạo báo giá** (BR-01) |
| `Q_i` | Số lượng dòng *i* | Số nguyên ≥ 1 |
| `d_i` | Chiết khấu dòng (%) | 0 ≤ `d_i` ≤ 100 |
| `ListTotal` | Tổng giá niêm yết | Σ `P_i × Q_i` |
| `LineTotal_i` | Thành tiền dòng | `P_i × Q_i × (1 − d_i/100)` |
| `SubTotal` | Tổng tiền hàng (sau CK dòng) | Σ `LineTotal_i` |
| `D` | Chiết khấu chung (%) | 0 ≤ `D` ≤ 100 |
| `DiscountAmount` | Tiền chiết khấu chung | `SubTotal × D/100` |
| **`NetAmount`** | **Giá trị sau chiết khấu, chưa VAT** | `SubTotal − DiscountAmount` |
| `TaxAmount` | Thuế GTGT | `NetAmount × 10%` |
| `FinalAmount` | Tổng thanh toán | `NetAmount + TaxAmount` |
| **`EffDisc`** | **Chiết khấu hiệu dụng tổng (%)** | `(ListTotal − NetAmount) / ListTotal × 100` (làm tròn 2 chữ số) |
| `GrossMargin` | Biên lợi nhuận gộp (%) | `(NetAmount − Σ CostPrice_i × Q_i) / NetAmount × 100` |

**Ví dụ:** 3 × 45.000.000 đ với CK dòng 5%, cộng 1 × 120.000.000 đ, rồi CK chung 15%.
- `ListTotal` = 255.000.000
- `SubTotal` = 128.250.000 + 120.000.000 = 248.250.000
- `NetAmount` = 248.250.000 × 0,85 = 211.012.500
- `EffDisc` = (255.000.000 − 211.012.500) / 255.000.000 = **17,25 %**

Nếu chỉ xét chiết khấu chung (15%), ta bỏ sót phần chiết khấu dòng. Đây là lý do BR-11 dùng `EffDisc`.

---

## 2. Danh mục Luật nghiệp vụ (Business Rules)

### 2.1. Nhóm Tính giá & Đóng băng giá

| Mã | Luật |
|---|---|
| **BR-01** | Khi tạo báo giá, đơn giá bán và giá vốn của từng sản phẩm được **sao chép (snapshot)** vào `QuoteDetails`. Mọi thay đổi giá niêm yết sau đó **không** làm thay đổi báo giá đã lập. |
| **BR-02** | Báo giá phải có ít nhất 1 dòng sản phẩm. Số lượng là số nguyên ≥ 1. Chiết khấu dòng và chiết khấu chung nằm trong khoảng [0, 100] %. |
| **BR-03** | Thuế GTGT áp dụng cố định 10% trên `NetAmount`. |
| **BR-04** | Mọi giá trị tiền được làm tròn đến đồng khi lưu. |
| **BR-05** | Chỉ báo giá **DRAFT** (bản gốc V1 hoặc phiên bản V2, V3…) mới được chỉnh sửa, và chỉ **người lập** mới được sửa. Khi sửa, **khách hàng và cơ hội bán hàng không được thay đổi**; muốn đổi khách hàng thì lập báo giá mới. |
| **BR-06** | Khi sửa bản nháp, sản phẩm **đã có** trong báo giá **giữ nguyên đơn giá và giá vốn đã đóng băng**. Sản phẩm **thêm mới** được đóng băng theo giá niêm yết **tại thời điểm sửa**. Nhờ vậy phiên bản V2 không bị "trôi giá" so với V1 trong cùng một chuỗi đàm phán. |
| **BR-07** | Sau khi sửa, hệ thống tính lại toàn bộ các đại lượng ở Mục 1 (áp dụng BR-02 → BR-04). Hạn hiệu lực được tính lại bằng ngày sửa + số ngày hiệu lực, và hệ thống ghi nhật ký hành động **EDIT** kèm giá trị và chiết khấu trước/sau khi sửa. |
| **BR-08** | Chỉ **Sales Executive** và **Sales Manager** được lập báo giá (theo ma trận RBAC). Director và Admin không lập báo giá. |
| **BR-09** | Báo giá luôn gắn một **khách hàng**. Báo giá **có thể** gắn một cơ hội bán hàng; nếu có thì cơ hội đó **phải thuộc đúng khách hàng** của báo giá. Không gắn cơ hội nghĩa là báo giá trực tiếp. |

### 2.2. Nhóm Phân luồng phê duyệt (Approval Routing)

| Mã | Luật |
|---|---|
| **BR-10** | Ngưỡng **giá trị** của luật duyệt được so sánh với **`NetAmount`** (sau mọi chiết khấu, **chưa gồm VAT**). Lý do: VAT là khoản nộp ngân sách, không phản ánh rủi ro kinh doanh, và nếu thuế suất thay đổi thì ngưỡng không bị lệch. |
| **BR-11** | Ngưỡng **chiết khấu** được so sánh với **`EffDisc`** (chiết khấu hiệu dụng tổng, gồm cả CK dòng và CK chung). Điều này chặn việc lách luật bằng cách dồn chiết khấu vào từng dòng. |
| **BR-12** | **Ngữ nghĩa ma trận luật:** mỗi dòng luật là **một điều kiện VÀ**: `MinAmount ≤ NetAmount < MaxAmount` **và** `MinDiscountRate ≤ EffDisc < MaxDiscountRate`. Các dòng luật nối với nhau bằng **HOẶC**. Một báo giá phải đi qua **mọi cấp (StepOrder) có ít nhất một luật khớp**. |
| **BR-13** | Khoảng giá trị là **nửa mở [Min, Max)**. `Max = NULL` nghĩa là không giới hạn trên. Nhờ vậy không có "khe hở" giữa hai ngưỡng (ví dụ 9,99% và 10%). |
| **BR-14** | Các cấp duyệt thực hiện **tuần tự** theo `StepOrder` tăng dần. Cấp sau chỉ được mở khi cấp trước đã APPROVE. |
| **BR-15** | **Mặc định an toàn:** nếu không có luật nào khớp (ví dụ Admin tắt hết luật), báo giá phải duyệt **đủ 2 cấp** (Manager → Director). |
| **BR-16** | **Đóng băng lộ trình duyệt:** tại thời điểm **Submit**, danh sách các cấp duyệt được tính một lần và lưu vào báo giá. Việc Admin sửa luật sau đó **chỉ áp dụng cho báo giá nộp sau**, không làm thay đổi báo giá đang chờ duyệt. |

**Cấu hình mặc định của ma trận luật** (thể hiện chính sách "≥ 50 triệu **HOẶC** CK ≥ 10% thì duyệt 2 cấp"):

| RuleID | Tên luật | NetAmount | EffDisc | StepOrder | Vai trò duyệt |
|---|---|---|---|---|---|
| R1 | Mọi báo giá phải qua Trưởng phòng | [0, ∞) | [0, ∞) | 1 | Sales Manager |
| R2 | Đơn hàng giá trị lớn | [50.000.000, ∞) | [0, ∞) | 2 | Director / Finance |
| R3 | Chiết khấu sâu | [0, ∞) | [10, ∞) | 2 | Director / Finance |

### 2.3. Nhóm Thẩm quyền phê duyệt

| Mã | Luật |
|---|---|
| **BR-20** | Người duyệt một cấp phải có **đúng vai trò** `RequiredRole` của cấp đó, **hoặc** đang được **ủy quyền hợp lệ** (BR-60) bởi một người có vai trò đó. |
| **BR-21** | **Director chỉ duyệt Cấp 2.** Director không được duyệt thay hay duyệt vượt Cấp 1, trừ khi được Manager ủy quyền theo BR-60. |
| **BR-22** | **Cấm tự duyệt:** người lập báo giá không được thực hiện APPROVE / REJECT / REQUEST_REVISION trên báo giá của chính mình. |
| **BR-23** | **Phân tách trách nhiệm:** một người không được APPROVE hai cấp khác nhau của cùng một báo giá, kể cả qua ủy quyền. |
| **BR-24** | REJECT bắt buộc nhập lý do tối thiểu 5 ký tự. REQUEST_REVISION bắt buộc nhập nội dung yêu cầu tối thiểu 5 ký tự. |

### 2.4. Nhóm Vòng đời báo giá

| Mã | Luật |
|---|---|
| **BR-30** | Chỉ **người lập** mới được nộp duyệt (Submit) báo giá, và chỉ khi báo giá ở trạng thái DRAFT. |
| **BR-31** | REJECTED là trạng thái **kết thúc vĩnh viễn**. Muốn đàm phán tiếp, Sales phải lập báo giá mới (mã mới). |
| **BR-32** | **Hết hạn:** báo giá ở trạng thái DRAFT, PENDING_Lx hoặc APPROVED (chưa sinh hợp đồng) mà ngày hiện tại **> `ValidUntil`** sẽ tự động chuyển sang **EXPIRED**. Báo giá EXPIRED không thể duyệt, nộp hay sinh hợp đồng. |
| **BR-33** | Mọi chuyển trạng thái phải tuân theo Bảng chuyển trạng thái ở Mục 4. Chuyển trạng thái nào không có trong bảng đều bị từ chối. |

### 2.5. Nhóm Phiên bản (Versioning)

| Mã | Luật |
|---|---|
| **BR-40** | Chỉ báo giá ở trạng thái **REVISION_REQUESTED** mới được tạo phiên bản mới, và chỉ người lập mới được tạo. |
| **BR-41** | Phiên bản mới có `VersionNumber` = bản cũ + 1, `ParentQuoteID` = ID bản cũ, trạng thái DRAFT, giữ nguyên mã báo giá (`QuoteCode`). Bản cũ chuyển sang **REVISED** và không thể sửa đổi. |
| **BR-42** | Phiên bản mới có hạn hiệu lực mới = ngày tạo phiên bản + số ngày hiệu lực của bản gốc. |

### 2.6. Nhóm Hợp đồng

| Mã | Luật |
|---|---|
| **BR-50** | Chỉ báo giá **APPROVED** (và chưa hết hạn) mới được sinh hợp đồng. Quan hệ báo giá – hợp đồng là **1–1**. |
| **BR-51** | Chỉ **Director / Finance** được sinh và ký hợp đồng (người ký = `SignerID`). |
| **BR-52** | Giá trị hợp đồng = `FinalAmount` của báo giá (đã gồm VAT). |

### 2.7. Nhóm Ủy quyền (Delegation)

| Mã | Luật |
|---|---|
| **BR-60** | Chỉ **Manager** hoặc **Director** được tạo ủy quyền. Người nhận ủy quyền phải là người dùng khác và đang hoạt động. |
| **BR-61** | `EndDate ≥ StartDate`. Ủy quyền chỉ có hiệu lực khi `StartDate ≤ hôm nay ≤ EndDate` và `IsActive = TRUE`. |
| **BR-62** | Người được ủy quyền duyệt **với vai trò của người ủy quyền**. Nhật ký ghi rõ "duyệt thay theo ủy quyền của …". Các luật BR-22 và BR-23 vẫn áp dụng. |

### 2.8. Nhóm Quản trị luật & Kiểm toán

| Mã | Luật |
|---|---|
| **BR-70** | Chỉ **Admin** được sửa ma trận luật. Ràng buộc: `Min ≥ 0`, `Min < Max` (khi Max khác NULL). |
| **BR-71** | Mọi hành động SUBMIT, APPROVE, REJECT, REQUEST_REVISION, tạo phiên bản và hết hạn đều phải ghi vào `ApprovalLogs` (ai, lúc nào, cấp nào, hành động gì, ghi chú). Nhật ký **chỉ được thêm, không được sửa hay xóa**. |

---

## 3. Bảng quyết định phân luồng (Decision Table)

Áp dụng cấu hình mặc định R1–R3 ở Mục 2.2.

| # | Điều kiện C1: `NetAmount ≥ 50tr` | Điều kiện C2: `EffDisc ≥ 10%` | Luật khớp | Số cấp | Lộ trình duyệt |
|---|:---:|:---:|---|:---:|---|
| D1 | Sai | Sai | R1 | 1 | Manager |
| D2 | Đúng | Sai | R1, R2 | 2 | Manager → Director |
| D3 | Sai | Đúng | R1, R3 | 2 | Manager → Director |
| D4 | Đúng | Đúng | R1, R2, R3 | 2 | Manager → Director |
| D5 | Không có luật nào bật | | — | 2 | Manager → Director (BR-15) |

### 3.1. Giá trị biên bắt buộc kiểm thử

| Mã TC | NetAmount (đ) | EffDisc (%) | Kết quả mong đợi | Lý do |
|---|---:|---:|---|---|
| TC-B01 | 49.999.999 | 0 | 1 cấp | Ngay dưới ngưỡng tiền |
| TC-B02 | 50.000.000 | 0 | 2 cấp | Đúng ngưỡng (biên trái được tính vào) |
| TC-B03 | 10.000.000 | 9,99 | 1 cấp | Ngay dưới ngưỡng CK |
| TC-B04 | 10.000.000 | 10 | 2 cấp | Đúng ngưỡng CK |
| TC-B05 | 49.999.999 | 9,99 | 1 cấp | Cả hai ngay dưới ngưỡng |
| TC-B06 | 0 | 0 | 1 cấp | Giá trị tối thiểu |
| TC-B07 | 45.000.000 (chưa VAT) → 49.500.000 (gồm VAT) | 0 | 1 cấp | Chứng minh BR-10: không tính VAT |
| TC-B08 | CK chung 5% + CK dòng 6% → EffDisc 10,7% | 10,7 | 2 cấp | Chứng minh BR-11: chặn lách luật |

---

## 4. Bảng chuyển trạng thái báo giá (State Transition Table)

| Trạng thái hiện tại | Sự kiện / Hành động | Tác nhân | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (chưa có) | Tạo báo giá | Sales/Manager | BR-01, BR-02 | DRAFT |
| DRAFT | Sửa bản nháp | Người lập | BR-05 → BR-07 | DRAFT |
| DRAFT | Submit | Người lập | BR-30; tính lộ trình duyệt (BR-16) | PENDING_L*k* (k = cấp đầu tiên) |
| PENDING_L*k* | APPROVE | Người có thẩm quyền cấp *k* | BR-20 → BR-23; còn cấp sau | PENDING_L*(k+1)* |
| PENDING_L*k* | APPROVE | Người có thẩm quyền cấp *k* | BR-20 → BR-23; là cấp cuối | APPROVED |
| PENDING_L*k* | REJECT | Người có thẩm quyền cấp *k* | BR-24 | REJECTED *(kết thúc)* |
| PENDING_L*k* | REQUEST_REVISION | Người có thẩm quyền cấp *k* | BR-24 | REVISION_REQUESTED |
| REVISION_REQUESTED | Tạo phiên bản mới | Người lập | BR-40 → BR-42 | REVISED *(bản cũ)* + DRAFT *(bản mới)* |
| APPROVED | Sinh hợp đồng | Director | BR-50, BR-51 | CONTRACT_GENERATED *(kết thúc)* |
| DRAFT / PENDING_L*k* / APPROVED | Quá `ValidUntil` | Hệ thống | BR-32 | EXPIRED *(kết thúc)* |

Trạng thái kết thúc: **REJECTED, REVISED, CONTRACT_GENERATED, EXPIRED**.

---

## 5. Truy vết luật → mã nguồn

| Luật | Vị trí hiện thực |
|---|---|
| BR-01 → BR-04, BR-08, BR-09 | `ApprovalEngine.priceQuote`, `createQuote` |
| BR-05 → BR-07 | `ApprovalEngine.updateQuote` (`PUT /api/quotes/:id`) |
| BR-10 → BR-15 | `ApprovalEngine.evaluateRules`, `computeRuleInputs` |
| BR-16 | `ApprovalEngine.submitQuote` (lưu `approvalSteps`) |
| BR-20 → BR-24, BR-62 | `ApprovalEngine.checkApprovalPermission`, `processApproval` |
| BR-30, BR-31, BR-33 | `submitQuote`, `processApproval` |
| BR-32 | `ApprovalEngine.expireIfOverdue`, `expireOverdueQuotes` |
| BR-40 → BR-42 | `ApprovalEngine.createRevision` |
| BR-50 → BR-52 | `ApprovalEngine.generateContract` |
| BR-60, BR-61 | `POST /api/delegations` (`server.js`) |
| BR-70 | `PUT /api/rules/:id` (`server.js`) |
| BR-71 | Mọi hàm ghi `approvalLogs` |

Toàn bộ các luật trên được kiểm thử tự động trong `tests/businessRules.test.js` (chạy bằng `npm test`).

---

## 6. Vấn đề còn mở / Giới hạn của bản PoC

| # | Vấn đề | Hướng xử lý |
|---|---|---|
| ~~O-1~~ | ~~Chưa có chức năng sửa báo giá DRAFT, nên V2 bị sao chép y nguyên từ V1.~~ | **Đã giải quyết** bằng BR-05 → BR-07 (`PUT /api/quotes/:id` và form "Sửa bản nháp"). |
| O-2 | Khi **Manager tự lập báo giá**, BR-22 cấm tự duyệt, nên Cấp 1 cần một Manager khác hoặc người được ủy quyền. Dữ liệu demo chỉ có 1 Manager. | Ghi nhận là giới hạn. Có thể thêm luật "cấp duyệt nhảy lên cấp kế tiếp" ở phiên bản sau. |
| O-3 | Nếu nhiều luật **cùng StepOrder nhưng khác vai trò** cùng khớp, engine lấy vai trò của luật có RuleID nhỏ nhất. | Admin cần cấu hình nhất quán; có thể thêm ràng buộc kiểm tra khi lưu luật. |
| O-4 | Tác nhân "Hệ thống" (khi hết hạn) được ghi log với `ApproverID = NULL`. | Đã cho phép NULL trong `schema.sql`. |
