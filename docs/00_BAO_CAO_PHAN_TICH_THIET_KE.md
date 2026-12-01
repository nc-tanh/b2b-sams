# BÁO CÁO MÔ TẢ & HỒ SƠ PHÂN TÍCH THIẾT KẾ HỆ THỐNG

* **Tên đề tài:** Nghiên cứu, Phân tích Nghiệp vụ và Thiết kế Hệ thống Quản lý Bán hàng B2B & Động cơ Phân luồng Phê duyệt Báo giá Doanh nghiệp (*B2B Sales & Dynamic Quote Approval Management System - B2B-SAMS*)
* **Sinh viên thực hiện:** Ngô Công Tuấn Anh
* **Mã số sinh viên:** 20235645
* **Lớp / Chương trình:** Việt Nhật 04-K68 — Viện Công nghệ Thông tin & Truyền thông — Đại học Bách khoa Hà Nội
* **Giảng viên hướng dẫn:** TS. Trần Vĩnh Đức
* **Định hướng chuyên môn:** Phân tích Nghiệp vụ (BA) & Phân tích Thiết kế Hệ thống (SA), kết hợp xây dựng Demo kiểm chứng (PoC)
* **Phiên bản tài liệu:** 2.0 — 01/12/2026

> **Ghi chú phiên bản 2.0:** Bản này thay thế bản "HOÀN CHỈNH" trước đó. Các thay đổi chính:
> - Chuẩn hóa luật phân luồng duyệt thành danh mục luật nghiệp vụ có mã (BR-xx) và sửa mâu thuẫn VÀ/HOẶC.
> - Thống nhất tên trạng thái với hệ thống (`PENDING_L1`, `PENDING_L2`…).
> - Bổ sung sơ đồ Use Case, đặc tả đủ 8 UC, từ điển dữ liệu đủ 14 bảng, 4 sơ đồ tuần tự và danh mục API.
> - Bổ sung phần kiểm thử và phần đối chiếu phạm vi bản demo.
>
> Các tài liệu chi tiết đi kèm nằm trong thư mục `docs/` của mã nguồn.

---

## MỤC LỤC
1. PHẦN 1: Tổng quan dự án & Tuyên ngôn dự án
2. PHẦN 2: Các bên liên quan & Ma trận phân quyền (RBAC)
3. PHẦN 3: Phân tích nghiệp vụ chuyên sâu & Động cơ duyệt
4. PHẦN 4: Mô hình hóa quy trình nghiệp vụ (Swimlane & State Machine)
5. PHẦN 5: Đặc tả yêu cầu phần mềm (SRS & Use Case)
6. PHẦN 6: Thiết kế cơ sở dữ liệu (ERD & Từ điển dữ liệu)
7. PHẦN 7: Kiến trúc, danh mục API & Sơ đồ tuần tự
8. PHẦN 8: Kiểm thử
9. PHẦN 9: Phạm vi bản Demo (PoC), hạn chế & hướng phát triển
10. PHẦN 10: Kế hoạch triển khai & Tiêu chí đánh giá
11. PHỤ LỤC: Danh mục tài liệu đi kèm

---

## PHẦN 1: TỔNG QUAN DỰ ÁN & TUYÊN NGÔN DỰ ÁN (PROJECT CHARTER)

### 1.1. Bối cảnh thực tế và Tính cấp thiết
Trong mô hình kinh doanh B2B (*Business-to-Business* — giao dịch giữa các doanh nghiệp), chu kỳ bán hàng phức tạp hơn nhiều so với bán lẻ B2C:
* **Giá trị giao dịch lớn, rủi ro tài chính cao:** mỗi hợp đồng có giá trị từ vài trăm triệu đến hàng chục tỷ đồng. Một sai sót nhỏ về chiết khấu hoặc biên lợi nhuận có thể gây thất thoát nghiêm trọng.
* **Đàm phán nhiều vòng:** báo giá trải qua nhiều đợt sửa đổi phạm vi và chiết khấu, nên hệ thống phải lưu vết các phiên bản.
* **Phê duyệt nhiều cấp:** báo giá phải qua Trưởng phòng Kinh doanh và Giám đốc/Kế toán trưởng tùy theo ngưỡng giá trị và tỷ lệ chiết khấu.
* **Thực trạng:** nhiều doanh nghiệp vẫn quản lý báo giá qua Excel, Email, Zalo. Hệ quả: hồ sơ bị "ngâm" làm mất cơ hội; tính sai chiết khấu; áp sai giá cũ; không truy vết được ai duyệt và vì sao duyệt.

### 1.2. Cơ sở lý thuyết về hành vi mua tổ chức (B2B)
Thiết kế hệ thống dựa trên hai mô hình kinh điển về hành vi mua của tổ chức *(cần đối chiếu trích dẫn với tài liệu tham khảo của đề tài)*:
* **Trung tâm mua hàng (Buying Center)** — Webster & Wind (1972): quyết định mua B2B do một nhóm vai trò đưa ra, gồm người sử dụng, người ảnh hưởng, người quyết định, người mua và người gác cổng thông tin. Hệ quả cho thiết kế: một khách hàng (`Accounts`) có **nhiều người liên hệ** (`Contacts`). Việc gán vai trò Buying Center cho từng người liên hệ trong mỗi cơ hội được đề xuất ở Hướng phát triển (Phần 9).
* **Tình huống mua (Buyclass / Buygrid)** — Robinson, Faris & Wind (1967): *New Task*, *Modified Rebuy*, *Straight Rebuy*, với mức độ rủi ro và độ chặt của quy trình phê duyệt khác nhau. Hệ quả cho thiết kế: luồng phê duyệt phải **cấu hình được theo luật**, không cố định một quy trình chung. Ma trận luật động (Phần 3) được thiết kế để có thể bổ sung chiều điều kiện "tình huống mua" mà không phải sửa mã nguồn.
* **Kiểm soát nội bộ:** nguyên tắc phân tách trách nhiệm (*Segregation of Duties*) và lưu vết kiểm toán (*Audit Trail*) là nền tảng cho các luật cấm tự duyệt, một người không duyệt hai cấp, và nhật ký chỉ được ghi thêm.

### 1.3. Tuyên ngôn dự án (Project Charter)
| Mục | Nội dung chi tiết |
| :--- | :--- |
| **Tên dự án** | Hệ thống Quản lý Bán hàng B2B & Luồng Phê duyệt Báo giá Doanh nghiệp (*B2B-SAMS*) |
| **Mã dự án** | HUST-GR2-20261-B2BSAMS |
| **Chủ đầu tư / Tài trợ** | Ban Giám đốc doanh nghiệp mô phỏng / Hội đồng chấm ĐHBK Hà Nội |
| **Đơn vị thực hiện** | Sinh viên Ngô Công Tuấn Anh (MSSV: 20235645 - Lớp Việt Nhật 04-K68) |
| **Giảng viên hướng dẫn** | TS. Trần Vĩnh Đức |
| **Mục tiêu cốt lõi** | 1. Xây dựng bộ Hồ sơ Phân tích & Thiết kế (SRS, luật nghiệp vụ, Swimlane, State Machine, ERD 3NF, Sequence).<br>2. Thiết kế Động cơ phê duyệt theo luật động (*Rule-based Approval Engine*).<br>3. Phát triển Web Demo (PoC) kiểm chứng tính đúng đắn của thiết kế, có kiểm thử tự động. |
| **Phạm vi (In-Scope)** | Quản lý khách hàng & người liên hệ; Quản lý cơ hội bán hàng; Lập, sửa & quản lý phiên bản báo giá (đóng băng giá); Động cơ phân luồng duyệt theo luật động; Duyệt / Từ chối / Yêu cầu sửa / Ủy quyền / Hết hạn; Sinh hợp đồng từ báo giá đã duyệt. |
| **Ngoài phạm vi (Out-of-Scope)** | Kế toán kho (WMS); Tự động hóa tiếp thị; Cổng thanh toán trực tuyến; Cổng tự phục vụ cho khách hàng (xem Hướng phát triển). |

---

## PHẦN 2: CÁC BÊN LIÊN QUAN & MA TRẬN PHÂN QUYỀN (RBAC)

Hệ thống kết hợp **phân quyền chức năng** (được làm gì) và **phân quyền phạm vi dữ liệu** (được thấy dữ liệu nào).

### 2.1. Danh sách vai trò
1. **Sales Executive (Nhân viên Kinh doanh)**
   * *Phạm vi dữ liệu:* Owner-only — chỉ dữ liệu do mình phụ trách.
   * *Hành vi:* quản lý khách hàng và cơ hội của mình; lập, sửa bản nháp và nộp duyệt báo giá; tạo phiên bản điều chỉnh; xem và in hợp đồng của báo giá mình lập. **Không được tự duyệt.**
2. **Sales Manager (Trưởng phòng Kinh doanh)**
   * *Phạm vi dữ liệu:* Team — dữ liệu của nhân viên trong phòng ban.
   * *Hành vi:* thẩm định **Cấp 1** (Duyệt / Từ chối / Yêu cầu sửa); có thể lập báo giá hỗ trợ; ủy quyền duyệt khi vắng mặt.
3. **Director / Finance (Giám đốc / Kế toán trưởng)**
   * *Phạm vi dữ liệu:* Company — toàn công ty.
   * *Hành vi:* thẩm định **Cấp 2**; **sinh và ký hợp đồng**; ủy quyền duyệt. **Không duyệt thay Cấp 1**, trừ khi được Manager ủy quyền (BR-21).
4. **System Administrator (Quản trị hệ thống)**
   * *Phạm vi dữ liệu:* System.
   * *Hành vi:* quản lý tài khoản; cấu hình danh mục sản phẩm và giá niêm yết; **cấu hình ma trận luật duyệt**.
5. **Hệ thống (tác nhân tự động):** đánh giá luật khi nộp duyệt; tự động chuyển báo giá quá hạn sang `EXPIRED`.

### 2.2. Ma trận phân quyền
| Nghiệp vụ | Sales Executive | Sales Manager | Director / Finance | System Admin |
| :--- | :---: | :---: | :---: | :---: |
| Tạo / Sửa Khách hàng & Người liên hệ | CỦA MÌNH | TOÀN TEAM | XEM TẤT CẢ | QUẢN TRỊ |
| Quản lý Cơ hội bán hàng | CỦA MÌNH | TOÀN TEAM | XEM TẤT CẢ | QUẢN TRỊ |
| Lập / Sửa bản nháp / Tạo phiên bản báo giá | CÓ (của mình) | CÓ (hỗ trợ) | KHÔNG | KHÔNG |
| Nộp duyệt báo giá | CÓ (người lập) | CÓ (người lập) | KHÔNG | KHÔNG |
| Thẩm định Cấp 1 | KHÔNG | **CÓ** | KHÔNG (trừ ủy quyền) | KHÔNG |
| Thẩm định Cấp 2 | KHÔNG | KHÔNG | **CÓ** | KHÔNG |
| Từ chối / Yêu cầu sửa (kèm lý do) | KHÔNG | CÓ (ở Cấp 1) | CÓ (ở Cấp 2) | KHÔNG |
| Tạo ủy quyền duyệt | KHÔNG | **CÓ** | **CÓ** | KHÔNG |
| Sinh & ký Hợp đồng | XEM / IN | XEM | **CÓ** | KHÔNG |
| Cấu hình Sản phẩm & Giá niêm yết | CHỈ XEM | CHỈ XEM | CHỈ XEM | **TOÀN QUYỀN** |
| Cấu hình Ma trận luật duyệt | KHÔNG | KHÔNG | XEM | **TOÀN QUYỀN** |

Ràng buộc bổ sung: người lập không tự thẩm định báo giá của mình (BR-22); một người không duyệt hai cấp của cùng một báo giá, kể cả qua ủy quyền (BR-23).

---

## PHẦN 3: PHÂN TÍCH NGHIỆP VỤ CHUYÊN SÂU & ĐỘNG CƠ DUYỆT

### 3.1. Các đại lượng tiền tệ của báo giá
Mọi giá trị tiền tính bằng VNĐ, làm tròn đến đồng khi lưu (BR-04).

| Ký hiệu | Tên | Công thức |
|---|---|---|
| `ListTotal` | Tổng giá niêm yết | Σ đơn giá đóng băng × số lượng |
| `LineTotal_i` | Thành tiền dòng | đơn giá × SL × (1 − CK dòng) |
| `SubTotal` | Tổng tiền hàng | Σ `LineTotal_i` |
| `DiscountAmount` | Tiền chiết khấu chung | `SubTotal × CK chung` |
| **`NetAmount`** | **Giá trị sau chiết khấu, chưa VAT** | `SubTotal − DiscountAmount` |
| `TaxAmount`, `FinalAmount` | Thuế GTGT 10%, Tổng thanh toán | `NetAmount × 10%`; `NetAmount + TaxAmount` |
| **`EffDisc`** | **Chiết khấu hiệu dụng tổng** | `(ListTotal − NetAmount) / ListTotal` |
| `GrossMargin` | Biên lợi nhuận gộp | `(NetAmount − Σ giá vốn × SL) / NetAmount` |

*Ví dụ:* 3 × 45.000.000 đ (CK dòng 5%) + 1 × 120.000.000 đ, CK chung 15% → `ListTotal` = 255.000.000; `NetAmount` = 211.012.500; `EffDisc` = **17,25%**. Nếu chỉ xét CK chung (15%) sẽ bỏ sót phần CK dòng; đó là lý do dùng `EffDisc`.

### 3.2. Động cơ Phân luồng Phê duyệt theo Luật động
Module **`ApprovalEngine`** không gắn cố định điều kiện trong mã nguồn mà đọc bảng `ApprovalRules`:
* **Đầu vào của luật:** `NetAmount` (BR-10: không tính VAT, vì VAT là khoản nộp ngân sách, không phản ánh rủi ro kinh doanh) và `EffDisc` (BR-11: gộp CK dòng và CK chung, chặn việc lách luật bằng cách dồn chiết khấu vào từng dòng).
* **Ngữ nghĩa ma trận (BR-12, BR-13):** mỗi dòng luật là **một điều kiện VÀ**: `MinAmount ≤ NetAmount < MaxAmount` **và** `MinDiscountRate ≤ EffDisc < MaxDiscountRate`. Các dòng nối với nhau bằng **HOẶC**. Khoảng giá trị là nửa mở `[Min, Max)`, `Max = NULL` là không giới hạn, nên không có khe hở giữa hai ngưỡng. Báo giá phải đi qua **mọi cấp (StepOrder) có ít nhất một luật khớp**, tuần tự từ cấp nhỏ đến cấp lớn (BR-14).
* **Mặc định an toàn (BR-15):** nếu không luật nào khớp, báo giá phải duyệt đủ 2 cấp.
* **Đóng băng lộ trình (BR-16):** lộ trình được tính **một lần lúc nộp** và lưu vào `QuoteApprovalSteps`. Admin sửa luật sau đó chỉ ảnh hưởng báo giá nộp sau, không làm hỏng báo giá đang chờ duyệt.

**Cấu hình mặc định** — chính sách "≥ 50 triệu **HOẶC** chiết khấu ≥ 10% thì duyệt 2 cấp":

| RuleID | Tên luật | NetAmount | EffDisc | Cấp | Vai trò duyệt |
|---|---|---|---|:---:|---|
| R1 | Mọi báo giá qua Trưởng phòng | [0, ∞) | [0, ∞) | 1 | Sales Manager |
| R2 | Đơn hàng giá trị lớn | [50.000.000, ∞) | [0, ∞) | 2 | Director / Finance |
| R3 | Chiết khấu sâu | [0, ∞) | [10%, ∞) | 2 | Director / Finance |

**Bảng quyết định:**

| # | NetAmount ≥ 50tr | EffDisc ≥ 10% | Luật khớp | Lộ trình |
|---|:---:|:---:|---|---|
| D1 | Sai | Sai | R1 | Manager |
| D2 | Đúng | Sai | R1, R2 | Manager → Director |
| D3 | Sai | Đúng | R1, R3 | Manager → Director |
| D4 | Đúng | Đúng | R1, R2, R3 | Manager → Director |
| D5 | Không có luật nào bật | | — | Manager → Director (BR-15) |

**Khả năng mở rộng:** muốn thêm ngưỡng hoặc thêm cấp duyệt (ví dụ "chiết khấu ≥ 25% cần Hội đồng quản trị duyệt ở Cấp 3"), Admin chỉ cần thêm một dòng luật. Muốn thêm một **chiều điều kiện mới** (biên lợi nhuận, tình huống mua) thì cần thêm cột vào bảng luật, còn cơ chế VÀ/HOẶC giữ nguyên.

### 3.3. Cơ chế Đóng băng Giá (Price Freezing)
* Khi lập báo giá, đơn giá bán và giá vốn hiện hành được sao chép vào `QuoteDetails.SnapshotUnitPrice` và `SnapshotCostPrice` (BR-01). Mọi thay đổi giá niêm yết sau đó **không** làm thay đổi báo giá và hợp đồng đã lập.
* Khi sửa bản nháp, sản phẩm **đã có** giữ nguyên giá đóng băng; sản phẩm **thêm mới** lấy giá hiện hành tại thời điểm sửa (BR-06). Nhờ vậy V2 không bị "trôi giá" so với V1 trong cùng một chuỗi đàm phán.

### 3.4. Quản lý Phiên bản Báo giá (Quote Versioning)
* Một chuỗi đàm phán dùng chung mã `QuoteCode` (ví dụ `BG-2026-0042`) và phân biệt bằng `VersionNumber` (V1, V2…). Bản V1 có `ParentQuoteID = NULL`.
* Khi người duyệt **Yêu cầu sửa**, báo giá chuyển `REVISION_REQUESTED`. Người lập tạo phiên bản mới (BR-40 → BR-42):
  * bản cũ chuyển `REVISED` (chỉ đọc);
  * bản mới `VersionNumber + 1`, `ParentQuoteID` trỏ về bản cũ, trạng thái `DRAFT`, hạn hiệu lực mới;
  * người lập **sửa bản nháp** theo yêu cầu (BR-05 → BR-07) rồi nộp lại. Động cơ **đánh giá lại** lộ trình theo số liệu mới.

### 3.5. Xử lý các Tình huống Ngoại lệ
1. **Từ chối (Reject):** bắt buộc nhập lý do tối thiểu 5 ký tự (BR-24). `REJECTED` là trạng thái kết thúc; muốn bán lại phải lập báo giá mới (BR-31).
2. **Yêu cầu sửa (Request Revision):** bắt buộc ghi nội dung cần điều chỉnh, chuyển `REVISION_REQUESTED`.
3. **Ủy quyền duyệt (Delegation):** Manager hoặc Director tạo ủy quyền có thời hạn cho người khác (BR-60, BR-61). Người được ủy quyền duyệt **với vai trò của người ủy quyền**; nhật ký ghi rõ *"duyệt thay theo ủy quyền của …"* (BR-62).
4. **Hết hạn hiệu lực:** báo giá `DRAFT`, `PENDING_Lx` hoặc `APPROVED` (chưa có hợp đồng) quá `ValidUntil` tự chuyển `EXPIRED`, có log của tác nhân Hệ thống (BR-32).
   * *Thiết kế:* tác vụ quét định kỳ hằng ngày.
   * *PoC:* kiểm tra mỗi khi báo giá được truy cập hoặc thao tác.
5. **Tự duyệt và duyệt chồng cấp:** bị chặn bởi BR-22 và BR-23.

### 3.6. Danh mục Luật nghiệp vụ (tóm tắt)
Đặc tả đầy đủ (định nghĩa, lý do, giá trị biên) nằm ở tài liệu đi kèm `docs/01_LUAT_NGHIEP_VU.md`.

| Nhóm | Mã | Nội dung tóm tắt |
|---|---|---|
| Tính giá | BR-01 | Đóng băng đơn giá & giá vốn khi lập báo giá |
| | BR-02 | ≥ 1 dòng; SL nguyên ≥ 1; chiết khấu trong [0, 100]% |
| | BR-03, BR-04 | VAT 10% trên `NetAmount`; làm tròn đến đồng |
| | BR-05 → BR-07 | Chỉ người lập sửa bản DRAFT; giữ giá đóng băng cũ; tính lại & ghi log EDIT |
| | BR-08, BR-09 | Chỉ Sales/Manager lập báo giá; cơ hội (nếu có) phải thuộc đúng khách hàng |
| Phân luồng | BR-10 → BR-16 | Đầu vào `NetAmount`/`EffDisc`; VÀ trong dòng, HOẶC giữa dòng; [Min, Max); tuần tự; mặc định 2 cấp; đóng băng lộ trình |
| Thẩm quyền | BR-20 → BR-24 | Đúng vai trò hoặc ủy quyền; Director chỉ Cấp 2; cấm tự duyệt; không duyệt 2 cấp; bắt buộc lý do |
| Vòng đời | BR-30 → BR-33 | Chỉ người lập nộp; REJECTED là kết thúc; tự hết hạn; chỉ chuyển trạng thái theo bảng 4.3 |
| Phiên bản | BR-40 → BR-42 | Chỉ từ REVISION_REQUESTED, do người lập; V+1 liên kết cha; hạn hiệu lực mới |
| Hợp đồng | BR-50 → BR-52 | Chỉ từ APPROVED, quan hệ 1–1; chỉ Director ký; giá trị = `FinalAmount` |
| Ủy quyền | BR-60 → BR-62 | Chỉ Manager/Director tạo; có thời hạn hợp lệ; duyệt với vai trò người ủy quyền |
| Quản trị | BR-70, BR-71 | Chỉ Admin sửa luật, `Min < Max`; nhật ký chỉ ghi thêm |

---

## PHẦN 4: MÔ HÌNH HÓA QUY TRÌNH NGHIỆP VỤ

### 4.1. Sơ đồ quy trình phê duyệt báo giá dạng làn bơi (Swimlane)
Mỗi làn là một bên chịu trách nhiệm. Sơ đồ thể hiện luồng theo cấu hình luật mặc định.

```mermaid
flowchart TB
    subgraph L1["Nhân viên Kinh doanh (Sales)"]
        S1([Bắt đầu]) --> S2["Lập / sửa báo giá DRAFT<br/>(đóng băng giá)"]
        S2 --> S3["Gửi trình duyệt"]
        S7["Tạo phiên bản V+1<br/>và sửa theo yêu cầu"]
        S9([Kết thúc: REJECTED])
    end
    subgraph L2["Hệ thống — Động cơ luật"]
        E1["Tính NetAmount, EffDisc"] --> E2{"Đánh giá<br/>ma trận luật"}
        E2 -->|"D1: 1 cấp"| E3["Lộ trình: Manager"]
        E2 -->|"D2–D5: 2 cấp"| E4["Lộ trình: Manager → Director"]
        E3 --> E5["Đóng băng lộ trình<br/>→ PENDING_L1"]
        E4 --> E5
        E6["APPROVED"]
    end
    subgraph L3["Trưởng phòng KD (Manager)"]
        M1{"Thẩm định<br/>Cấp 1"}
    end
    subgraph L4["Giám đốc / Kế toán trưởng (Director)"]
        D1{"Thẩm định<br/>Cấp 2"}
        D2["Sinh & ký hợp đồng"] --> D3([Kết thúc: CONTRACT_GENERATED])
    end
    S3 --> E1
    E5 --> M1
    M1 -->|"Từ chối (kèm lý do)"| S9
    M1 -->|"Yêu cầu sửa"| S7
    M1 -->|"Duyệt, còn Cấp 2 → PENDING_L2"| D1
    M1 -->|"Duyệt, là cấp cuối"| E6
    D1 -->|"Duyệt"| E6
    D1 -->|"Từ chối"| S9
    D1 -->|"Yêu cầu sửa"| S7
    S7 --> S3
    E6 --> D2
```

### 4.2. Biểu đồ Máy trạng thái của Báo giá
```mermaid
stateDiagram-v2
    [*] --> DRAFT : Lập báo giá (BR-01, BR-08)
    DRAFT --> DRAFT : Sửa bản nháp (BR-05..07)
    DRAFT --> PENDING_L1 : Gửi trình duyệt (BR-30, BR-16)
    PENDING_L1 --> PENDING_L2 : Manager duyệt, còn Cấp 2
    PENDING_L1 --> APPROVED : Manager duyệt, là cấp cuối
    PENDING_L2 --> APPROVED : Director duyệt
    PENDING_L1 --> REJECTED : Từ chối
    PENDING_L2 --> REJECTED : Từ chối
    PENDING_L1 --> REVISION_REQUESTED : Yêu cầu sửa
    PENDING_L2 --> REVISION_REQUESTED : Yêu cầu sửa
    REVISION_REQUESTED --> REVISED : Tạo V+1 (bản mới bắt đầu ở DRAFT)
    APPROVED --> CONTRACT_GENERATED : Director sinh & ký hợp đồng
    DRAFT --> EXPIRED : Quá ValidUntil
    PENDING_L1 --> EXPIRED : Quá ValidUntil
    PENDING_L2 --> EXPIRED : Quá ValidUntil
    APPROVED --> EXPIRED : Quá ValidUntil
    REJECTED --> [*]
    REVISED --> [*]
    CONTRACT_GENERATED --> [*]
    EXPIRED --> [*]
```

### 4.3. Bảng chuyển trạng thái
| Trạng thái hiện tại | Hành động | Tác nhân | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| — | Lập báo giá | Sales / Manager | BR-01, BR-02, BR-08, BR-09 | DRAFT |
| DRAFT | Sửa bản nháp | Người lập | BR-05 → BR-07 | DRAFT |
| DRAFT | Gửi trình duyệt | Người lập | BR-30; tính & đóng băng lộ trình (BR-16) | PENDING_L*k* (cấp đầu tiên) |
| PENDING_L*k* | APPROVE | Có thẩm quyền cấp *k* | BR-20 → BR-23; còn cấp sau | PENDING_L*(k+1)* |
| PENDING_L*k* | APPROVE | Có thẩm quyền cấp *k* | BR-20 → BR-23; là cấp cuối | APPROVED |
| PENDING_L*k* | REJECT | Có thẩm quyền cấp *k* | BR-24 | REJECTED *(kết thúc)* |
| PENDING_L*k* | REQUEST_REVISION | Có thẩm quyền cấp *k* | BR-24 | REVISION_REQUESTED |
| REVISION_REQUESTED | Tạo phiên bản mới | Người lập | BR-40 → BR-42 | REVISED (bản cũ) + DRAFT (bản mới) |
| APPROVED | Sinh hợp đồng | Director | BR-50, BR-51 | CONTRACT_GENERATED *(kết thúc)* |
| DRAFT / PENDING_L*k* / APPROVED | Quá `ValidUntil` | Hệ thống | BR-32 | EXPIRED *(kết thúc)* |

Mọi chuyển trạng thái không có trong bảng đều bị từ chối (BR-33).

---

## PHẦN 5: ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS & USE CASE)

### 5.1. Tác nhân
| Tác nhân | Loại | Mô tả |
|---|---|---|
| Sales Executive | Chính | Lập, sửa, nộp báo giá; tạo phiên bản; quản lý khách hàng & cơ hội của mình |
| Sales Manager | Chính | Thẩm định Cấp 1; ủy quyền; có thể lập báo giá hỗ trợ |
| Director / Finance | Chính | Thẩm định Cấp 2; sinh & ký hợp đồng; ủy quyền |
| System Admin | Chính | Cấu hình ma trận luật, danh mục sản phẩm, tài khoản |
| Hệ thống (Approval Engine) | Phụ — tự động | Đánh giá luật khi nộp duyệt; tự động chuyển báo giá hết hạn |
| Khách hàng B2B | Bên ngoài | Nhận báo giá, hợp đồng (chưa tương tác trực tiếp với hệ thống — xem Hướng phát triển) |

### 5.2. Sơ đồ Use Case tổng quát
```mermaid
flowchart LR
    Sales(["👤 Sales Executive"])
    Manager(["👤 Sales Manager"])
    Director(["👤 Director / Finance"])
    Admin(["👤 System Admin"])
    Engine(["⚙️ Hệ thống<br/>(Approval Engine)"])

    subgraph SYS["Hệ thống B2B-SAMS"]
        UC01(["UC01 Đăng nhập & phân quyền"])
        UC02(["UC02 Quản lý Khách hàng & Người liên hệ"])
        UC03(["UC03 Lập, sửa báo giá & quản lý phiên bản"])
        UC04(["UC04 Phân luồng duyệt theo luật động"])
        UC05(["UC05 Thẩm định báo giá"])
        UC06(["UC06 Ủy quyền phê duyệt"])
        UC07(["UC07 Sinh hợp đồng"])
        UC08(["UC08 Cấu hình ma trận luật & danh mục"])
    end

    Sales --- UC01
    Sales --- UC02
    Sales --- UC03
    Manager --- UC01
    Manager --- UC02
    Manager --- UC03
    Manager --- UC05
    Manager --- UC06
    Director --- UC01
    Director --- UC05
    Director --- UC06
    Director --- UC07
    Admin --- UC01
    Admin --- UC08
    Engine --- UC04
    UC03 -. "«include» khi nộp duyệt" .-> UC04
    UC05 -. "«extend» khi Yêu cầu sửa" .-> UC03
    UC05 -. "«include» kiểm tra ủy quyền" .-> UC06
```

### 5.3. Danh mục Ca sử dụng
| Mã UC | Tên | Tác nhân chính | Mục đích | Mức hiện thực trong PoC |
| :--- | :--- | :--- | :--- | :---: |
| UC01 | Đăng nhập & phân quyền | Tất cả | Xác thực và gán quyền hành động + phạm vi dữ liệu | 🟡 |
| UC02 | Quản lý Khách hàng & Người liên hệ | Sales, Manager | Khai báo công ty B2B và người đại diện | ⛔ |
| UC03 | Lập, sửa báo giá & quản lý phiên bản | Sales, Manager | Lập báo giá đóng băng giá; sửa bản nháp; tạo V+1 | ✅ |
| UC04 | Phân luồng duyệt theo luật động | Hệ thống | Xác định số cấp & vai trò duyệt theo ma trận luật | ✅ |
| UC05 | Thẩm định báo giá | Manager, Director | Duyệt / Từ chối / Yêu cầu sửa theo đúng cấp | ✅ |
| UC06 | Ủy quyền phê duyệt | Manager, Director | Ủy quyền có thời hạn khi vắng mặt | 🟡 |
| UC07 | Sinh hợp đồng | Director | Chuyển báo giá đã duyệt thành hợp đồng chính thức | ✅ |
| UC08 | Cấu hình ma trận luật & danh mục | Admin | Cấu hình ngưỡng, cấp duyệt, giá niêm yết | 🟡 |

✅ đã hiện thực · 🟡 hiện thực một phần · ⛔ chỉ ở mức thiết kế. Chi tiết ở Phần 9.

### 5.4. Đặc tả chi tiết các Ca sử dụng

#### UC01 — Đăng nhập & Phân quyền
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Sales, Manager, Director, Admin |
| **Mục đích** | Xác thực người dùng; xác định quyền hành động và phạm vi dữ liệu cho mọi yêu cầu sau đó |
| **Tiền điều kiện** | Tài khoản tồn tại và `IsActive = TRUE` |
| **Hậu điều kiện** | Phiên làm việc gắn với người dùng; giao diện hiển thị chức năng theo vai trò |
| **Luồng chính** | 1. Người dùng nhập email và mật khẩu.<br>2. Hệ thống so khớp `PasswordHash` (băm một chiều).<br>3. Hệ thống tạo phiên (token) chứa `UserID`, `RoleCode`, `DepartmentID`.<br>4. Mọi API kiểm tra token, sau đó kiểm tra **quyền hành động** (theo ma trận 2.2 và các BR) và **phạm vi dữ liệu**: Sales — của mình; Manager — phòng ban; Director — toàn công ty. |
| **Luồng ngoại lệ** | 2a. Sai mật khẩu → báo lỗi, không tạo phiên.<br>2b. Tài khoản bị khóa → từ chối đăng nhập.<br>4a. Thao tác vượt quyền → HTTP 403 kèm lý do. |
| **Luật áp dụng** | Ma trận 2.2; BR-08, BR-22, BR-30, BR-51, BR-60, BR-70 |
| **PoC** | 🟡 Dùng **bộ chuyển vai trò** thay cho đăng nhập để trình diễn nhanh 4 vai trò. Quyền hành động được kiểm tra đầy đủ ở server; phạm vi dữ liệu mới áp dụng mức Owner cho danh sách báo giá. |

#### UC02 — Quản lý Khách hàng & Người liên hệ
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Sales (của mình), Manager (toàn phòng) |
| **Mục đích** | Lưu thông tin công ty B2B và các người liên hệ — thành viên của Trung tâm mua hàng |
| **Tiền điều kiện** | Đã đăng nhập (UC01) |
| **Hậu điều kiện** | `Accounts` / `Contacts` được tạo hoặc cập nhật; `OwnerID` là Sales phụ trách |
| **Luồng chính** | 1. Người dùng chọn "Thêm khách hàng".<br>2. Nhập tên công ty, mã số thuế, ngành, địa chỉ, hạng (Silver/Gold/Platinum).<br>3. Hệ thống kiểm tra mã số thuế chưa tồn tại và lưu khách hàng.<br>4. Người dùng thêm một hoặc nhiều người liên hệ (họ tên, chức vụ, email, SĐT) và đánh dấu một người liên hệ chính (`IsPrimary`). |
| **Luồng thay thế** | 1a. Sửa khách hàng: chỉ Owner hoặc Manager cùng phòng.<br>4a. Đổi người liên hệ chính: bỏ đánh dấu người cũ. |
| **Luồng ngoại lệ** | 3a. Trùng mã số thuế → báo lỗi.<br>3b. Không đủ quyền → HTTP 403. |
| **PoC** | ⛔ Dữ liệu mẫu có sẵn; chưa có màn hình thêm/sửa (CRUD thông thường, không thuộc phần lõi kiểm chứng). |

#### UC03 — Lập, Sửa Báo giá & Quản lý Phiên bản
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Sales (chính), Manager (hỗ trợ) |
| **Mục đích** | Tạo báo giá chính xác với giá đóng băng; điều chỉnh theo đàm phán; lưu vết các phiên bản |
| **Tiền điều kiện** | Đã đăng nhập với vai trò Sales hoặc Manager (BR-08); khách hàng tồn tại |
| **Hậu điều kiện** | Báo giá ở `DRAFT` với `VersionNumber` xác định; chi tiết dòng có giá đóng băng |
| **Luồng chính (Lập mới)** | 1. Người dùng chọn khách hàng; hệ thống chỉ hiện các cơ hội của khách hàng đó (BR-09).<br>2. Chọn sản phẩm, nhập số lượng, CK dòng, CK chung, số ngày hiệu lực.<br>3. Hệ thống tính các đại lượng ở mục 3.1 và **xem trước lộ trình duyệt** ngay trên form.<br>4. Người dùng lưu; hệ thống đóng băng giá (BR-01), kiểm tra đầu vào (BR-02), gán `QuoteCode`, `VersionNumber = 1`, `Status = DRAFT`.<br>5. Người dùng bấm "Gửi trình duyệt" → **UC04**. |
| **Luồng thay thế A — Sửa bản nháp** | A1. Ở báo giá `DRAFT` do mình lập, người dùng bấm "Sửa".<br>A2. Hệ thống nạp lại form; khóa khách hàng và cơ hội (BR-05); đánh dấu 🔒 các dòng giữ giá đóng băng (BR-06).<br>A3. Người dùng điều chỉnh và lưu; hệ thống tính lại tiền và ghi log `EDIT` (BR-07). |
| **Luồng thay thế B — Tạo phiên bản mới** | B1. Báo giá đang `REVISION_REQUESTED`; người lập bấm "Khởi tạo Version V+1".<br>B2. Hệ thống chuyển bản cũ sang `REVISED`, sinh bản mới `DRAFT` cùng `QuoteCode`, `VersionNumber + 1`, `ParentQuoteID` = bản cũ (BR-40 → BR-42).<br>B3. Hệ thống mở ngay form sửa, kèm **yêu cầu chỉnh sửa của cấp trên**; tiếp tục từ A3. |
| **Luồng ngoại lệ** | 4a. Không có dòng hàng / SL ≤ 0 / chiết khấu ngoài [0, 100] → báo lỗi (BR-02).<br>4b. Cơ hội không thuộc khách hàng → báo lỗi (BR-09).<br>A1a. Báo giá không còn DRAFT hoặc không phải người lập → từ chối (BR-05).<br>A1b. Báo giá quá hạn → chuyển EXPIRED (BR-32). |
| **Luật áp dụng** | BR-01 → BR-09, BR-32, BR-40 → BR-42 |
| **PoC** | ✅ |

#### UC04 — Phân luồng Duyệt theo Luật động
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Hệ thống (kích hoạt bởi UC03 khi người lập nộp duyệt) |
| **Mục đích** | Xác định số cấp duyệt và vai trò duyệt từng cấp, không gắn cố định trong mã nguồn |
| **Tiền điều kiện** | Báo giá `DRAFT`, chưa hết hạn; người nộp là người lập (BR-30) |
| **Hậu điều kiện** | Lộ trình được lưu vào `QuoteApprovalSteps`; báo giá ở `PENDING_L<cấp đầu>`; có log `SUBMIT` kèm giải thích luật đã kích hoạt |
| **Luồng chính** | 1. Lấy `NetAmount` và `EffDisc` của báo giá (BR-10, BR-11).<br>2. Đọc các luật đang bật trong `ApprovalRules`, sắp xếp theo `StepOrder`.<br>3. Chọn các luật thỏa điều kiện VÀ trong từng dòng, khoảng [Min, Max) (BR-12, BR-13).<br>4. Gom theo `StepOrder` → danh sách cấp duyệt tuần tự (BR-14).<br>5. Lưu lộ trình (BR-16), đặt trạng thái chờ cấp đầu tiên, ghi log. |
| **Luồng thay thế** | 3a. Không luật nào khớp → áp dụng mặc định 2 cấp Manager → Director (BR-15).<br>1a. Khi lập hoặc sửa báo giá, form gọi cùng thuật toán để **xem trước** lộ trình, không lưu gì. |
| **Luồng ngoại lệ** | 0a. Không phải người lập / không phải DRAFT / đã hết hạn → từ chối nộp. |
| **Luật áp dụng** | BR-10 → BR-16, BR-30, BR-32 |
| **PoC** | ✅ |

#### UC05 — Thẩm định Báo giá (Approve / Reject / Request Revision)
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Manager (Cấp 1), Director (Cấp 2), hoặc người được ủy quyền |
| **Mục đích** | Ra quyết định kinh doanh có lưu vết kiểm toán |
| **Tiền điều kiện** | Báo giá `PENDING_L1` hoặc `PENDING_L2`, chưa hết hạn; người thao tác có thẩm quyền ở cấp hiện tại |
| **Hậu điều kiện** | Trạng thái chuyển theo bảng 4.3; có bản ghi `ApprovalLogs` |
| **Luồng chính (Duyệt)** | 1. Người duyệt mở "Bàn thẩm định". Hệ thống chỉ liệt kê báo giá người đó **thực sự có quyền** xử lý.<br>2. Hệ thống hiển thị khách hàng, các dòng giá đóng băng, chiết khấu, biên lợi nhuận, luật đã kích hoạt, lộ trình và nhật ký.<br>3. Người duyệt bấm "Phê duyệt".<br>4. Hệ thống kiểm tra thẩm quyền (BR-20 → BR-23), ghi log `APPROVE`.<br>5. Nếu còn cấp sau → `PENDING_L<cấp sau>`; nếu là cấp cuối → `APPROVED`. |
| **Luồng thay thế** | 3a. **Từ chối:** bắt buộc lý do ≥ 5 ký tự → `REJECTED`, lưu `RejectReason` (BR-24, BR-31).<br>3b. **Yêu cầu sửa:** bắt buộc nội dung ≥ 5 ký tự → `REVISION_REQUESTED`, lưu `RevisionNotes`; kích hoạt UC03 luồng B. |
| **Luồng ngoại lệ** | 4a. Người lập tự duyệt → từ chối (BR-22).<br>4b. Đã duyệt một cấp khác của báo giá này → từ chối (BR-23).<br>4c. Sai vai trò, không có ủy quyền (ví dụ Director ở Cấp 1) → từ chối, hiển thị lý do 🔒 (BR-20, BR-21).<br>4d. Báo giá quá hạn → EXPIRED (BR-32). |
| **Luật áp dụng** | BR-20 → BR-24, BR-31 → BR-33, BR-62, BR-71 |
| **PoC** | ✅ (chưa gửi thông báo email/in-app; có huy hiệu số lượng chờ duyệt trên menu) |

#### UC06 — Ủy quyền Phê duyệt
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Manager, Director (người ủy quyền) |
| **Mục đích** | Không làm tắc luồng duyệt khi người duyệt vắng mặt |
| **Tiền điều kiện** | Người tạo là Manager hoặc Director (BR-60) |
| **Hậu điều kiện** | Bản ghi `ApprovalDelegations` có hiệu lực trong [StartDate, EndDate] |
| **Luồng chính** | 1. Người ủy quyền chọn người nhận, khoảng thời gian, lý do.<br>2. Hệ thống kiểm tra người nhận tồn tại, đang hoạt động, khác người ủy quyền; `EndDate ≥ StartDate` (BR-60, BR-61).<br>3. Lưu ủy quyền.<br>4. Trong thời hạn, khi người nhận mở báo giá ở cấp cần vai trò của người ủy quyền, hệ thống cho phép duyệt và ghi log *"duyệt thay theo ủy quyền của …"* (BR-62). |
| **Luồng ngoại lệ** | 2a. Tự ủy quyền / ngày không hợp lệ / người nhận không hợp lệ → báo lỗi.<br>4a. Ủy quyền hết hạn hoặc bị tắt → không còn quyền.<br>4b. Người nhận đã duyệt cấp khác của báo giá → từ chối (BR-23). |
| **PoC** | 🟡 Đầy đủ ở backend (`POST /api/delegations`); chưa có màn hình tạo ủy quyền. |

#### UC07 — Sinh Hợp đồng
| Mục | Nội dung |
|---|---|
| **Tác nhân** | Director / Finance |
| **Mục đích** | Chuyển báo giá đã duyệt thành hợp đồng kinh tế chính thức |
| **Tiền điều kiện** | Báo giá `APPROVED`, chưa hết hạn, chưa có hợp đồng |
| **Hậu điều kiện** | Bản ghi `Contracts` (quan hệ 1–1); báo giá chuyển `CONTRACT_GENERATED`; có log `CONTRACT` |
| **Luồng chính** | 1. Director mở báo giá APPROVED, bấm "Sinh hợp đồng".<br>2. Nhập điều khoản thanh toán (mặc định 3 đợt 30% / 50% / 20%).<br>3. Hệ thống kiểm tra BR-50, BR-51; sinh `ContractCode`; giá trị = `FinalAmount` (BR-52); người ký = Director.<br>4. Hiển thị văn bản hợp đồng, cho phép in / xuất PDF. |
| **Luồng ngoại lệ** | 3a. Không phải Director → từ chối (BR-51).<br>3b. Báo giá chưa APPROVED hoặc đã hết hạn → từ chối.<br>3c. Đã có hợp đồng → trả về hợp đồng hiện có (1–1). |
| **PoC** | ✅ (chưa theo dõi thanh toán theo đợt) |

#### UC08 — Cấu hình Ma trận Luật & Danh mục
| Mục | Nội dung |
|---|---|
| **Tác nhân** | System Admin |
| **Mục đích** | Thay đổi chính sách duyệt và bảng giá mà không sửa mã nguồn |
| **Tiền điều kiện** | Đăng nhập với vai trò Admin |
| **Hậu điều kiện** | Luật hoặc giá mới có hiệu lực cho các báo giá **nộp hoặc lập sau** thời điểm lưu (BR-16, BR-01) |
| **Luồng chính** | 1. Admin mở "Ma trận luật"; hệ thống hiển thị các luật với khoảng [Min ; Max) và ∞.<br>2. Admin sửa ngưỡng hoặc bật/tắt luật, bấm Lưu.<br>3. Hệ thống kiểm tra `Min ≥ 0`, `Min < Max` (BR-70) và lưu.<br>4. Admin dùng "Công cụ thử luật" nhập giá trị và chiết khấu để xem lộ trình kết quả. |
| **Luồng thay thế** | 2a. Đổi giá niêm yết sản phẩm: chỉ Admin; giá > 0; báo giá đã lập không đổi (BR-01). |
| **Luồng ngoại lệ** | 3a. Không phải Admin → HTTP 403.<br>3b. Ngưỡng không hợp lệ → HTTP 400. |
| **PoC** | 🟡 Sửa ngưỡng và bật/tắt luật có giao diện; đổi giá qua API; chưa thêm/xóa dòng luật và sản phẩm trên giao diện. |

### 5.5. Yêu cầu phi chức năng
| Mã | Nhóm | Yêu cầu | Cách kiểm chứng |
|---|---|---|---|
| NFR-01 | Toàn vẹn | Báo giá và hợp đồng đã lập không đổi khi giá niêm yết thay đổi | Kịch bản PoC 5; test BR-01, BR-06 |
| NFR-02 | Toàn vẹn | Mỗi thao tác duyệt / sinh hợp đồng là nguyên tử: cập nhật trạng thái và ghi log cùng thành công hoặc cùng thất bại | Thiết kế: giao dịch CSDL. PoC: xem Phần 9 |
| NFR-03 | Bảo mật | Mọi kiểm tra quyền thực hiện ở server, không chỉ ẩn nút trên giao diện | Test thẩm quyền (Phần 8) |
| NFR-04 | Kiểm toán | 100% hành động thay đổi trạng thái được ghi nhật ký, không sửa/xóa được | BR-71; kiểm tra log trong các test |
| NFR-05 | Mở rộng | Thay đổi ngưỡng hoặc thêm cấp duyệt không cần sửa mã nguồn | Test BR-16; công cụ thử luật |
| NFR-06 | Hiệu năng | Đánh giá luật < 500 ms; tải Dashboard < 1,5 s | Đo trên dữ liệu demo |
| NFR-07 | Khả dụng | Chạy demo bằng một lệnh `npm start`, không cần cài CSDL | Hướng dẫn trong README |

---

## PHẦN 6: THIẾT KẾ CƠ SỞ DỮ LIỆU (ERD & TỪ ĐIỂN DỮ LIỆU)

CSDL gồm **12 bảng cốt lõi + 2 bảng mở rộng** (`ApprovalDelegations`, `QuoteApprovalSteps`). Kịch bản tạo bảng: `database/schema.sql`; dữ liệu mẫu: `database/seed.sql`.

### 6.1. Sơ đồ thực thể – liên kết (ERD)
```mermaid
erDiagram
    DEPARTMENTS ||--o{ USERS : "thuộc"
    ROLES ||--o{ USERS : "có vai trò"
    USERS ||--o{ ACCOUNTS : "phụ trách"
    ACCOUNTS ||--o{ CONTACTS : "có người liên hệ"
    ACCOUNTS ||--o{ OPPORTUNITIES : "phát sinh"
    USERS ||--o{ OPPORTUNITIES : "quản lý"
    ACCOUNTS ||--o{ QUOTES : "nhận báo giá"
    OPPORTUNITIES |o--o{ QUOTES : "gắn (tùy chọn)"
    USERS ||--o{ QUOTES : "lập"
    QUOTES |o--o{ QUOTES : "phiên bản cha"
    QUOTES ||--|{ QUOTE_DETAILS : "chứa"
    PRODUCTS ||--o{ QUOTE_DETAILS : "được chọn"
    QUOTES ||--o{ QUOTE_APPROVAL_STEPS : "lộ trình đóng băng"
    ROLES ||--o{ QUOTE_APPROVAL_STEPS : "vai trò duyệt"
    QUOTES ||--o{ APPROVAL_LOGS : "nhật ký"
    USERS |o--o{ APPROVAL_LOGS : "thực hiện"
    QUOTES ||--o| CONTRACTS : "chuyển thành"
    USERS ||--o{ CONTRACTS : "ký"
    ROLES ||--o{ APPROVAL_RULES : "thẩm quyền"
    USERS ||--o{ APPROVAL_DELEGATIONS : "ủy quyền / nhận ủy quyền"

    QUOTES {
        int QuoteID PK
        string QuoteCode
        int VersionNumber
        int ParentQuoteID FK
        int AccountID FK
        int OpportunityID FK "NULL = báo giá trực tiếp"
        int CreatedBy FK
        decimal ListTotal
        decimal SubTotal
        decimal DiscountRate
        decimal DiscountAmount
        decimal NetAmount "Đầu vào luật (BR-10)"
        decimal EffectiveDiscountRate "Đầu vào luật (BR-11)"
        decimal TaxRate
        decimal TaxAmount
        decimal FinalAmount
        string Status
        int CurrentApprovalStep
        int ValidDays
        date ValidUntil
        string RejectReason
        string RevisionNotes
    }
    QUOTE_DETAILS {
        int DetailID PK
        int QuoteID FK
        int ProductID FK
        int Quantity
        decimal SnapshotUnitPrice "ĐÓNG BĂNG"
        decimal SnapshotCostPrice "ĐÓNG BĂNG"
        decimal LineDiscountRate
        decimal LineDiscountAmount
        decimal LineTotal
    }
    APPROVAL_RULES {
        int RuleID PK
        string RuleName
        decimal MinAmount
        decimal MaxAmount "NULL = ∞"
        decimal MinDiscountRate
        decimal MaxDiscountRate "NULL = ∞"
        int StepOrder
        int RequiredRoleID FK
        boolean IsActive
    }
    QUOTE_APPROVAL_STEPS {
        int QuoteID PK
        int StepOrder PK
        int RequiredRoleID FK
        string TriggeredRuleIDs
    }
    APPROVAL_LOGS {
        int LogID PK
        int QuoteID FK
        int ApproverID FK "NULL = Hệ thống"
        int StepNumber
        string Action
        string Comments
        datetime ActionDate
    }
    CONTRACTS {
        int ContractID PK
        string ContractCode UK
        int QuoteID FK
        int SignerID FK
        decimal TotalContractValue
        string PaymentTerms
        string Status
    }
    APPROVAL_DELEGATIONS {
        int DelegationID PK
        int DelegatorID FK
        int DelegateeID FK
        date StartDate
        date EndDate
        boolean IsActive
    }
```
*(Các bảng danh mục `USERS`, `ROLES`, `DEPARTMENTS`, `ACCOUNTS`, `CONTACTS`, `OPPORTUNITIES`, `PRODUCTS` được mô tả đầy đủ ở từ điển dữ liệu 6.3.)*

### 6.2. Phân tích chuẩn hóa và các quyết định thiết kế
* Mọi bảng có khóa chính đơn trị (riêng `QuoteApprovalSteps` có khóa ghép), thuộc tính nguyên tố, không có phụ thuộc bộ phận, nên đạt **2NF**. Các thuộc tính mô tả chỉ phụ thuộc vào khóa của bảng mình (ví dụ tên vai trò nằm ở `Roles`, không lặp ở `Users`), nên đạt **3NF**.
* **Các trường "đóng băng" không phải dư thừa.** `SnapshotUnitPrice` và `SnapshotCostPrice` ghi nhận **sự kiện lịch sử** (giá tại thời điểm lập), khác về ngữ nghĩa với `Products.UnitPrice` (giá hiện hành). Tương tự, `QuoteApprovalSteps` lưu **lộ trình đã quyết định** chứ không sao chép `ApprovalRules`.
* **Dữ liệu dẫn xuất được lưu có chủ đích.** Các cột tổng (`ListTotal`, `NetAmount`, `EffectiveDiscountRate`, `FinalAmount`…) có thể tính lại từ `QuoteDetails`, nhưng được lưu để: (1) cố định số liệu đã trình duyệt phục vụ kiểm toán; (2) truy vấn luật và báo cáo nhanh. Tính nhất quán được bảo đảm vì chỉ `ApprovalEngine` ghi các cột này (BR-07).
* **`Quotes.AccountID` và `Quotes.OpportunityID`:** báo giá có thể không gắn cơ hội (báo giá trực tiếp), nên cần `AccountID` riêng. Khi có cả hai, ràng buộc BR-09 bảo đảm hai giá trị nhất quán.

### 6.3. Từ điển dữ liệu
Ký hiệu ràng buộc: PK khóa chính · FK khóa ngoại · UK duy nhất · NN NOT NULL.

#### 6.3.1. `Roles` — Vai trò
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| RoleID | INT | PK | Mã vai trò |
| RoleCode | VARCHAR(30) | UK, NN | `SALES`, `MANAGER`, `DIRECTOR`, `ADMIN` |
| RoleName | NVARCHAR(100) | NN | Tên hiển thị |
| Description | NVARCHAR(255) | | Mô tả quyền |

#### 6.3.2. `Departments` — Phòng ban
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| DepartmentID | INT | PK | Mã phòng ban |
| DepartmentName | NVARCHAR(100) | NN | Tên phòng ban (phục vụ phạm vi dữ liệu cấp Team) |
| Description | NVARCHAR(255) | | Mô tả |

#### 6.3.3. `Users` — Người dùng
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| UserID | INT | PK | Mã người dùng |
| FullName | NVARCHAR(100) | NN | Họ tên |
| Email | VARCHAR(100) | UK, NN | Tên đăng nhập |
| PasswordHash | VARCHAR(255) | NN | Mật khẩu đã băm một chiều |
| RoleID | INT | FK → Roles, NN | Vai trò |
| DepartmentID | INT | FK → Departments, NN | Phòng ban |
| Phone | VARCHAR(20) | | Số điện thoại |
| IsActive | BOOLEAN | DEFAULT TRUE | Tài khoản còn hoạt động |
| CreatedAt | DATETIME | DEFAULT NOW | Thời điểm tạo |

#### 6.3.4. `Accounts` — Khách hàng doanh nghiệp
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| AccountID | INT | PK | Mã khách hàng |
| CompanyName | NVARCHAR(200) | NN | Tên công ty |
| TaxCode | VARCHAR(50) | UK, NN | Mã số thuế |
| Industry | NVARCHAR(100) | | Ngành nghề |
| Address | NVARCHAR(255) | | Địa chỉ |
| OwnerID | INT | FK → Users, NN | Sales phụ trách (phạm vi Owner) |
| Tier | VARCHAR(20) | DEFAULT 'SILVER' | Hạng: SILVER / GOLD / PLATINUM |
| CreatedAt | DATETIME | DEFAULT NOW | Thời điểm tạo |

#### 6.3.5. `Contacts` — Người liên hệ
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| ContactID | INT | PK | Mã người liên hệ |
| AccountID | INT | FK → Accounts (CASCADE), NN | Thuộc khách hàng |
| FullName | NVARCHAR(100) | NN | Họ tên |
| Position | NVARCHAR(100) | | Chức vụ |
| Email, Phone | VARCHAR | | Thông tin liên lạc |
| IsPrimary | BOOLEAN | DEFAULT FALSE | Người liên hệ chính |

#### 6.3.6. `Opportunities` — Cơ hội bán hàng
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| OpportunityID | INT | PK | Mã cơ hội |
| AccountID | INT | FK → Accounts, NN | Khách hàng |
| OwnerID | INT | FK → Users, NN | Sales phụ trách |
| OpportunityName | NVARCHAR(200) | NN | Tên cơ hội |
| Stage | VARCHAR(50) | NN | PROSPECT / QUOTING / NEGOTIATION / WON / LOST |
| EstimatedValue | DECIMAL(15,2) | DEFAULT 0 | Giá trị ước tính |
| ExpectedCloseDate | DATE | | Ngày dự kiến chốt |
| CreatedAt | DATETIME | DEFAULT NOW | Thời điểm tạo |

#### 6.3.7. `Products` — Danh mục sản phẩm / dịch vụ
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| ProductID | INT | PK | Mã sản phẩm |
| SKU | VARCHAR(50) | UK, NN | Mã hàng |
| ProductName | NVARCHAR(200) | NN | Tên sản phẩm |
| UnitPrice | DECIMAL(15,2) | NN, > 0 | **Giá niêm yết hiện hành** |
| CostPrice | DECIMAL(15,2) | NN | Giá vốn hiện hành |
| Unit | NVARCHAR(30) | DEFAULT 'Gói' | Đơn vị tính |
| Category | NVARCHAR(50) | | Nhóm sản phẩm |
| IsActive | BOOLEAN | DEFAULT TRUE | Còn kinh doanh |

#### 6.3.8. `Quotes` — Báo giá & phiên bản
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| QuoteID | INT | PK | Mã nội bộ |
| QuoteCode | VARCHAR(50) | NN | Mã hiển thị, dùng chung cho mọi phiên bản (vd `BG-2026-0042`) |
| VersionNumber | INT | NN, DEFAULT 1 | Phiên bản đàm phán |
| ParentQuoteID | INT | FK → Quotes, NULL | Phiên bản trước (BR-41) |
| AccountID | INT | FK → Accounts, NN | Khách hàng nhận báo giá |
| OpportunityID | INT | FK → Opportunities, NULL | Cơ hội gắn kèm; phải cùng khách hàng (BR-09) |
| CreatedBy | INT | FK → Users, NN | Người lập (BR-08) |
| ListTotal | DECIMAL(15,2) | NN | Σ giá đóng băng × SL |
| SubTotal | DECIMAL(15,2) | NN | Tổng sau CK dòng |
| DiscountRate | DECIMAL(5,2) | 0–100 | CK chung (%) |
| DiscountAmount | DECIMAL(15,2) | | Tiền CK chung |
| **NetAmount** | DECIMAL(15,2) | NN | Giá trị sau mọi CK, **chưa VAT** — đầu vào luật (BR-10) |
| **EffectiveDiscountRate** | DECIMAL(5,2) | NN | CK hiệu dụng tổng — đầu vào luật (BR-11) |
| TaxRate / TaxAmount | DECIMAL | DEFAULT 10 | Thuế GTGT |
| FinalAmount | DECIMAL(15,2) | NN | Tổng thanh toán (= giá trị hợp đồng, BR-52) |
| Status | VARCHAR(30) | NN | DRAFT, PENDING_L1, PENDING_L2, APPROVED, REVISION_REQUESTED, REVISED, REJECTED, CONTRACT_GENERATED, EXPIRED |
| CurrentApprovalStep | INT | DEFAULT 0 | 0: không chờ duyệt; *k*: đang chờ cấp *k* |
| ValidDays | INT | NN, DEFAULT 30 | Số ngày hiệu lực (BR-07, BR-42) |
| ValidUntil | DATE | NN | Hạn hiệu lực (BR-32) |
| RejectReason | NVARCHAR(500) | Bắt buộc khi REJECTED | Lý do từ chối (BR-24) |
| RevisionNotes | NVARCHAR(500) | Bắt buộc khi REVISION_REQUESTED | Nội dung yêu cầu sửa |
| CreatedAt / UpdatedAt | DATETIME | | Thời điểm tạo / cập nhật |

#### 6.3.9. `QuoteDetails` — Chi tiết dòng & đóng băng giá
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| DetailID | INT | PK | Mã dòng |
| QuoteID | INT | FK → Quotes (CASCADE), NN | Báo giá |
| ProductID | INT | FK → Products, NN | Sản phẩm |
| Quantity | INT | NN, CHECK > 0 | Số lượng (BR-02) |
| **SnapshotUnitPrice** | DECIMAL(15,2) | NN | **Đơn giá đóng băng** (BR-01, BR-06) |
| **SnapshotCostPrice** | DECIMAL(15,2) | NN | **Giá vốn đóng băng** — tính biên lợi nhuận |
| LineDiscountRate | DECIMAL(5,2) | 0–100 | CK dòng (%) |
| LineDiscountAmount | DECIMAL(15,2) | | Tiền CK dòng |
| LineTotal | DECIMAL(15,2) | NN | Thành tiền dòng |

#### 6.3.10. `ApprovalRules` — Ma trận luật duyệt
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| RuleID | INT | PK | Mã luật |
| RuleName | NVARCHAR(100) | NN | Tên luật |
| MinAmount | DECIMAL(15,2) | NN, ≥ 0 | Cận dưới (tính vào) của `NetAmount` |
| MaxAmount | DECIMAL(15,2) | NULL, > Min | Cận trên (không tính vào); NULL = ∞ |
| MinDiscountRate | DECIMAL(5,2) | NN, ≥ 0 | Cận dưới của `EffDisc` |
| MaxDiscountRate | DECIMAL(5,2) | NULL, > Min | Cận trên; NULL = ∞ |
| StepOrder | INT | NN | Cấp duyệt mà luật kích hoạt |
| RequiredRoleID | INT | FK → Roles, NN | Vai trò duyệt cấp đó |
| IsActive | BOOLEAN | DEFAULT TRUE | Bật / tắt luật |

#### 6.3.11. `QuoteApprovalSteps` — Lộ trình duyệt đã đóng băng
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| QuoteID | INT | PK, FK → Quotes (CASCADE) | Báo giá |
| StepOrder | INT | PK | Thứ tự cấp |
| RequiredRoleID | INT | FK → Roles, NN | Vai trò duyệt cấp này |
| TriggeredRuleIDs | VARCHAR(100) | | Các luật đã kích hoạt; NULL khi dùng mặc định an toàn (BR-15) |

#### 6.3.12. `ApprovalLogs` — Nhật ký kiểm toán
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| LogID | INT | PK | Mã bản ghi |
| QuoteID | INT | FK → Quotes, NN | Báo giá |
| ApproverID | INT | FK → Users, NULL | Người thực hiện; NULL = Hệ thống |
| StepNumber | INT | NN | Cấp tại thời điểm thao tác (0 = ngoài luồng duyệt) |
| Action | VARCHAR(30) | NN | SUBMIT, EDIT, APPROVE, REJECT, REQUEST_REVISION, CREATE_REVISION, CONTRACT, EXPIRE |
| Comments | NVARCHAR(500) | | Ghi chú, lý do, giải thích luật đã kích hoạt |
| ActionDate | DATETIME | DEFAULT NOW | Thời điểm |

Bảng này **chỉ được ghi thêm**, không có thao tác sửa hay xóa (BR-71).

#### 6.3.13. `Contracts` — Hợp đồng
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| ContractID | INT | PK | Mã nội bộ |
| ContractCode | VARCHAR(50) | UK, NN | Mã hợp đồng (vd `HD-2026-0042`) |
| QuoteID | INT | FK → Quotes, **UK**, NN | Quan hệ 1–1 với báo giá APPROVED (BR-50) |
| SignerID | INT | FK → Users, NN | Director ký (BR-51) |
| SignedDate / EffectiveDate | DATE | NN | Ngày ký / hiệu lực |
| TotalContractValue | DECIMAL(15,2) | NN | = `Quotes.FinalAmount` (BR-52) |
| PaymentTerms | NVARCHAR(500) | NN | Điều khoản thanh toán theo đợt |
| Status | VARCHAR(30) | DEFAULT 'SIGNED' | DRAFT / SIGNED / ACTIVE / COMPLETED |
| CreatedAt | DATETIME | DEFAULT NOW | Thời điểm tạo |

#### 6.3.14. `ApprovalDelegations` — Ủy quyền phê duyệt
| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| DelegationID | INT | PK | Mã ủy quyền |
| DelegatorID | INT | FK → Users, NN | Người ủy quyền (Manager / Director — BR-60) |
| DelegateeID | INT | FK → Users, NN, ≠ Delegator | Người nhận ủy quyền |
| StartDate / EndDate | DATE | NN, End ≥ Start | Thời hạn (BR-61) |
| Reason | NVARCHAR(255) | | Lý do vắng mặt |
| IsActive | BOOLEAN | DEFAULT TRUE | Còn hiệu lực |

---

## PHẦN 7: KIẾN TRÚC, DANH MỤC API & SƠ ĐỒ TUẦN TỰ

### 7.1. Kiến trúc phân tầng
| Tầng | Thiết kế mục tiêu | Hiện thực trong PoC |
|---|---|---|
| **Trình bày** | Web SPA (ReactJS / HTML5), giao diện theo vai trò: Sales, Bàn thẩm định, Admin | SPA HTML5 + JavaScript thuần (`public/`); hiển thị chức năng theo vai trò; bộ chuyển vai trò |
| **Ứng dụng** | Node.js + Express REST API; `AuthController` (JWT + RBAC); `ApprovalEngine`; `AuditService` | Express REST API (`src/server.js`); **`ApprovalEngine`** (`src/services/approvalEngine.js`) chứa toàn bộ luật nghiệp vụ, kiểm tra thẩm quyền và ghi nhật ký |
| **Dữ liệu** | PostgreSQL / MySQL với giao dịch ACID | Kho dữ liệu nhúng JSON (`src/database.js`) mô phỏng đúng cấu trúc bảng; `schema.sql` sẵn sàng cho PostgreSQL/MySQL |

Nguyên tắc chính: **toàn bộ luật nghiệp vụ nằm trong `ApprovalEngine`**, độc lập với tầng API và tầng lưu trữ. Nhờ vậy luật được kiểm thử trực tiếp (Phần 8), và khi chuyển sang PostgreSQL chỉ cần thay `database.js`, đồng thời bọc mỗi hàm nghiệp vụ trong một giao dịch `BEGIN … COMMIT`.

### 7.2. Danh mục API
| Phương thức & Đường dẫn | Chức năng | Quyền | Luật | Lỗi chính |
|---|---|---|---|---|
| `GET /api/auth/current` | Người dùng hiện tại | Tất cả | — | — |
| `POST /api/auth/switch-role/:userId` | Chuyển vai trò (chỉ có trong PoC) | Tất cả | — | 404 |
| `GET /api/dashboard/stats` | Số liệu tổng quan, số báo giá chờ tôi duyệt | Tất cả | BR-32 | — |
| `GET /api/accounts` · `GET /api/opportunities` · `GET /api/products` | Danh mục | Tất cả | — | — |
| `PUT /api/products/:id/price` | Đổi giá niêm yết | Admin | BR-01 | 403, 400 |
| `GET /api/quotes` | Danh sách báo giá kèm cờ `canAct` | Theo phạm vi dữ liệu | BR-20 → BR-23, BR-32 | — |
| `GET /api/quotes/:id` | Chi tiết, các dòng, nhật ký, lộ trình, `canAct` / lý do | Tất cả | BR-16 | 404 |
| `POST /api/quotes` | Lập báo giá | Sales, Manager | BR-01 → BR-04, BR-08, BR-09 | 400 |
| `PUT /api/quotes/:id` | Sửa bản nháp | Người lập | BR-05 → BR-07 | 400 |
| `POST /api/quotes/:id/submit` | Nộp duyệt, đóng băng lộ trình | Người lập | BR-10 → BR-16, BR-30 | 400 |
| `POST /api/quotes/:id/action` | APPROVE / REJECT / REQUEST_REVISION | Người có thẩm quyền | BR-20 → BR-24 | 400 |
| `POST /api/quotes/:id/revision` | Tạo phiên bản V+1 | Người lập | BR-40 → BR-42 | 400 |
| `GET /api/rules` · `PUT /api/rules/:id` | Xem / sửa ma trận luật | Tất cả / Admin | BR-70 | 403, 400 |
| `POST /api/rules/evaluate-test` | Thử luật (xem trước lộ trình) | Tất cả | BR-10 → BR-15 | — |
| `GET /api/contracts` · `POST /api/contracts/generate` | Xem / sinh hợp đồng | Tất cả / Director | BR-50 → BR-52 | 400 |
| `GET /api/delegations` · `POST /api/delegations` | Xem / tạo ủy quyền | Tất cả / Manager, Director | BR-60, BR-61 | 403, 400 |
| `POST /api/reset` | Khôi phục dữ liệu demo (chỉ có trong PoC) | — | — | — |

Định dạng lỗi thống nhất: `{ "error": "<thông báo kèm mã luật, ví dụ (BR-22)>" }`.

### 7.3. Sơ đồ tuần tự

#### 7.3.1. Nộp duyệt & đánh giá luật (UC03 → UC04)
```mermaid
sequenceDiagram
    autonumber
    actor S as Sales (người lập)
    participant UI as Web Client
    participant API as REST API
    participant AE as ApprovalEngine
    participant DB as Database
    S->>UI: Bấm "Gửi trình duyệt"
    UI->>API: POST /api/quotes/{id}/submit
    API->>AE: submitQuote(id, user)
    AE->>DB: BEGIN, đọc Quote
    AE->>AE: Kiểm tra hết hạn (BR-32), DRAFT, người lập (BR-30)
    AE->>DB: SELECT ApprovalRules WHERE IsActive ORDER BY StepOrder
    AE->>AE: So NetAmount, EffDisc với [Min, Max) — VÀ trong dòng, HOẶC giữa dòng
    alt Không luật nào khớp
        AE->>AE: Mặc định 2 cấp (BR-15)
    end
    AE->>DB: INSERT QuoteApprovalSteps (đóng băng lộ trình — BR-16)
    AE->>DB: UPDATE Quotes SET Status = 'PENDING_L1', CurrentApprovalStep = 1
    AE->>DB: INSERT ApprovalLogs (SUBMIT, giải thích luật đã kích hoạt)
    AE->>DB: COMMIT
    AE-->>API: Lộ trình + giải thích
    API-->>UI: 200 OK
    UI-->>S: "Đã gửi duyệt — quy trình 2 cấp: Manager → Director"
```

#### 7.3.2. Thẩm định một cấp (UC05, gồm kiểm tra ủy quyền UC06)
```mermaid
sequenceDiagram
    autonumber
    actor A as Người duyệt
    participant UI as Web Client
    participant API as REST API
    participant AE as ApprovalEngine
    participant DB as Database
    A->>UI: Mở Bàn thẩm định
    UI->>API: GET /api/quotes
    API->>AE: checkApprovalPermission(q, user) cho từng báo giá
    API-->>UI: Danh sách kèm canAct
    A->>UI: Chọn "Phê duyệt" / "Từ chối" / "Yêu cầu sửa"
    UI->>API: POST /api/quotes/{id}/action {action, comments}
    API->>AE: processApproval(id, user, action, comments)
    AE->>DB: BEGIN, đọc Quote + QuoteApprovalSteps
    AE->>AE: Kiểm tra hết hạn (BR-32)
    AE->>AE: Cấm tự duyệt (BR-22), chưa duyệt cấp khác (BR-23)
    alt Vai trò khớp cấp hiện tại
        AE->>AE: Cho phép
    else Có ủy quyền hợp lệ từ người có vai trò yêu cầu
        AE->>DB: SELECT ApprovalDelegations còn hiệu lực
        AE->>AE: Cho phép, đánh dấu "duyệt thay" (BR-62)
    else
        AE-->>API: Lỗi thẩm quyền (BR-20, BR-21)
        API-->>UI: 400 + lý do
    end
    alt APPROVE và còn cấp sau
        AE->>DB: UPDATE Status = 'PENDING_L2'
    else APPROVE và là cấp cuối
        AE->>DB: UPDATE Status = 'APPROVED'
    else REJECT (lý do ≥ 5 ký tự)
        AE->>DB: UPDATE Status = 'REJECTED', RejectReason
    else REQUEST_REVISION (nội dung ≥ 5 ký tự)
        AE->>DB: UPDATE Status = 'REVISION_REQUESTED', RevisionNotes
    end
    AE->>DB: INSERT ApprovalLogs, COMMIT
    API-->>UI: 200 OK
```

#### 7.3.3. Tạo phiên bản mới & sửa bản nháp (UC03 — luồng B, A)
```mermaid
sequenceDiagram
    autonumber
    actor S as Sales (người lập)
    participant UI as Web Client
    participant API as REST API
    participant AE as ApprovalEngine
    participant DB as Database
    S->>UI: Bấm "Khởi tạo Version 2"
    UI->>API: POST /api/quotes/{id}/revision
    API->>AE: createRevision(id, user)
    AE->>AE: Kiểm tra REVISION_REQUESTED và người lập (BR-40)
    AE->>DB: BEGIN
    AE->>DB: UPDATE bản V1 SET Status = 'REVISED'
    AE->>DB: INSERT Quote V2 (DRAFT, Parent = V1, cùng QuoteCode) + sao chép QuoteDetails
    AE->>DB: INSERT ApprovalLogs (CREATE_REVISION) cho cả V1 và V2, COMMIT
    API-->>UI: V2
    UI->>API: GET /api/quotes/{V2} và GET /api/quotes/{V1}
    UI-->>S: Mở form sửa V2 + hiển thị yêu cầu chỉnh sửa của cấp trên
    S->>UI: Giảm SL / CK, bấm Lưu
    UI->>API: PUT /api/quotes/{V2} {items, generalDiscountRate}
    API->>AE: updateQuote(V2, user, data)
    AE->>AE: Kiểm tra DRAFT, người lập (BR-05), giữ giá đóng băng (BR-06), tính lại tiền (BR-07)
    AE->>DB: BEGIN, thay QuoteDetails, UPDATE Quotes, INSERT ApprovalLogs (EDIT), COMMIT
    API-->>UI: 200 OK
    S->>UI: Gửi trình duyệt V2 → sơ đồ 7.3.1 (đánh giá lại lộ trình)
```

#### 7.3.4. Sinh hợp đồng (UC07)
```mermaid
sequenceDiagram
    autonumber
    actor D as Director
    participant UI as Web Client
    participant API as REST API
    participant AE as ApprovalEngine
    participant DB as Database
    D->>UI: Mở báo giá APPROVED, bấm "Sinh hợp đồng", nhập điều khoản thanh toán
    UI->>API: POST /api/contracts/generate {quoteId, paymentTerms}
    API->>AE: generateContract(quoteId, user, terms)
    AE->>AE: Kiểm tra vai trò Director (BR-51)
    AE->>DB: Đã có hợp đồng cho quoteId?
    alt Đã có
        AE-->>API: Trả hợp đồng hiện có (quan hệ 1–1, BR-50)
    else Chưa có
        AE->>AE: Kiểm tra APPROVED, chưa hết hạn (BR-50, BR-32)
        AE->>DB: BEGIN
        AE->>DB: INSERT Contracts (TotalContractValue = FinalAmount — BR-52, SignerID = Director)
        AE->>DB: UPDATE Quotes SET Status = 'CONTRACT_GENERATED'
        AE->>DB: INSERT ApprovalLogs (CONTRACT), COMMIT
    end
    API-->>UI: Hợp đồng
    UI-->>D: Xem trước văn bản hợp đồng, in / xuất PDF
```

---

## PHẦN 8: KIỂM THỬ

Biên bản đầy đủ: `docs/03_KIEM_THU_VA_TRUY_VET.md`.

* **Phương pháp:** kiểm thử hộp đen dựa trên luật nghiệp vụ, kết hợp các kỹ thuật **giá trị biên**, **bảng quyết định**, **chuyển trạng thái** và **phân vùng tương đương**; ba mức Unit – Tích hợp API – Chấp nhận.
* **Tự động hóa:** `npm test` chạy 31 test (19 unit + 12 tích hợp API) trên dữ liệu tạm, không ảnh hưởng dữ liệu demo.

| Nhóm | Số TC | PASS |
|---|:---:|:---:|
| Giá trị biên & bảng quyết định | 14 | 14 |
| Lập báo giá & tính giá | 12 | 12 |
| Sửa bản nháp | 7 | 7 |
| Nộp duyệt & thẩm định | 14 | 14 |
| Phiên bản | 5 | 5 |
| Hết hạn | 1 | 1 |
| Ủy quyền | 8 | 8 |
| Hợp đồng & quản trị | 7 | 7 |
| Kịch bản chấp nhận (PoC) | 7 | 7 |
| **Tổng** | **75** | **75** |

67 TC được tự động hóa; 8 TC kiểm thử trên giao diện. Ma trận truy vết **Use Case → Luật → API → Test case** nằm ở mục 4 của biên bản. Phần chưa kiểm thử: hiệu năng (chưa đo chính thức) và kiểm thử giao diện tự động.

---

## PHẦN 9: PHẠM VI BẢN DEMO (PoC), HẠN CHẾ & HƯỚNG PHÁT TRIỂN

Đối chiếu đầy đủ: `docs/02_PHAM_VI_POC_VA_HAN_CHE.md`.

**Nguyên tắc:** đề tài có trọng số **70% phân tích thiết kế / 30% demo**. PoC **làm đầy đủ và kiểm thử kỹ phần lõi** (động cơ luật, đóng băng giá, phiên bản, ngoại lệ, kiểm toán) và **giản lược có chủ đích** các phần hạ tầng / CRUD thông thường. Phần thiết kế của các phần này vẫn đầy đủ trong hồ sơ.

| Hạng mục | Thiết kế | PoC | Lý do |
|---|---|---|---|
| UC03, UC04, UC05, UC07 | Đầy đủ | ✅ Đầy đủ | Phần lõi của đề tài |
| UC01 Đăng nhập | Mật khẩu băm + phiên/JWT, phạm vi Owner/Team/Company | 🟡 Bộ chuyển vai trò; quyền hành động đầy đủ; phạm vi Owner | Trình diễn nhanh 4 vai trò trước hội đồng |
| UC06 Ủy quyền | Có giao diện | 🟡 Backend đầy đủ, chưa có màn hình | Ưu tiên phần lõi |
| UC08 Cấu hình | Thêm / sửa / xóa luật, sản phẩm | 🟡 Sửa ngưỡng, bật/tắt luật; đổi giá qua API | Đủ để chứng minh "đổi luật không sửa code" |
| UC02 Khách hàng | CRUD đầy đủ | ⛔ Dữ liệu mẫu | CRUD thông thường |
| CSDL | PostgreSQL / MySQL, ACID | 🟡 JSON nhúng; `schema.sql` đầy đủ | Chạy ngay bằng `npm start` |
| Báo cáo / Dashboard | Tỷ lệ chuyển đổi, dự báo doanh số | 🟡 Số liệu tổng quan | Ngoài phần lõi |

**Hướng phát triển:**
1. Luật duyệt theo **biên lợi nhuận** (gồm chi phí phục vụ).
2. Chiều điều kiện **tình huống mua (Buyclass)** trong ma trận luật; Straight Rebuy chỉ hợp lệ khi khách hàng có hợp đồng còn hiệu lực.
3. Gán vai trò **Buying Center** cho người liên hệ trong từng cơ hội.
4. PostgreSQL với giao dịch thực sự; đăng nhập có mật khẩu; phạm vi dữ liệu cấp phòng ban.
5. Thông báo email / in-app; theo dõi thanh toán hợp đồng theo đợt; báo cáo tỷ lệ chuyển đổi.
6. Cổng tự phục vụ cho khách hàng.

---

## PHẦN 10: KẾ HOẠCH TRIỂN KHAI & TIÊU CHÍ ĐÁNH GIÁ

| Tuần | Giai đoạn | Mục tiêu | Sản phẩm đầu ra | Tình trạng |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Khảo sát & xác định yêu cầu | Khảo sát quy trình B2B; Project Charter; ma trận RBAC | Phần 1, 2 | ✅ |
| 2 | Phân tích nghiệp vụ (BA) | SRS, Swimlane, Use Case, **luật nghiệp vụ** | Phần 3, 4, 5; `docs/01` | ✅ |
| 3 | Thiết kế hệ thống (SA) | ERD 3NF, từ điển dữ liệu, State Machine, Sequence | Phần 6, 7; `schema.sql` | ✅ |
| 4 | CSDL & Backend | REST API, `ApprovalEngine` | `src/` | ✅ |
| 5 | Giao diện Demo | Lập / sửa báo giá, Bàn thẩm định, Ma trận luật, Kịch bản PoC | `public/` | ✅ |
| 6 | Kiểm thử | Unit + tích hợp + kịch bản chấp nhận | Phần 8; `docs/03`; `tests/` | ✅ |
| 7 | Đóng gói & báo cáo | Báo cáo, phạm vi PoC, slide, kịch bản demo | Báo cáo này; `docs/02` | 🔄 |

### 10.1. Tiêu chí đánh giá đạt yêu cầu
1. **Hồ sơ phân tích nhất quán:** Use Case ↔ Luật nghiệp vụ ↔ Thiết kế CSDL ↔ API ↔ Test case được liên kết bằng ma trận truy vết (`docs/03`, mục 4).
2. **Tính linh hoạt của động cơ duyệt:** đổi ngưỡng / bật-tắt luật trong CSDL làm thay đổi lộ trình mà không sửa mã nguồn (TC-R04, TC-A09), và không làm hỏng báo giá đang chờ (TC-A08).
3. **Độ tin cậy dữ liệu:** không trôi giá (TC-P07, TC-E03, TC-S05); 100% hành động thay đổi trạng thái được ghi nhật ký.
4. **Kiểm soát nội bộ:** cấm tự duyệt, phân tách trách nhiệm giữa các cấp, ủy quyền có kiểm soát (TC-A03 → A06, TC-G01 → G08).

---

## PHỤ LỤC: DANH MỤC TÀI LIỆU ĐI KÈM

| # | Tài liệu | Vị trí |
|---|---|---|
| 1 | Đặc tả luật nghiệp vụ, bảng quyết định, bảng chuyển trạng thái | `docs/01_LUAT_NGHIEP_VU.md` |
| 2 | Phạm vi PoC & hạn chế | `docs/02_PHAM_VI_POC_VA_HAN_CHE.md` |
| 3 | Biên bản kiểm thử & ma trận truy vết | `docs/03_KIEM_THU_VA_TRUY_VET.md` |
| 4 | Kịch bản demo & câu hỏi bảo vệ | `docs/04_KICH_BAN_DEMO_BAO_VE.md` |
| 5 | Kịch bản CSDL | `database/schema.sql`, `database/seed.sql` |
| 6 | Mã nguồn & kiểm thử tự động | `src/`, `public/`, `tests/` (`npm start`, `npm test`) |
