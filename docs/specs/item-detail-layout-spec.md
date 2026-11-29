# Đặc tả Thiết kế: Tùy biến Bố cục Trang Chi tiết Item theo Collection (Customizable Item Detail Layout)

- **Trạng thái:** Bản thảo Đặc tả Thiết kế (Design Specification — Chưa triển khai code)
- **Phạm vi:** Hệ thống bố cục kéo thả cho màn hình Chi tiết Item (`Item Detail`), màn hình thiết kế trực quan (`Detail Layout Studio`), hệ thống nền đa lớp (`Layered Backdrop`), hành vi hiển thị danh sách Media/Reference, quy tắc trạng thái rỗng, đồng bộ chế độ Xem/Sửa, và thiết kế lưu trữ trên bảng riêng `collection_detail_layouts`.
- **Tài liệu nền tảng liên quan:**
  - [CONTEXT.md](../../CONTEXT.md) — Ngôn ngữ miền (Domain Glossary), Chính sách Media/Lưu trữ và Chính sách Greenfield Schema
  - [Tổng quan Database](../02-database/overview.md) — Kiến trúc EAV lai JSON và quy mô 10M+ Items
  - [Bảng `collection_settings`](../02-database/collection-settings.md) — Cấu hình cấp danh sách & Media của Collection (tách biệt với bố cục trang chi tiết)
  - [Bảng `item_assets`](../02-database/item-assets.md) — Phân loại 7 vai trò Asset (Singular & Plural) và nền lưu trữ cho các trường Media
  - [Đặc tả Hệ thống Kiểu Trường Dữ liệu Mở rộng](./field-types-spec.md) — Phân tầng `FieldType` / `attributes.options` / `Display Variant`, danh mục 29 kiểu dữ liệu và thùng rác trường 30 ngày

---

## 1. Mục tiêu & Nguyên tắc Thiết kế

### 1.1 Bối cảnh & Vấn đề hiện tại
Hiện tại, giao diện chi tiết của mọi bản ghi (`Item`) trong mọi bộ sưu tập (`Collection`) đều dùng chung một khung bố cục cố định hai cột tỉ lệ `67% / 33%`: cột trái hiển thị `Item Cover`, `Title` và danh sách phẳng toàn bộ `Attributes`; cột phải hiển thị thẻ thông tin hệ thống (`Details`) và liên kết ngược (`Referenced By`).

Cách tiếp cận đồng phục này chưa đáp ứng được nhu cầu cá nhân hóa sâu cho từng loại dữ liệu khác nhau trong cùng một `Vault`:
- Bộ sưu tập **Phim / Anime** cần không khí điện ảnh: ảnh nền mờ phủ phía trên, Poster nằm cạnh khối thông tin tóm tắt, dải ảnh `Gallery` kéo ngang và danh sách diễn viên liên kết.
- Bộ sưu tập **Game / Phần mềm** cần khu vực điểm nhấn hình ảnh (`Screenshots`) dạng tiêu điểm hoặc lưới mở rộng, đi kèm bảng thông số chia nhiều cột gọn gàng và các ngăn `Tab` phân loại.
- Bộ sưu tập **Sách / Ghi chú nghiên cứu** cần khung đọc tập trung bề rộng vừa phải, tông nền tĩnh lặng, gom nhóm các trường ghi chú dài theo từng mục đóng/mở.

### 1.2 Nguyên tắc cốt lõi
1. **Thiết kế thế nào, hiển thị và nhập liệu thế ấy:** Màn hình Xem chi tiết (`Detail View Mode`), màn hình Sửa chi tiết (`Detail Edit Mode`) và vùng Canvas xem thử trong trình thiết kế (`Detail Layout Studio`) sử dụng chung một mô hình dựng bố cục duy nhất.
2. **Tự do cá tính nhưng giữ nhịp điệu thị giác:** Ưu tiên các mẫu tỉ lệ cột chuẩn, thang khoảng cách đồng bộ và bộ mẫu nền tuyển chọn làm mặc định; các thanh trượt tinh chỉnh chi tiết nằm ở lớp tùy chọn nâng cao để tránh làm vỡ bố cục ngoài ý muốn.
3. **Tách bạch tầng lưu trữ (Greenfield Schema) & An toàn khi chưa cấu hình:** Bố cục trang chi tiết được lưu ở bảng chuyên biệt `collection_detail_layouts` (quan hệ `1 – 0..1` với `collections`), tách hoàn toàn khỏi dữ liệu thực tế trên `items` và cấu hình duyệt danh sách trên `collection_settings`. Bố cục chỉ lưu tham chiếu định danh tới `Attribute` và `Asset Role`; một `Collection` mới tạo chưa có bản ghi bố cục sẽ tự động hiển thị theo mẫu mặc định chuẩn, và mọi `Attribute` mới tạo đều tự động xuất hiện trên trang.
4. **Tuân thủ tuyệt đối chính sách Local-first & Portable của Vaultrs:** Không tải ngầm URL ảnh bên ngoài về ổ đĩa; tệp tải lên từ máy cục bộ lưu trong `vault-storage/` bằng đường dẫn tương đối; không ghi bất kỳ tệp cấu hình hay bộ nhớ đệm nào sang ổ hệ thống `C:\`.

### 1.3 Phạm vi tạm hoãn (Out of Scope ở phiên bản đầu)
- **Tính năng vẽ tay tự do đè lên toàn trang (`Freehand Page Overlay`):** Tạm thời bỏ qua việc vẽ tự do phủ lên mặt bố cục. *(Lưu ý: Nhu cầu vẽ phác thảo đóng gói trong một khung dữ liệu độc lập được hỗ trợ qua `FieldType: sketch` quy định tại [field-types-spec.md](./field-types-spec.md#45-nhóm-media--sáng-tạo--nền-asset-image-video-audio-file-sketch)).*

---

## 2. Từ điển Thuật ngữ & Chuỗi Phân cấp Chuẩn

Để tránh nhập nhằng giữa các khái niệm bố cục, toàn bộ hệ thống thống nhất **một chuỗi phân cấp duy nhất gồm đúng 4 cấp** từ ngoài vào trong:

```mermaid
flowchart TD
    PAGE["1. Trang (Page)\nQuản lý Nền đa lớp, Max Width, Thang khoảng cách"]
    ROW["2. Hàng (Row)\nCấp DUY NHẤT chia Cột cấu trúc (1–4 cột) & Resizer"]
    COL["Cột của Hàng (Row Column)\nMang tỉ lệ chiều rộng theo nấc 1/12 & thứ tự gập cột"]
    FRAME["3. Khung (Frame)\nĐơn vị gom nhóm: tách độc lập Kiểu hiển thị × Hành vi\n(Nội bộ chỉ xếp 1 hoặc 2 cột con cố định, không lồng Khung)"]
    BLOCK["4. Khối (Block)\nPhần tử lá: Trường dữ liệu, Media, Hệ thống, Trang trí"]

    PAGE --> ROW
    ROW --> COL
    COL --> FRAME
    FRAME --> BLOCK
```

### 2.1 Định nghĩa 4 cấp cấu trúc

| Cấp | Tên chuẩn | Vai trò & Giới hạn bắt buộc |
| :--- | :--- | :--- |
| **Cấp 1** | **Trang (`Page`)** | Gốc của bố cục chi tiết cho một `Collection`. Chứa cấu hình Nền (`Backdrop`), Bề rộng nội dung tối đa (`Max Width`), Thang khoảng cách chung, và danh sách tuần tự các `Hàng` từ trên xuống dưới. |
| **Cấp 2** | **Hàng (`Row`)** | Đơn vị ngang **duy nhất** được phép chia **Cột cấu trúc (`Columns`)** từ 1 đến 4 cột và hỗ trợ kéo vách ngăn tinh chỉnh tỉ lệ (`Column Resizer`). |
| **Cấp 3** | **Khung (`Frame`)** | Đơn vị gom nhóm nằm bên trong một Cột của `Hàng`. Có hai thuộc tính độc lập là **Kiểu** (`Card` / `Viền` / `Tàng hình`) và **Hành vi** (`Thường` / `Đóng-mở` / `Tab`). Bên trong `Khung` chỉ cho phép xếp các `Khối` theo **1 cột dọc** hoặc **chia đôi 2 cột con bằng nhau (`50/50`)** — **không có thanh kéo tỉ lệ riêng và không được lồng `Khung` vào trong `Khung`**. |
| **Cấp 4** | **Khối (`Block`)** | Phần tử nội dung nhỏ nhất đặt trong `Khung` (ví dụ: một `Attribute`, khối `Item Cover`, dải ảnh `Gallery`, khối `Tiêu đề Item`, đường kẻ `Divider`...). *Lưu ý:* Khi người dùng kéo thả trực tiếp một `Khối` vào một Cột trống của `Hàng`, hệ thống tự động bọc nó trong một `Khung` kiểu `Tàng hình` hành vi `Thường` để cây dữ liệu luôn đồng nhất 4 cấp. |

### 2.2 Định nghĩa các Chế độ trên Trang Chi tiết

| Thuật ngữ | Mô tả |
| :--- | :--- |
| **`Detail View Mode`** *(Chế độ Xem)* | Chế độ mặc định khi mở một `Item` để đọc và thưởng thức nội dung theo đúng bố cục đã thiết kế. *(Phân biệt rõ với `View Mode` cấp danh sách Collection là `Grid` / `Table`).* |
| **`Quick-Interact`** *(Tương tác nhanh)* | Nhóm thao tác đặc biệt được phép cập nhật giá trị trực tiếp ngay trong `Detail View Mode` và tự động lưu ngầm mà không cần chuyển sang chế độ Sửa (gồm các kiểu `checkbox`, `rating`, `counter`, `checklist`, cùng biến thể `Thanh tiến độ` của `number` và `Lưới lựa chọn` của `multiselect`). |
| **`Detail Edit Mode`** *(Chế độ Sửa tại chỗ)* | Chế độ mặc định khi bấm nút `Edit` (`Ctrl+E` / `⌘E`): giữ nguyên 100% bố cục `Trang → Hàng → Khung → Khối` của `Detail View Mode`, chuyển từng trường dữ liệu thành ô nhập liệu ngay tại vị trí của nó và hiển thị tạm các trường/khung đang trống. |
| **`Quick Form Mode`** *(Form nhanh)* | Công tắc phụ nằm trong `Detail Edit Mode`: chuyển tạm giao diện sang biểu mẫu nhập liệu tiêu chuẩn 1–2 cột sắp theo `display_order` của `Attributes`, tối ưu cho người dùng muốn gõ bàn phím liên tục qua phím `Tab`. |
| **`Detail Layout Studio`** *(Màn hình Thiết kế)* | Không gian làm việc trực quan cấp `Collection` dùng để cấu hình bố cục, khung nhóm, danh sách media và phong cách nền cho trang chi tiết của `Collection` đó. |

---

## 3. Hệ thống Lưới Cột & Co giãn Khung nhìn (`Row` & Responsive)

### 3.1 Cơ chế chia Cột ở cấp `Hàng` (`Preset` là chính, `Resizer` là tinh chỉnh)
Mỗi `Hàng` chia chiều ngang dựa trên thang 12 phần bằng nhau, nhưng người dùng tương tác qua hai lớp rõ ràng để tránh mơ hồ:

1. **Lựa chọn chính — Bộ mẫu tỉ lệ cột (`Column Presets`):**
   - **1 cột:** `100%` (`12`)
   - **2 cột cân xứng:** `50% / 50%` (`6 – 6`)
   - **2 cột bất đối xứng:**
     - `33% / 67%` (`4 – 8` — phù hợp cho Poster/Cover bên trái, Tiêu đề & Thông tin bên phải)
     - `67% / 33%` (`8 – 4` — nội dung chính bên trái, khung phụ bên phải tương tự bố cục cổ điển)
     - `25% / 75%` (`3 – 9`) và `75% / 25%` (`9 – 3`)
   - **3 cột:** `33% / 33% / 33%` (`4 – 4 – 4`) hoặc `25% / 50% / 25%` (`3 – 6 – 3`)
   - **4 cột:** `25% × 4` (`3 – 3 – 3 – 3` — phù hợp cho hàng chỉ số ngắn như Năm, Thời lượng, Điểm, Trạng thái)
2. **Tinh chỉnh bổ trợ — Thanh kéo vách ngăn (`Column Resizer`):**
   - Trong `Studio` (ở khung nhìn thiết kế chuẩn `Wide`), khi rê chuột vào khe giữa hai cột liền kề của một `Hàng` có từ `2` đến `4` cột, thanh kéo dọc xuất hiện.
   - Kéo qua lại sẽ tự động **bắt dính (`snap`) vào từng nấc nguyên `1/12`** kèm nhãn hiển thị tỉ lệ tương ứng (ví dụ `5/12 · 42%`).
   - **Giới hạn độ rộng tối thiểu khi thiết kế (`min_span(N)` theo số cột `N` của `Hàng`):**
     - **1 cột (`N = 1`):** Duy nhất `span = 12` (không có thanh kéo vách ngăn).
     - **2 cột (`N = 2`):** Mỗi cột tối thiểu **`3/12`** (`span` hợp lệ của mỗi cột nằm trong `[3..9]`, tức `25% – 75%`).
     - **3 hoặc 4 cột (`N = 3, 4`):** Mỗi cột tối thiểu **`2/12`** (`span` hợp lệ nằm trong `[2..8]` với Hàng 3 cột và `[2..6]` với Hàng 4 cột) để bảo vệ khả năng đọc văn bản và ô nhập liệu.
   - **Thuật toán `Column Resizer` (Bất biến cặp cột liền kề — *Adjacent-Pair Invariant*):**
     - Một `Hàng` gồm `N` cột (`N ∈ {2, 3, 4}`) có `N - 1` vách ngăn; khi người dùng kéo vách ngăn thứ `i` (`0 <= i <= N - 2`), **chỉ đúng hai cột liền kề** là `C[i]` (bên trái) và `C[i+1]` (bên phải) được thay đổi `span`. Mọi cột còn lại `C[k]` (`k ≠ i, i+1`) **giữ nguyên tuyệt đối** `span` hiện tại.
     - Tại thời điểm bắt đầu nhấn giữ chuột (`pointerdown`), ghi nhận tọa độ `x_0`, giá trị gốc `span_i_0`, `span_{i+1}_0`, tổng cặp bất biến `S_pair = span_i_0 + span_{i+1}_0` và ngưỡng tối thiểu `m = min_span(N)` (`m = 3` nếu `N = 2`; `m = 2` nếu `N ∈ {3, 4}`).
     - Bề rộng thực tế của 1 nấc lưới (sau khi trừ tổng khe hở cột `G_col`) là $\Delta W = \frac{W_{\text{row}} - (N - 1) \cdot G_{\text{col}}}{12}$. Với độ dịch chuyển ngang của con trỏ $\Delta x = x - x_0$, số nấc dịch chuyển là $\Delta s = \text{round}(\Delta x / \Delta W)$.
     - Cập nhật cặp cột bằng hàm kẹp biên hai đầu:

$$\text{span}_i' = \text{clamp}\!\left(\text{span}_i^{(0)} + \Delta s,\; m,\; S_{\text{pair}} - m\right), \qquad \text{span}_{i+1}' = S_{\text{pair}} - \text{span}_i'$$

     - *Bảo toàn bất biến:* Công thức trên đảm bảo $\text{span}_i' + \text{span}_{i+1}' \equiv S_{\text{pair}}$ nên tổng toàn `Hàng` luôn bằng đúng `12` tại mọi bước kéo (ví dụ kéo vách ngăn Hàng 2 cột sang phải: `4 / 8 → 5 / 7 → 6 / 6 → ... → 9 / 3` rồi dừng cứng ở biên `9 / 3`), đồng thời không bao giờ ép cột kế bên xuống dưới ngưỡng `m`. *(Trường hợp biên khi `S_pair = 2m`, ví dụ vách ngăn đầu của Hàng 4 cột `2 / 2 / 4 / 4` có `S_pair = 4 = 2 × 2`: miền `clamp` thu về `[2, 2]`, vách ngăn đó đứng yên cho tới khi cột 2 được nới rộng từ vách ngăn bên phải trước).*
     - Mảng `columns[].span` là nguồn sự thật duy nhất (`Single Source of Truth`); trường `preset` trên `Hàng` tự động đồng bộ về mã mẫu nếu khớp (như `6 / 6` → `"50_50"`) hoặc chuyển sang `"CUSTOM"` ở các tỉ lệ trung gian (như `5 / 7`).

### 3.2 Co giãn theo Bề rộng Vùng chứa (`Container Queries`)

**Nguyên tắc tách bạch Ràng buộc Thiết kế và Phép chiếu Hiển thị:**
- Mọi giới hạn `min_span(N)` ở mục 3.1 là **ràng buộc khi thiết kế và lưu trữ (`Design-time Constraints`)**.
- Toàn bộ quy tắc co giãn dưới đây là **phép chiếu bố cục lúc hiển thị (`Render-time Responsive Projection`)** dựa trên **bề rộng thực tế của vùng chứa trang chi tiết (`Container Width` — không tính theo `Window Viewport`)**. Hệ thống **tuyệt đối không** sửa đổi dữ liệu `columns[].span` của người dùng và **không âm thầm bóp méo tỉ lệ thiết kế** khi các cột vẫn nằm trên cùng một dòng.

| Ngưỡng bề rộng vùng chứa | Phân loại khung nhìn | Quy tắc hiển thị cột của `Hàng` (chỉ áp dụng khi render) |
| :--- | :--- | :--- |
| **`>= 960px`** | **Rộng (`Wide`)** | Giữ nguyên đầy đủ số cột (`1–4` cột) và chính xác tỉ lệ `span / 12` như thiết kế. |
| **`640px – 959px`** | **Vừa (`Medium`)** | - **`Hàng` 1 cột:** Giữ nguyên `100%`.<br>- **`Hàng` 2 cột:** **Giữ nguyên 100% tỉ lệ thiết kế** `span_1 : span_2` (kể cả mẫu `25% / 75%` tức `3 – 9` vẫn hiển thị đúng `25% / 75%`, tuyệt đối không ép ngầm lên `30% / 70%` vì ngưỡng thiết kế `span >= 3` đã đủ rộng ở khung `Medium`).<br>- **`Hàng` 3 cột `(s_1, s_2, s_3)`:** Nếu cả 3 cột đều `>= 4/12` (tức mẫu cân xứng `4 / 4 / 4`) thì giữ nguyên 3 cột; nếu có bất kỳ cột nào `< 4/12` thì gập dòng theo **Thuật toán tách dòng 3 cột tất định** ngay bên dưới.<br>- **`Hàng` 4 cột `(s_1, s_2, s_3, s_4)`:** Gập thành lưới `2 dòng` giữ nguyên tỉ lệ tương đối của từng cặp (`Dòng 1: C_1 \| C_2` theo tỉ lệ `s_1 : s_2`; `Dòng 2: C_3 \| C_4` theo tỉ lệ `s_3 : s_4` — với mẫu `3 – 3 – 3 – 3` tương đương `50% / 50%` mỗi dòng; mọi cặp hợp lệ đều tự đạt tối thiểu `2 / (2+6) = 25%`). |
| **`< 640px`** | **Hẹp (`Narrow`)** | Toàn bộ các `Hàng` nhiều cột gập hoàn toàn về **1 cột dọc (`100%`)** theo `stack_order`; đồng thời các `Khung` có chia đôi `2 cột con` bên trong cũng tự gập về `1 cột dọc`. |

#### Thuật toán tách dòng `Hàng` 3 cột ở khung nhìn `Vừa (Medium)` khi có cột `< 4/12`
Để giữ nguyên thứ tự đọc trái sang phải (`C_1 → C_2 → C_3`) mà không mặc định đẩy cứng cột thứ 3 xuống dòng một cách tùy tiện, bộ dựng bố cục so sánh hai phương án tách thành *1 dòng ghép đôi + 1 dòng đơn `100%`* dựa trên tỉ lệ bề rộng hiệu dụng của cột nhỏ hơn trên dòng ghép đôi:
- **Phương án Tách Trái** (`Dòng 1: C_1 | C_2` theo tỉ lệ `s_1 : s_2`; `Dòng 2: C_3` chiếm `100%`):

$$r_{\text{left}} = \frac{\min(s_1, s_2)}{s_1 + s_2}$$

- **Phương án Tách Phải** (`Dòng 1: C_1` chiếm `100%`; `Dòng 2: C_2 | C_3` theo tỉ lệ `s_2 : s_3`):

$$r_{\text{right}} = \frac{\min(s_2, s_3)}{s_2 + s_3}$$

- **Quy tắc chọn tất định:**
  1. **Kiểm tra ngưỡng sàn dòng đôi (`25%`):** Nếu `max(r_left, r_right) < 0.25` (tức ghép cặp nào cũng tạo ra cột hẹp hơn ngưỡng tối thiểu `3/12` của dòng 2 cột — xảy ra duy nhất ở cấu hình `2 / 8 / 2` do `2 / (2+8) = 20%`), cả 3 cột gập thẳng về **1 cột dọc (`100%` × 3)** theo `stack_order`.
  2. **Ưu tiên cặp có cột hẹp rộng hơn (hòa thì ưu tiên giữ cặp đầu `C_1 | C_2`):**
     - Nếu `r_left >= r_right`: chọn **Phương án Tách Trái** (`[C_1, C_2]` trên Dòng 1, `[C_3]` xuống Dòng 2 `100%`).
     - Nếu `r_right > r_left`: chọn **Phương án Tách Phải** (`[C_1]` trên Dòng 1 `100%`, `[C_2, C_3]` xuống Dòng 2).
- **Bảng minh họa các trường hợp điển hình:**
  - `3 / 6 / 3`: `r_left = 3/9 = 33,3%`, `r_right = 3/9 = 33,3%` (hòa → chọn Tách Trái). Dòng 1 hiển thị `C_1 (33,3%) | C_2 (66,7%)` (cột 1 được nới từ `25%` lên đúng `4/12`), còn `C_3` xuống Dòng 2 chiếm `100%`.
  - `2 / 5 / 5`: `r_left = 2/7 ≈ 28,6% < r_right = 5/10 = 50%` (chọn Tách Phải). `C_1` đứng riêng Dòng 1 (`100%`), còn hai cột rộng `C_2 | C_3` giữ nguyên cạnh nhau ở Dòng 2 (`50% / 50%`).
  - `6 / 3 / 3`: `r_left = 33,3% < r_right = 50%` (chọn Tách Phải). Nội dung chính `C_1` chiếm trọn Dòng 1 (`100%`), hai cột phụ `C_2 | C_3` chia đôi Dòng 2 (`50% / 50%`).
  - `2 / 8 / 2`: `max(20%, 20%) < 25%` → gập về 3 dòng dọc `100%`.

### 3.3 Thứ tự xếp chồng khi gập về 1 cột (`Column Stack Order`)
- Mặc định khi khung nhìn hẹp (`< 640px`), các cột trong một `Hàng` xếp chồng từ trên xuống dưới theo thứ tự `Cột 1 → Cột 2 → Cột 3 → Cột 4` (Trái sang Phải).
- Trên bảng thuộc tính của `Hàng` (từ 2 cột trở lên), người dùng có thể chỉnh **Thứ tự xếp chồng khi thu hẹp** (ví dụ: ở Hàng 2 cột `Cột 1: Cover (33%) | Cột 2: Tiêu đề & Tóm tắt (67%)`, có thể chọn `Đảo thứ tự khi hẹp: Cột 2 lên trước Cột 1` để người đọc thấy ngay Tiêu đề trước khi cuộn qua ảnh bìa lớn).

---

## 4. Hệ thống Khoảng cách & Nền Đa lớp (`Spacing` & `Backdrop`)

### 4.1 Thang khoảng cách đồng bộ & Chế độ tùy chỉnh `px`
Để các trang chi tiết luôn có nhịp điệu đồng nhất mà không bắt người dùng chỉnh từng con số rời rạc:

1. **Mặc định — Thang khoảng cách 3 mức (`Spacing Density`):**

| Mức thang | Lề ngoài trang (`Page Padding`) | Khoảng cách giữa các `Hàng` (`Row Gap`) | Đệm trong `Khung` (`Frame Padding`) | Khoảng cách giữa các `Khối` (`Block Gap`) |
| :--- | :---: | :---: | :---: | :---: |
| **Chặt (`Compact`)** | `16px` | `12px` | `12px` | `8px` |
| **Vừa (`Default`)** | `28px` | `20px` | `20px` | `14px` |
| **Thoáng (`Spacious`)** | `40px` | `32px` | `28px` | `20px` |

2. **Tùy chọn nâng cao — Công tắc `"Tùy chỉnh px"`:**
   - Khi bật ở cấp `Trang`, mở 4 thanh trượt có giới hạn an toàn: `Page Padding (12–64px)`, `Row Gap (8–48px)`, `Frame Padding mặc định (8–40px)`, `Block Gap (4–32px)`.
   - Ở cấp từng `Khung` riêng lẻ, cho phép ghi đè **`Đệm riêng của Khung`** (`Mặc định theo Trang` | `Không đệm 0px — tràn sát viền khung` | thanh trượt `4–48px`) và độ bo góc `Khung` (`Mặc định` | `Vuông 0px` | `Nhẹ 8px` | `Vừa 12px` | `Tròn 20px`).
3. **Quy tắc cộng dồn với khối `Khoảng trống (Spacer)`:**
   - Khối `Spacer` luôn **cộng thêm** chiều cao của chính nó vào khoảng cách `Gap` sẵn có giữa hai phần tử.
   - Trong `Studio`, khi chọn hoặc rê chuột vào `Spacer`, giao diện hiển thị rõ nhãn đo lường dạng `Khoảng trống: +24px (Tổng khoảng cách thực tế: 44px)` để người thiết kế kiểm soát chính xác khoảng thở thị giác.

### 4.2 Sự phối hợp giữa `Max Width` và Lớp nền (`Backdrop`)
- **Lớp nền (`Backdrop` — gồm ảnh nền, hiệu ứng mờ `Hero Fade` và màu `Tint`)** luôn trải rộng **tràn 100% diện tích khung nhìn** của vùng trang chi tiết (từ mép sát thanh điều hướng trái tới mép phải cửa sổ).
- **Vùng nội dung (`Content Container` chứa các `Hàng`)** nằm nổi bên trên lớp nền, căn giữa theo chiều ngang và tuân theo thiết lập **`Bề rộng nội dung tối đa (Max Width)`**:
  - `Tập trung (768px)` — tối ưu cho đọc chữ dài, ghi chú, sách.
  - `Tiêu chuẩn (1024px)` — cân bằng cho đa số bộ sưu tập 2 cột.
  - `Rộng (1280px)` — phù hợp cho bố cục 3–4 cột, nhiều hình ảnh.
  - `Toàn khung (100%)` — giãn hết chiều ngang cửa sổ.

### 4.3 Hệ thống Nền Đa lớp (`Layered Backdrop System`)

#### A. Bộ Preset phong cách nền & Nút "Tinh chỉnh"
Trong bảng thuộc tính của `Trang`, phần **Nền trang** mặc định hiển thị gọn gàng với 3 mẫu chọn nhanh:
- **`Phẳng (Flat)`:** Nền phẳng chuẩn theo giao diện ứng dụng, tắt ảnh nền và tắt phủ màu — sạch sẽ, tối giản.
- **`Nhẹ (Subtle)`:** Phủ màu `Tint` dịu (cường độ `12%`) hòa vào nền, không dùng ảnh nền (hoặc nếu bật ảnh nền thì làm nhòe sâu `Blur 32px` và che mờ `Scrim 80%`).
- **`Điện ảnh (Cinematic)`:** Trải ảnh nền theo kiểu `Hero Fade` ở phần đầu trang, độ nhòe nhẹ (`Blur 6px`), lớp che `Scrim` chuyển sắc mượt xuống màu `Tint` bên dưới.

Ngay bên dưới 3 mẫu là nút mở rộng **`Tinh chỉnh chi tiết`** dành cho người dùng muốn kiểm soát từng thông số riêng: *Nguồn màu Tint, Cường độ Tint (`0% – 35%`), Bật/Tắt ảnh nền, Kiểu trải ảnh (`Hero Fade` / `Toàn trang`), Độ nhòe (`Blur 0–40px`), Độ che phủ (`Scrim 20%–92%`), và Ảnh nền mặc định của Collection*.

#### B. Chuỗi ưu tiên hiển thị Nền & Dòng trạng thái minh bạch

```mermaid
flowchart TD
    START["Mở trang Chi tiết của Item X"] --> BG_TOGGLE{"Collection có bật\nẢnh nền trang chi tiết?"}
    BG_TOGGLE -->|Không| CHECK_TINT["Chỉ hiển thị Lớp màu Tint"]
    BG_TOGGLE -->|Có| ITEM_BG{"Item X có Asset\nrole = BACKGROUND?"}
    ITEM_BG -->|Có| USE_ITEM_BG["Dùng Ảnh BACKGROUND của Item X\n(Áp dụng tâm ảnh riêng của Item X)"]
    ITEM_BG -->|Không| COL_BG{"Collection có cài đặt\nẢnh nền mặc định?"}
    COL_BG -->|Có| USE_COL_BG["Dùng Ảnh nền mặc định của Collection\n(Áp dụng tâm ảnh của Collection)"]
    COL_BG -->|Không| CHECK_TINT

    USE_ITEM_BG --> CHECK_TINT
    USE_COL_BG --> CHECK_TINT

    CHECK_TINT --> TINT_MODE{"Chế độ màu Tint?"}
    TINT_MODE -->|Trung tính| NEUTRAL["Màu nền gốc của Theme hiện tại"]
    TINT_MODE -->|Cố định Collection| STATIC_TINT["Màu / Gradient của Collection"]
    TINT_MODE -->|Dynamic Ambient| EXTRACT{"Item X có ảnh BACKGROUND\nhoặc ảnh COVER hợp lệ?"}
    EXTRACT -->|Có| DYN_COLOR["Trích xuất màu chủ đạo từ ảnh của Item X"]
    EXTRACT -->|Không| STATIC_TINT
```

- **Minh bạch nguồn đang áp dụng trong `Studio`:** Tại mục Nền của bảng thuộc tính, hệ thống luôn hiển thị một dòng chỉ báo chỉ đọc phản ánh đúng `Sample Item` đang chọn, ví dụ:
  - *`Đang hiển thị: Ảnh nền riêng của Item "Inception"`*
  - *`Đang hiển thị: Ảnh nền mặc định của Collection (do Item này chưa có BACKGROUND)`*
  - *`Đang hiển thị: Màu Tint dự phòng của Collection (do Item chưa có ảnh để trích màu động)`*
- **Tách biệt Tâm ảnh (`Focal Point`) và Độ phóng (`Zoom`):**
  - Ảnh nền mặc định cấp `Collection` sử dụng tọa độ tâm ảnh `(position_x, position_y)` và `zoom` lưu trong cấu hình `Collection`.
  - Ảnh `BACKGROUND` riêng của từng `Item` sử dụng tâm ảnh riêng của liên kết `ItemAsset` đó (mặc định căn giữa `50%, 50%`), **tuyệt đối không** lấy tâm ảnh của `Collection` áp đè lên ảnh riêng của `Item`.

#### C. Thích ứng Lớp phủ `Scrim` và Màu `Tint` theo Theme Sáng / Tối
Không giả định ứng dụng chỉ chạy ở nền tối; lớp nền phải tự động đảo chiều ánh sáng theo Theme đang bật của ứng dụng:
- **Khi ở Giao diện Tối (`Dark Mode`):**
  - Màu `Tint` được nội suy trong không gian màu `oklch` ở vùng độ sáng thấp (`Lightness` thấp).
  - Lớp phủ `Scrim` phủ màu tối lên trên ảnh nền (và với `Hero Fade`, chân ảnh chuyển dần sang màu nền tối đặc `100%`) để **chữ sáng** luôn đạt độ tương phản chuẩn đọc rõ.
- **Khi ở Giao diện Sáng (`Light Mode`):**
  - Màu `Tint` được nội suy ở vùng độ sáng cao, sắc độ dịu nhẹ (pastel).
  - Lớp phủ `Scrim` **đảo chiều sang phủ lớp sáng mờ** lên trên ảnh nền (chân ảnh `Hero Fade` hòa dần vào màu nền sáng đặc `100%`) để **chữ tối** giữ nguyên độ sắc nét, không bao giờ xảy ra hiện tượng phủ mảng đen cục bộ hay chữ sáng chìm trên nền trắng.

---

## 5. Đặc tả Khung (`Frame`) & Danh mục Khối (`Block`)

### 5.1 Hai trục cấu hình độc lập của `Khung` (`Kiểu` × `Hành vi`)
Thay vì trộn chung vào một danh sách loại trừ nhau, mỗi `Khung` được cấu hình qua hai thuộc tính độc lập để có thể kết hợp linh hoạt (ví dụ: *Khung nổi Card có thể Đóng-mở*, hoặc *Khung Viền chia nhiều Tab*):

| Thuộc tính 1: **Kiểu hiển thị (`Style`)** | Mô tả hình thức |
| :--- | :--- |
| **`Card` (Khung nổi)** | Có nền bán trong suốt (hiệu ứng kính mờ nhẹ hòa cùng màu nền trang), đường viền mảnh và bóng đổ tinh tế. |
| **`Viền` (`Outlined`)** | Nền hoàn toàn trong suốt để lộ lớp nền trang phía sau, phân tách với xung quanh bằng đường viền mảnh. |
| **`Tàng hình` (`Ghost`)** | Không nền, không viền, đệm mặc định bằng `0` — dùng để gom nhóm logic hoặc chia 2 cột con mà không tạo thêm khung hộp bao quanh. |

| Thuộc tính 2: **Hành vi (`Behavior`)** | Mô tả tương tác |
| :--- | :--- |
| **`Thường` (`Static`)** | Luôn hiển thị cố định nội dung bên trong; có thể bật/tắt thanh tiêu đề `Khung` (gồm biểu tượng tùy chọn và tên khung). |
| **`Đóng-mở` (`Collapsible`)** | Bắt buộc có thanh tiêu đề kèm mũi tên thu gọn/mở rộng. Cho phép chọn trạng thái ban đầu khi mở trang là **`Mở sẵn`** hoặc **`Thu gọn sẵn`** (hữu ích cho mục *Spoiler*, *Ghi chú thô*, *Thông số phụ*). |
| **`Tab` (`Tabbed`)** | Thanh tiêu đề trở thành dải chuyển đổi giữa nhiều **Ngăn Tab (`Tab Panes`)** do người dùng đặt tên và sắp thứ tự. Mỗi ngăn Tab có tùy chọn chia `1` hoặc `2 cột con` riêng cho các `Khối` bên trong nó. |

**Quy tắc kéo thả vào `Khung Tab` trong `Studio`:**
- Khi người dùng đang giữ chuột kéo một `Khối` và rê con trỏ đè lên nhãn của một ngăn Tab đang không mở trong khoảng thời gian **`0,5 giây` (`500ms`)**, `Studio` tự động chuyển sang mở ngăn Tab đó (kèm hiệu ứng nháy nhẹ trên nhãn Tab) để người dùng thả phần tử trực tiếp vào đúng ngăn mong muốn.

### 5.2 Phân loại Khay phần tử (`Block Palette`) theo Chức năng Người dùng
Khay phần tử trong `Studio` phân nhóm hoàn toàn theo **ý nghĩa sử dụng thực tế**, ẩn mọi chi tiết lưu trữ kỹ thuật bên dưới:

1. **Nhóm `Dữ liệu` (`Data`):**
   - Danh sách toàn bộ `Attributes` đang hoạt động (`deleted_at IS NULL`) của `Collection` — tách rõ nhóm *Chưa đặt lên trang* (có nhãn `Mới` cho trường vừa tạo hoặc vừa khôi phục) và nhóm *Đã có trên trang* (làm mờ kèm dấu kiểm `✓` để tránh đặt trùng một trường ở hai nơi; bấm vào sẽ cuộn và chọn ngay khối đó trên Canvas).
   - Nút **`+ Tạo trường mới`** mở nhanh hộp thoại thêm `Attribute` mà không cần rời khỏi `Studio`.
   - Các khối dữ liệu gốc của `Item`: **`Tiêu đề Item`** (`SYSTEM_TITLE`), **`Nút Yêu thích`** (`SYSTEM_FAVORITE`), **`Thông tin hệ thống`** (`ID`, `Ngày tạo`, `Cập nhật lần cuối`), và **`Liên kết ngược` (`Referenced By`)**.
2. **Nhóm `Media` (`Media`):**
   - Hiển thị các khối tương ứng với `Asset Roles` của hệ thống:
     - Vai trò đơn (`Singular`): **`Ảnh đại diện (Cover)`**, **`Ảnh biểu ngữ (Banner)`**, **`Biểu trưng (Logo)`**. *(Lưu ý: `BACKGROUND` được quản lý ở phần Nền trang, nhưng nếu người dùng muốn xem/tải ảnh nền như một khối riêng trong chế độ Sửa thì vẫn có ô quản lý trong thanh công cụ Media của Item).*
     - Vai trò danh sách (`Plural`): **`Bộ sưu tập ảnh (Gallery)`**, **`Ảnh chụp màn hình (Screenshots)`**, **`Tệp đính kèm (Attachments)`**.
   - Nếu một `Asset Role` hiện đang tắt trong `CollectionSettings.media.allowed_roles` (hoặc `media_enabled = false`), khối đó hiện trạng thái khóa nhẹ kèm nút bật nhanh quyền vai trò đó ngay khi kéo vào trang.
3. **Nhóm `Bố cục` (`Layout`):**
   - **`Hàng mới`** (kèm chọn nhanh mẫu 1, 2, 3, 4 cột) và **`Khung nhóm mới`** (Thường, Đóng-mở, hoặc Tab).
4. **Nhóm `Trang trí & Tiện ích` (`Decorative & Widgets`):**
   - Trang trí tĩnh: **`Tiêu đề phân mục` (`Section Heading`)**, **`Đường kẻ phân cách` (`Divider` — nét liền / nét đứt / mờ hai đầu)**, **`Khoảng trống` (`Spacer`)**, và **`Hộp ghi chú cố định` (`Static Callout` — văn bản hướng dẫn hoặc quy ước chung của Collection)**.
   - Tiện ích tổng hợp (chi tiết tại **Mục 10**): **`Biểu đồ tổng hợp` (`Chart Block`)** và **`Đồng hồ đếm phiên` (`Pomodoro / Session Timer`)**.

### 5.3 Biến thể hiển thị của Trường dữ liệu (`Display As`)
Theo quy tắc phân tầng tại [field-types-spec.md](./field-types-spec.md#12-mô-hình-4-tầng-trách-nhiệm), các thông số mang ngữ nghĩa dữ liệu (đơn vị đo `unit`, mã tiền tệ `currency_code`, thang điểm tối đa của `rating`, danh sách lựa chọn `choices`) được định nghĩa thống nhất trong **`attributes.options`**, còn `Studio` chỉ chọn **cách vẽ khối dữ liệu trên trang chi tiết (`Display Variant`)**:

| Kiểu `Attribute` gốc | Các tùy chọn `Hiển thị dạng` (`Display Variant`) trên `Detail View` | Thuộc nhóm `Quick-Interact` ở `Detail View Mode`? |
| :--- | :--- | :---: |
| **`number`** *(gộp cả số nguyên, thập phân, đơn vị, tiền tệ, `%`)* | - `Con số chuẩn` (tự động áp dụng đơn vị/tiền tệ/`%` từ `attributes.options`)<br>- `Thanh tiến độ` (`Progress Bar` — cấu hình giá trị tối đa cố định như `100` hoặc lấy theo một trường `number` khác của cùng `Item`, ví dụ *Số trang đã đọc / Tổng số trang*)<br>- `Huy hiệu điểm` (`Score Badge` — ô điểm nổi bật tự đổi sắc thái màu theo ngưỡng) | **Có** với *Thanh tiến độ* (có công tắc khóa chỉ-đọc) |
| **`rating`** | - `Dải biểu tượng` (`Rating Icons` — vẽ sao/tim theo `max` và `allow_half` trong `options`)<br>- `Huy hiệu điểm gọn` (`Compact Score Badge`, ví dụ `★ 8.5 / 10`) | **Có** |
| **`counter`** | - `Cụm nút đếm đầy đủ` (hiển thị toàn bộ các nút bước nhảy trong `options.actions` và nút `Reset`)<br>- `Bộ đếm thu gọn` (`[ - ] Giá trị [ + ]`) | **Có** |
| **`checkbox`** | - `Ô kiểm tương tác` (`Interactive Checkbox`)<br>- `Nhãn Đúng / Sai` hoặc `Huy hiệu trạng thái` (chỉ đọc) | **Có** với *Ô kiểm tương tác* |
| **`multiselect`** *(gồm cả `tags`)* | - `Dải viên thuốc` (`Badges / Pills`)<br>- `Lưới lựa chọn` (`Choice Grid` — hiển thị toàn bộ `choices` của trường và đánh dấu các mục đang chọn; đổi tên từ *Checklist* để phân biệt rõ với `FieldType: checklist`) | **Có** với *Lưới lựa chọn* |
| **`checklist`** | - `Danh sách công việc` (kèm thanh tiến độ `%` hoàn thành nếu bật)<br>- `Chỉ hiện các mục chưa xong` (thu gọn các dòng đã hoàn thành vào nhóm đóng/mở) | **Có** |
| **`date` / `datetime`** | - `Ngày giờ chuẩn` (kèm nhãn trạng thái hạn nếu bật `due_indicator`)<br>- `Đếm ngược / Khoảng cách thời gian` (`Countdown` — ví dụ *"Còn 12 ngày 4 giờ"* hoặc *"Quá hạn 2 ngày"*, tự động tắt báo quá hạn khi trường hoàn thành liên kết đã đạt) | Không |
| **`text` / `textarea` / `markdown`** | - `Văn bản / Tài liệu chuẩn`<br>- `Trích dẫn nổi bật` (`Blockquote` — cho `text`/`textarea`)<br>- `Khối thu gọn` (giới hạn chiều cao ban đầu kèm nút *Đọc thêm / Thu gọn*)<br>- `Khối mã đơn cách` (`Monospace` — cho `text`/`textarea`) | Không (chỉ sửa trong `Edit Mode`) |
| **`url` / `email` / `phone` / `location`** | - `Liên kết / Thẻ thông tin chuẩn` (kèm nút sao chép nhanh hoặc mở ngoài)<br>- `Nút bấm hành động` (`Action Button` mang nhãn tùy chỉnh) | Không |
| **`audio` / `video`** | - `Trình phát tiêu chuẩn` (*Click-to-load* cho nguồn URL ngoài; đồng bộ nhảy giây với trường `timestamps`)<br>- `Trình phát thu gọn` (`Mini Player` — cho `audio`) / `Trình phát dạng sóng` (`Waveform Player` — cho tệp `audio` cục bộ) | Không |
| **`image` / `file` / `sketch`** *(khi `multiple: true`)* & **`reference`** | Dùng chung 4 chế độ bố cục danh sách tại mục **5.5** bên dưới. | Không |

Ngoài ra, mọi khối Trường dữ liệu đều có tùy chọn **Cách hiển thị Nhãn tên trường (`Label Placement`)**: `Phía trên giá trị (Stacked)` | `Nằm ngang bên trái (Inline Key–Value)` | `Ẩn nhãn (Hidden)`.

### 5.4 Quy tắc bảo vệ khối `Tiêu đề Item` (`Title Block`)
- `Tiêu đề Item` (`items.title`) là thuộc tính định danh bắt buộc của mọi bản ghi trong cơ sở dữ liệu.
- Trong `Studio`, người dùng có thể kéo khối `Tiêu đề Item` tới bất kỳ cột/khung nào, chỉnh cỡ chữ (`Vừa / Lớn / Tiêu điểm`), căn lề, hoặc ghép hiển thị kèm `Logo` của Item.
- **Không cho phép xóa hẳn khối `Tiêu đề Item` khỏi cấu hình.** Nếu người dùng muốn tạo trang chỉ trưng bày hình ảnh, chỉ cho phép bật tùy chọn **"Ẩn khối Tiêu đề trên thân trang"** kèm hộp thông báo nhắc nhở:
  - Khi khối `Tiêu đề Item` đang bị ẩn trên thân trang ở `Detail View Mode`, thanh điều hướng cố định phía trên cùng của màn hình Chi tiết **luôn hiển thị rõ tên của `Item`** để người dùng không mất ngữ cảnh định danh.
  - Khi chuyển sang `Detail Edit Mode`, khối nhập `Tiêu đề Item` tự động hiện lại tại vị trí của nó để đảm bảo có thể đổi tên và kiểm tra ràng buộc bắt buộc nhập.

### 5.5 Đặc tả chi tiết các Chế độ Hiển thị Danh sách (`Media` & `Reference`)

Áp dụng cho các khối danh sách `Media` (`Gallery`, `Screenshots`, `Attachments`) và trường liên kết `Reference` (với khác biệt hành vi bấm chọn được quy định nghiêm ngặt bên dưới):

#### A. Bốn chế độ bố cục danh sách

| Chế độ | Mô tả bố cục & Thông số cấu hình | Quy tắc tương tác chi tiết |
| :--- | :--- | :--- |
| **1. Hàng ngang kéo qua lại (`Horizontal Carousel`)** | Xếp trên 1 hàng ngang duy nhất.<br>- *Thông số:* Chiều cao hàng (`Nhỏ 120px` / `Vừa 180px` / `Lớn 260px` / tùy chỉnh) và Tỉ lệ khung (`Giữ tỉ lệ gốc của từng ảnh`, `16:9`, `2:3`, `1:1`). | - **Ngưỡng phân biệt Kéo và Click (`5px`):** Hỗ trợ cuộn bằng bàn di (trackpad), con lăn ngang và nhấn giữ chuột kéo (`drag-to-scroll`). Chỉ khi quãng đường di chuyển con trỏ từ lúc nhấn xuống tới lúc nhả chuột **`< 5px`** mới tính là sự kiện `Click` vào phần tử; nếu `>= 5px` thì kích hoạt chế độ kéo cuộn và hủy sự kiện click để không mở nhầm.<br>- **Nút điều hướng `<` `>` luôn dễ nhận biết:** Khi danh sách còn phần tử bị khuất về bên trái hoặc bên phải, nút mũi tên ở phía tương ứng **luôn hiện sẵn ở mức mờ nhẹ** (đậm rõ lên khi rê chuột vào vùng khối) và tự ẩn hẳn khi đã chạm mép đầu/cuối. |
| **2. Lưới thu gọn (`Expandable Grid`)** | Xếp thành lưới nhiều cột.<br>- *Thông số:* Cỡ ô / Số cột (`2–6 cột`), Tỉ lệ khung ô, và Số hàng hiển thị ban đầu (`1`, `2`, `3` hàng, hoặc `Hiện tất cả`). | **Tách bạch rõ 2 nút hành động khi số lượng phần tử vượt quá giới hạn hàng ban đầu:**<br>1. **Ô ảnh cuối phủ lớp mờ `+N` *(chỉ áp dụng cho Media)*:** Bấm vào ô này sẽ **mở ngay hộp xem `Media Lightbox`** bắt đầu từ đúng bức ảnh đó để duyệt toàn màn hình.<br>2. **Nút văn bản `Xem thêm (+N)` đặt bên dưới chân lưới:** Bấm vào nút này sẽ **bung mở rộng toàn bộ các hàng còn lại ngay tại chỗ trên trang** (và đổi nhãn nút thành `Thu gọn`). |
| **3. Tiêu điểm (`Featured / Bento`)** *(Chỉ cho Media)* | 1 khung hiển thị lớn làm tâm điểm kết hợp dải hình thu nhỏ (`thumbnails`) nằm bên dưới hoặc bên phải.<br>- *Thông số:* Vị trí dải thu nhỏ (`Dưới` / `Phải`), Tỉ lệ khung chính (`16:9` / `4:3` / `Tự khớp`). | Bấm vào hình thu nhỏ sẽ đổi nội dung đang hiển thị trên khung tiêu điểm chính; bấm trực tiếp vào khung tiêu điểm chính sẽ mở `Media Lightbox` toàn màn hình. |
| **4. Danh sách dòng gọn (`Compact List` / `Pills`)** | - Với `Attachments`: Từng dòng hiển thị biểu tượng loại tệp, tên tệp gốc (`original_filename`), dung lượng và nút mở tệp.<br>- Với `Reference`: Dải viên thuốc (`Badges / Pills`) gồm biểu tượng Collection đích + ảnh thu nhỏ nhỏ (nếu có) + tiêu đề Item đích. | Có thể giới hạn số dòng hiển thị ban đầu kèm nút `Xem thêm (+N) / Thu gọn` tại chỗ tương tự chế độ Lưới. |

#### B. Ranh giới hành vi bắt buộc giữa `Media` và `Item Reference`
- **Chỉ các khối `Media` mới mở `Media Lightbox`:** Bấm vào ảnh/video trong `Cover`, `Banner`, `Logo`, `Gallery`, `Screenshots` mở trình xem toàn màn hình (phóng to/thu nhỏ, chuyển ảnh bằng phím mũi tên `←` `→`, thoát bằng `Esc`).
- **`Item Reference` luôn điều hướng sang `Item` đích:** Bấm vào bất kỳ thẻ hoặc viên thuốc nào trong trường `Reference` (dù đang trình bày dạng *Hàng ngang* hay *Lưới thẻ có ảnh bìa*) sẽ **điều hướng trực tiếp sang trang Chi tiết của `Item` được liên kết đó** và đẩy `Item` trước vào lịch sử quay lại (`Back to "<Tên Item trước>"`). Tuyệt đối không mở `Media Lightbox` cho trường `Reference`.
- **Quy tắc hiển thị Video:** Mặc định **tắt tự động phát (`Autoplay Off`)** khi mở trang chi tiết để tránh gây mất tập trung và tốn tài nguyên. Cung cấp tùy chọn bật/tắt *"Xem trước không tiếng khi rê chuột vào (`Hover-to-preview`, tắt mặc định)"* trên cấu hình khối Media.

---

## 6. Quy tắc Trạng thái Rỗng & Đồng bộ Vòng đời Trường Dữ liệu

### 6.1 Ma trận Xử lý Trạng thái Rỗng theo từng Cấp

| Cấp phần tử | Hành vi ở `Detail View Mode` khi dữ liệu trống | Hành vi ở `Detail Edit Mode` | Cấu hình điều khiển |
| :--- | :--- | :--- | :--- |
| **Khối Trường dữ liệu (`Attribute Block`)** | **Mặc định giữ nguyên vị trí ô** và hiển thị ký hiệu gạch ngang mờ `—` để bảo toàn căn hàng thẳng tắp giữa các cột (đặc biệt quan trọng cho hàng chỉ số như `Năm \| Thời lượng \| Điểm`). | Luôn hiển thị đầy đủ ô nhập liệu tại đúng vị trí. | Công tắc **`Giữ chỗ khi trống`** trên từng khối trường (**mặc định: BẬT**). Khi tắt (ví dụ cho trường văn bản dài), trường trống sẽ tự ẩn đi ở `Detail View Mode`. |
| **Khối `Media` đơn & danh sách** | - `Cover`: Áp dụng đúng quy trình `default_cover_mode` (`SYSTEM` / `CUSTOM` / `NONE`) của `CollectionSettings`. Nếu `NONE` và Item chưa có Cover thì ẩn khối (trừ khi bật *Giữ chỗ khi trống*).<br>- `Banner`, `Logo`, `Gallery`, `Screenshots`, `Attachments`: Tự ẩn khối nếu Item chưa có Asset nào thuộc vai trò đó. | Luôn hiển thị khung tải lên / chọn tệp tại đúng vị trí (nếu `media_enabled = true` và vai trò nằm trong `allowed_roles`). | Công tắc **`Giữ chỗ khi trống`** (**mặc định: TẮT** đối với các khối Media phụ để không hiện khung ảnh trống rỗng khi xem). |
| **Khung (`Frame`)** | **Tự động ẩn toàn bộ `Khung`** (ẩn cả tiêu đề khung, viền và đệm) khi **tất cả** các khối dữ liệu/media nằm bên trong nó đều không có giá trị — bất kể các khối con bên trong có bật *Giữ chỗ khi trống* hay không — nhằm tránh hiện một chiếc hộp chỉ toàn dấu `—` hoặc tiêu đề lơ lửng. *(Ngoại lệ: Khung chỉ chứa thuần khối `Trang trí` tĩnh thì luôn hiện).* | Luôn hiển thị đầy đủ `Khung` và toàn bộ các trường bên trong để người dùng nhập liệu (với `Khung Đóng-mở`, nếu bên trong có trường bắt buộc `required` bị thiếu thì tự động bung mở). | Tự động theo quy tắc chuẩn (có tùy chọn nâng cao *"Luôn hiện khung kể cả khi trống"* mặc định tắt). |
| **Ngăn Tab trong `Khung Tab`** | Ngăn Tab nào có toàn bộ nội dung bên trong đều rỗng thì **tự động ẩn nhãn Tab đó** trên thanh chuyển Tab ở `Detail View Mode` (tự động kích hoạt ngăn Tab đầu tiên có dữ liệu). Nếu mọi ngăn Tab đều rỗng thì ẩn toàn bộ `Khung Tab`. | Luôn hiển thị đầy đủ tất cả các ngăn Tab đã thiết kế để người dùng chuyển qua lại nhập liệu. | Tự động. |
| **Cột của `Hàng` (`Row Column`)** | **Mặc định giữ nguyên tỉ lệ chia cột** đã thiết kế ngay cả khi một cột bị trống hoàn toàn (ví dụ ở Hàng `Cover 25% \| Thông tin 75%`, nếu Item không có Cover thì cột chữ vẫn giữ bề rộng `75%`, không tự giãn bè ra toàn trang gây lạ mắt). | Luôn giữ đúng tỉ lệ cột vì các khối nhập liệu bên trong luôn hiển thị. | Công tắc **`Thu cột trống`** trên từng `Hàng` (**mặc định: TẮT**). Khi bật, cột nào có mọi `Khung` bên trong đều bị ẩn sẽ nhường phần chiều rộng của nó cho các cột còn lại trong cùng `Hàng`. |

### 6.2 Vòng đời Đồng bộ giữa `Manage Fields` và `collection_detail_layouts`

```mermaid
flowchart LR
    ATTRS["Danh sách Attributes hiện có\ncủa Collection trong DB"]
    LAYOUT["Bản ghi collection_detail_layouts.rows\n(Lưu tham chiếu attribute_id)"]
    HIDDEN["Cột hidden_attribute_ids\n(Người dùng chủ động ẩn khỏi trang)"]

    ATTRS --> DIFF{"Đối chiếu khi Render\nhoặc mở Studio"}
    LAYOUT --> DIFF
    HIDDEN --> DIFF

    DIFF -->|"Có trong rows\nvà tồn tại trong DB"| RENDER_PLACED["Render tại đúng vị trí\nđã kéo thả"]
    DIFF -->|"Chưa có trong rows\nvà KHÔNG nằm trong hidden"| RENDER_FALLBACK["Tự động gom vào Khung\n'Trường khác' ở cuối trang\n(Hiện nhãn 'Mới' trong Studio)"]
    DIFF -->|"Nằm trong hidden_attribute_ids"| SKIP_VIEW["Ẩn ở View & Layout Edit\n(Vẫn sửa được ở 'Form nhanh')"]
    DIFF -->|"Node trong layout trỏ tới\nattribute_id không còn tồn tại"| CLEANUP["Bỏ qua an toàn khi Render &\nTự dọn sạch khi xóa Attribute"]
```

1. **Khi thêm `Attribute` mới sau khi đã thiết kế bố cục:**
   - Trường mới **không bao giờ bị giấu kín chờ kéo thả**. Vì `attribute_id` mới chưa xuất hiện trong `rows` và chưa nằm trong `hidden_attribute_ids`, bộ dựng giao diện tự động gom toàn bộ các trường chưa đặt vào một `Khung` mặc định mang tiêu đề **"Trường khác"** ở dưới cùng của trang (tuân thủ cùng quy tắc: nếu các trường mới này đều chưa có dữ liệu trên Item đang xem thì khung *"Trường khác"* tự ẩn ở `Detail View Mode`, còn khi bấm `Edit` thì hiện ngay ở cuối trang để nhập).
   - Khi người dùng mở `Detail Layout Studio`, các trường này xuất hiện nổi bật ở đầu khay `Dữ liệu` kèm huy hiệu **`Mới`**. Người dùng có thể kéo chúng vào bất kỳ vị trí nào trên trang, hoặc chủ động bấm **"Ẩn khỏi trang"** (đưa ID vào `hidden_attribute_ids` — dữ liệu trong `items.properties` vẫn được bảo toàn nguyên vẹn).
2. **Khi xóa một `Attribute` trong `Manage Fields` (đưa vào mục `"Trường đã xóa"` — `attributes.deleted_at IS NOT NULL`):**
   - Ngay lúc trường được đưa vào mục *"Trường đã xóa"*, tầng dịch vụ tự động quét bản ghi `collection_detail_layouts` tương ứng (nếu có) để loại bỏ mọi nút tham chiếu tới `attribute_id` vừa ẩn khỏi `rows` và `hidden_attribute_ids` (nếu một `Khung` chỉ chứa duy nhất trường đó và không có tiêu đề/khối nào khác thì dọn luôn `Khung` rỗng đó).
   - Nếu trong vòng 30 ngày người dùng bấm **Khôi phục** trường đó (`deleted_at = NULL`), vì `attribute_id` không còn nằm trong `rows` hay `hidden_attribute_ids`, trường được khôi phục tự động xuất hiện an toàn trong khung **"Trường khác"** ở cuối trang kèm huy hiệu **`Mới`** trong `Studio` đúng theo quy tắc số 1 ở trên.
3. **Trạng thái chưa cấu hình (Unconfigured State — chưa có bản ghi trong `collection_detail_layouts`):**
   - Khi một `Collection` mới tạo hoặc chưa từng tùy chỉnh bố cục (truy vấn `collection_detail_layouts WHERE collection_id = ?` trả về `None`), hệ thống tự động dựng theo **Mẫu Bố cục Mặc định Chuẩn** khớp với giao diện hiện hành: một `Hàng` tỉ lệ `67% / 33%` trong đó Cột 1 chứa `Item Cover`, `Tiêu đề Item`, đường phân cách và toàn bộ `Attributes` theo `display_order`; Cột 2 chứa thẻ `Thông tin hệ thống` và thẻ `Liên kết ngược`.

---

## 7. Đồng bộ Chế độ Xem, Sửa tại chỗ, Form nhanh & `Quick-Interact`

### 7.1 Sơ đồ chuyển đổi trạng thái trên Trang Chi tiết

```mermaid
stateDiagram-v2
    [*] --> DetailViewMode : Mở một Item

    state DetailViewMode {
        [*] --> ReadOnlyDisplay
        ReadOnlyDisplay --> QuickInteractSave : Chấm sao / Bấm bộ đếm / Kéo tiến độ / Tick kiểm
        QuickInteractSave --> ReadOnlyDisplay : Tự động lưu ngầm vào Item
    }

    DetailViewMode --> InPlaceEditMode : Bấm Edit (Ctrl+E / ⌘E)

    state "Chế độ Sửa (Dùng chung bộ nhớ nháp Draft)" as EditSession {
        InPlaceEditMode --> QuickFormMode : Bật công tắc "Form nhanh"
        QuickFormMode --> InPlaceEditMode : Tắt công tắc "Form nhanh"
    }

    EditSession --> DetailViewMode : Bấm Lưu (Ctrl+S / ⌘S) hoặc Hủy (Esc)
```

### 7.2 Chi tiết hành vi trong phiên Chỉnh sửa (`Edit Session`)
1. **Mặc định — Sửa trực tiếp trên bố cục (`In-place Layout Edit Mode`):**
   - Mọi phần tử giữ nguyên vị trí cột, khung, màu nền như lúc Xem để người dùng thấy rõ văn bản hay hình ảnh mình vừa nhập sẽ trông như thế nào trên trang thành phẩm.
   - Các trường, khung và ngăn Tab đang ẩn do rỗng ở chế độ Xem đều xuất hiện đầy đủ.
   - Nếu bấm `Lưu` khi còn thiếu trường bắt buộc (`required`), thanh cảnh báo trên đầu cho phép bấm nhảy cuộn mượt tới đúng vị trí của trường đó trên bố cục (tự động chuyển sang đúng ngăn Tab hoặc bung mở `Khung Đóng-mở` chứa trường đang lỗi).
2. **Đường tắt — Công tắc `"Form nhanh"` (`Quick Form Mode`):**
   - Nằm ở góc trên thanh công cụ trong lúc đang Sửa.
   - Khi bật, vùng nội dung tạm chuyển về biểu mẫu nhập liệu gọn gàng 1–2 cột liệt kê tuần tự `Tiêu đề Item`, `Cover` và toàn bộ `Attributes` (bao gồm cả những trường đang bị đánh dấu *"Ẩn khỏi trang"*) sắp xếp theo `display_order`.
   - Cả hai chế độ Sửa chia sẻ **cùng một trạng thái bản nháp (`Draft State`)** trong bộ nhớ: gõ dở ở *Form nhanh* rồi tắt công tắc để quay lại *Bố cục thiết kế* sẽ thấy ngay nội dung vừa gõ nằm đúng vị trí mà không cần lưu trung gian.

### 7.3 Ranh giới an toàn của `Quick-Interact` ở `Detail View Mode`
- Chỉ các trường và biến thể mang bản chất điều khiển trạng thái nhanh mới được phép tương tác trực tiếp ở `Detail View Mode`: **`checkbox`**, **`rating`**, **`counter`**, **`checklist`**, cùng 2 biến thể **`Thanh tiến độ` (`Progress Bar` của `number`)** và **`Lưới lựa chọn` (`Choice Grid` của `multiselect`)**. *(Quy tắc mở rộng sang ô `Table` và thẻ `Grid` xem tại mục 5.3 của [field-types-spec.md](./field-types-spec.md#53-bề-mặt-cho-phép-quick-interact)).*
- Khi người dùng thao tác trên một trường `Quick-Interact`, giao diện cập nhật tức thì (optimistic update), gửi yêu cầu lưu ngầm có gộp nhịp ngắn (`debounce ~300ms` cho thanh trượt tiến độ và cụm bấm liên tiếp của `counter`) và hiện dấu báo `Đã lưu` nhẹ nhàng trên thanh đầu trang. Nếu lưu thất bại, hoàn trả lại giá trị cũ và hiển thị thông báo lỗi rõ ràng.
- Trên bảng thuộc tính của từng khối trong `Studio`, người dùng có thể tắt tùy chọn *"Cho phép chỉnh nhanh khi Xem"* nếu muốn khóa trường đó chỉ được sửa khi bấm `Edit`.

---

## 8. Đặc tả Màn hình `Detail Layout Studio`

### 8.1 Hai lối vào và Luồng điều hướng khứ hồi (`Round-trip Navigation`)
1. **Lối vào 1 — Từ `Collection Settings` (hoặc `Manage Fields`):**
   - Nút nổi bật **`Tùy chỉnh bố cục Item Detail`** trên thanh đầu trang cài đặt.
   - Khi mở theo lối này, `Studio` tự động chọn `Item` đầu tiên của `Collection` làm dữ liệu xem thử (`Sample Item`); nếu `Collection` chưa có `Item` nào thì tự động sinh bộ **Dữ liệu Mẫu Giả lập (`Mock Sample`)** khớp đúng kiểu dữ liệu của từng `Attribute`. Bấm `Quay lại` sẽ đưa về `Collection Settings`.
2. **Lối vào 2 — Trực tiếp từ màn hình `Item Detail` đang xem:**
   - Nút biểu tượng **`Tùy chỉnh bố cục`** đặt trên thanh công cụ góc trên của `ItemDetailView`.
   - Khi mở từ một `Item` cụ thể (ví dụ đang xem *"Inception"*), `Studio` **mở sẵn đúng *"Inception"* làm `Sample Item`** để người dùng tinh chỉnh trực tiếp trên dữ liệu mình đang nhìn thấy; khi bấm `Quay lại` (hoặc lưu xong thoát ra), ứng dụng đưa người dùng **trở về đúng trang chi tiết của *"Inception"***.

### 8.2 Bố cục Không gian làm việc của `Studio`

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ [← Quay lại]  Bố cục: "Movies"    Xem thử: [🎬 Inception ▾]      Khung nhìn: [Rộng|Vừa|Hẹp] │
│                                        [👁 Xem như thật]  [↶] [↷]  [Đặt lại] [Lưu (Ctrl+S)] │
├──────────────────────┬────────────────────────────────────────────────┬──────────────────┤
│ [◧] KHAY TRÁI        │ Trang › Hàng 1 (33/67) › Cột 2 › Khung › Điểm  │ THUỘC TÍNH [◨]   │
│                      ├────────────────────────────────────────────────┤                  │
│ [+ Khối] [Cây mục]   │     VÙNG CANVAS THIẾT KẾ (Container Query)     │ Đang chọn:       │
│ ──────────────────── │                                                │ ★ Điểm đánh giá  │
│ ▾ Dữ liệu            │  ┌──────────────────────────────────────────┐  │ (Thuộc: Khung 1) │
│   ★ Năm ra mắt [Mới] │  │ ⋮⋮ Hàng 1 · 2 cột (33% | 67%)            │  │ ──────────────── │
│   ⠿ Đạo diễn         │  │ ┌────────────┐ ║ ┌─────────────────────┐ │  │ Hiển thị dạng:   │
│   ✓ Điểm đánh giá    │  │ │            │ ║ │ ⠿ Tiêu đề Item      │ │  │ [Sao đánh giá ▾] │
│ ▾ Media              │  │ │ ⠿ Cover    │ ║ │ ─────────────────── │ │  │ Thang sao:       │
│   ✓ Cover            │  │ │            │ ║ │ ⠿ Đạo diễn │ ★ Điểm │ │  │ (•) 5 sao ( ) 10 │
│   🖼 Gallery          │  │ └────────────┘ ║ └─────────────────────┘ │  │                  │
│   📷 Screenshots     │  └──────────────────────────────────────────┘  │ Nhãn tên trường: │
│ ▾ Bố cục             │  ══════════ [ + Chèn Hàng vào đây ] ══════════ │ [Bên trên ▾]     │
│   ⊞ Hàng mới         │  ┌──────────────────────────────────────────┐  │                  │
│   ◫ Khung nhóm       │  │ ⋮⋮ Khung: Gallery (Card · Thường)        │  │ [✓] Giữ chỗ (—)  │
│ ▾ Trang trí          │  │  [<] [Ảnh 1]  [Ảnh 2]  [Ảnh 3]  [>]      │  │     khi trống    │
│   ─ Đường kẻ / Spacer│  └──────────────────────────────────────────┘  │ [✓] Sửa nhanh    │
│                      │                                                │     khi Xem      │
│ [+ Tạo trường mới]   │        [ + Thêm Hàng ]   [ Mẫu bố cục ▾ ]      │ [Ẩn khỏi trang]  │
└──────────────────────┴────────────────────────────────────────────────┴──────────────────┘
```

### 8.3 Giải quyết cam kết Hiển thị Chính xác & Chế độ `👁 Xem như thật`
- **Thu gọn hoặc Nổi đè hai thanh bên:** Cả Khay trái và Bảng thuộc tính phải đều có nút thu gọn (`[◧]`, `[◨]`) hoặc tự động chuyển sang dạng ngăn nổi đè lên mép (`Floating Drawer`) khi cửa sổ ứng dụng nhỏ, giải phóng bề rộng thực cho vùng Canvas ở giữa.
- **Bộ chọn Khung nhìn xem thử (`Rộng` | `Vừa` | `Hẹp`):** Nằm trên thanh công cụ trên cùng, cho phép khóa bề rộng vùng chứa Canvas về đúng các mốc (`100%`, `800px`, `520px`) để kiểm tra trực quan cách Container Query tự gập cột và thứ tự xếp chồng `Stack Order`. *(Khi đang khóa xem thử ở `Vừa` hoặc `Hẹp`, thanh kéo vách ngăn `Column Resizer` trên Canvas tạm ẩn để tránh nhầm lẫn giữa tỉ lệ lưới gốc `12 phần` và trạng thái đang gập dòng).*
- **Chế độ `👁 Xem như thật` (`True Preview`):** Khi bật công tắc này (hoặc nhấn phím tắt xem nhanh), hai thanh bên, thanh Breadcrumb, viền chọn và mọi tay nắm kéo thả đều ẩn hoàn toàn — vùng Canvas mở rộng chiếm trọn diện tích tương đương 100% với màn hình `Item Detail` thật (kể cả tương tác thử bấm mở Tab, bung Lưới ảnh hay đóng/mở Khung). Chỉ ở chế độ này giao diện mới cam kết trùng khớp tuyệt đối từng pixel với màn hình thực tế.

### 8.4 Chọn phần tử lồng nhau chính xác & Chỉ báo Kéo thả
1. **Thanh `Breadcrumb` phân cấp & Mục gốc `Trang`:**
   - Nằm ngay mép trên vùng Canvas, luôn bắt đầu bằng nút gốc **`Trang`** (ví dụ: `Trang › Hàng 1 › Cột 2 › Khung "Thông số" › Điểm đánh giá`).
   - Bấm vào `Trang` trên Breadcrumb (hoặc mục đầu tiên của Cây cấu trúc) sẽ mở ngay cài đặt **Nền trang, Max Width & Khoảng cách chung** ở cột phải — giúp người dùng không bao giờ phải dò dẫm tìm chỗ trống trên nền để bấm.
   - Khi bấm vào một phần tử nằm sâu bên trong nhiều lớp lồng nhau, người dùng có thể bấm ngược lên từng bậc trên Breadcrumb để chọn đúng `Khung`, `Cột` hoặc `Hàng` bao ngoài mà không sợ bấm trượt.
2. **Tab `Cây cấu trúc` (`Outline Tree`) ở Khay trái:**
   - Song song với tab `Thêm khối`, tab `Cây cấu trúc` hiển thị toàn bộ sơ đồ phân cấp `Trang → Hàng → Cột → Khung → (Tab) → Khối`.
   - Hỗ trợ bấm để chọn chính xác phần tử (kể cả phần tử đang nằm trong ngăn Tab ẩn hoặc Khung đang đóng), kéo thả sắp xếp lại vị trí trực tiếp trên cây, và bật/tắt hiển thị nhanh.
3. **Chỉ báo thả trực quan (`Visual Drop Indicators`):**
   - Khi đang kéo một phần tử, con trỏ mang theo bản thu nhỏ bán trong suốt (`Drag Ghost`) ghi tên phần tử đang kéo.
   - Tùy vị trí con trỏ, chỉ hiện **đúng một chỉ báo đích thả rõ ràng** tại một thời điểm:
     - *Giữa hai Hàng:* Đường vạch ngang màu nhấn kéo dài toàn bề rộng kèm nhãn `Chèn Hàng mới`.
     - *Vào một Cột hoặc Khung:* Viền sáng bao quanh đúng `Khung` / `Cột` đích kèm vạch ngang chỉ vị trí chèn giữa hai `Khối` bên trong và nhãn nhỏ xác nhận đích (ví dụ: *`Thả vào Khung "Đánh giá" · Cột con 2`*).

### 8.5 Mẫu Bố cục Nhanh (`Starter Templates`) & Các Cơ chế Bảo vệ An toàn
1. **Mẫu bố cục 1-click có bảo vệ:**
   - Cung cấp một số mẫu khởi đầu nhanh (*Cổ điển 2 cột*, *Điện ảnh Poster + Hero*, *Bộ sưu tập Hình ảnh*, *Tài liệu đọc tập trung*).
   - Khi áp dụng một mẫu lên `Collection` đã có bố cục tùy chỉnh, hệ thống hiển thị hộp xác nhận rõ ràng đồng thời lưu trọn trạng thái trước đó vào lịch sử **`Hoàn tác (Undo)`** để có thể quay lại chỉ bằng 1 cú nhấp (`Ctrl+Z`).
   - Mọi `Attribute` của `Collection` không khớp sẵn vào các vị trí gợi ý của mẫu sẽ **tự động rơi về danh sách *Chưa đặt / Trường khác*** chứ không bao giờ bị xóa hay ẩn mất.
2. **Đặt lại về mặc định (`Reset to Default`):**
   - Cho phép xóa bản ghi bố cục của `Collection` khỏi bảng `collection_detail_layouts` (sau hộp thoại xác nhận) để đưa `Collection` quay về trạng thái chưa cấu hình (sử dụng bố cục chuẩn mặc định của hệ thống và tự động hiện lại toàn bộ trường đã từng ẩn).
3. **Lịch sử `Undo / Redo` & Tự lưu bản nháp phiên làm việc (`Draft Auto-recovery`):**
   - Hỗ trợ hoàn tác / làm lại nhiều bước (`Ctrl+Z` / `Ctrl+Y`) cho mọi thao tác kéo thả, đổi tỉ lệ cột, chỉnh nền và thuộc tính khối trong suốt phiên mở `Studio`.
   - Trong lúc đang chỉnh sửa chưa bấm `Lưu`, bản nháp bố cục được ghi nhớ tạm ở bộ nhớ phiên cục bộ theo `collection_id`; nếu ứng dụng tắt đột ngột, lần mở `Studio` kế tiếp sẽ hiển thị thanh hỏi *"Khôi phục bản nháp chưa lưu lần trước hay Bỏ qua?"*. Khi người dùng chủ động điều hướng thoát khỏi `Studio` lúc đang có thay đổi, hộp thoại `UnsavedChangesDialog` sẽ chặn lại để hỏi *Lưu và thoát / Hủy thay đổi / Ở lại*.

---

## 9. Thiết kế Lưu trữ Cơ sở Dữ liệu (Bảng riêng `collection_detail_layouts`)

### 9.1 Quyết định Kiến trúc: Tách bảng riêng thay vì đặt trong `collection_settings.appearance`
Tuân thủ **Chính sách Greenfield Schema** tại [CONTEXT.md](../../CONTEXT.md) (dự án pre-launch, không có dữ liệu production hay `Vault` cũ cần tương thích ngược), cấu hình bố cục trang chi tiết được thiết kế thành **bảng riêng `collection_detail_layouts`** thay vì nhồi nhét vào cột JSON `collection_settings.appearance`:

1. **Tách biệt phạm vi & tối ưu I/O (`Separation of Concerns`):** `collection_settings` chỉ chứa cấu hình gọn nhẹ cấp danh sách (`Grid` / `Table`, kích thước card, sắp xếp mặc định, quyền Media) được đọc thường xuyên khi mở và duyệt Collection. `collection_detail_layouts` chứa cây bố cục lớn (có thể vài chục KB) và **chỉ cần truy vấn khi mở trang `Item Detail` hoặc `Detail Layout Studio`**.
2. **Biểu diễn tự nhiên trạng thái chưa cấu hình (`1 – 0..1`):** Quan hệ giữa `collections` và `collection_detail_layouts` là `1 – 0..1`. Một `Collection` chưa tùy biến bố cục đơn giản là chưa có bản ghi nào trong bảng; thao tác `Reset to Default` chỉ là một lệnh `DELETE` sạch sẽ.
3. **Vòng đời & `updated_at` độc lập:** Tinh chỉnh bố cục trong `Studio` chỉ cập nhật `collection_detail_layouts.updated_at`, không làm nhiễu `collection_settings.updated_at` hay `collections.updated_at`.
4. **Ràng buộc toàn vẹn & mở rộng về sau:** Khoá ngoại `collection_id REFERENCES collections(id) ON DELETE CASCADE` tự động dọn sạch bố cục khi xoá Collection. Nếu tương lai cần hỗ trợ nhiều mẫu bố cục cho cùng một Collection (Layout Presets per Collection), chỉ cần bỏ ràng buộc `UNIQUE` trên `collection_id` và thêm cột `name` + `is_active`.
5. **Vì sao không tách tiếp `rows / columns / frames / blocks` thành 5–6 bảng con:** Cây bố cục luôn được đọc và ghi nguyên khối (atomic document) theo từng `Collection`, không bao giờ JOIN với bảng `items` trong SQL. Tách thành 5–6 bảng quan hệ chỉ làm tăng số lần JOIN khi đọc và phức tạp hoá transaction sắp xếp khi kéo thả mà không mang lại lợi ích truy vấn.

```mermaid
erDiagram
    collections ||--o| collection_detail_layouts : "1 - 0..1 (CASCADE)"
    collections {
        INTEGER id PK
        TEXT name
        TEXT slug
    }
    collection_detail_layouts {
        INTEGER id PK
        INTEGER collection_id FK "UNIQUE"
        TEXT max_width
        TEXT spacing_preset
        TEXT custom_spacing "JSON nullable"
        TEXT backdrop "JSON"
        INTEGER title_hidden_on_canvas
        TEXT hidden_attribute_ids "JSON array"
        TEXT rows "JSON tree"
        INTEGER created_at
        INTEGER updated_at
    }
```

### 9.2 Schema Bảng `collection_detail_layouts` & Bổ sung trên `item_assets`

#### A. Bảng `collection_detail_layouts`

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `collection_id` | `INTEGER` | ✔ | — | FK → `collections(id)` (`ON DELETE CASCADE`), **UNIQUE** (đảm bảo quan hệ `1 – 0..1`) |
| `max_width` | `TEXT` | ✔ | `'STANDARD'` | `FOCUSED` \| `STANDARD` \| `WIDE` \| `FULL` |
| `spacing_preset` | `TEXT` | ✔ | `'DEFAULT'` | `COMPACT` \| `DEFAULT` \| `SPACIOUS` \| `CUSTOM` |
| `custom_spacing` | `TEXT` | | `NULL` | JSON `{ page_padding_px, row_gap_px, frame_padding_px, block_gap_px }` — chỉ có giá trị khi `spacing_preset = 'CUSTOM'` |
| `backdrop` | `TEXT` | ✔ | *(Flat preset JSON)* | JSON cấu hình nền đa lớp (`preset`, `image_enabled`, `collection_bg_path`, focal/zoom, `mode`, `blur_px`, `scrim_opacity`, `tint_mode`, `fallback_tint_gradient`, `tint_intensity`) |
| `title_hidden_on_canvas` | `INTEGER` | ✔ | `0` | Boolean (`0` = hiện, `1` = ẩn khối Tiêu đề trên thân trang ở `Detail View Mode`) |
| `hidden_attribute_ids` | `TEXT` | ✔ | `'[]'` | JSON array `number[]` chứa các `attribute_id` bị người dùng chủ động ẩn khỏi trang |
| `rows` | `TEXT` | ✔ | `'[]'` | JSON array lưu cây bố cục 4 cấp (`Row → Column → Frame → (Tabs) → Block`) |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |
| `updated_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây), tự động cập nhật qua trigger `update_collection_detail_layouts_updated_at` |

* **Indexes & Triggers:**
  * Unique index `idx_collection_detail_layouts_collection` trên `collection_id`.
  * Trigger `update_collection_detail_layouts_updated_at` (`AFTER UPDATE ON collection_detail_layouts`) cập nhật `updated_at = strftime('%s', 'now')`.
* **Lưu trữ & Caching ở tầng ứng dụng:** Đọc theo `collection_id` khi mở `Item Detail` hoặc `Detail Layout Studio` (có thể cache theo `collection_id` trên frontend/backend và invalidate khi lưu hoặc `Reset to Default`), không làm tăng tải cho các truy vấn danh sách `Collection`.

#### B. Bổ sung cột tâm ảnh trên bảng `item_assets` (cho `BACKGROUND` riêng của từng Item)
Để thực thi yêu cầu ở mục **4.3.B** (*ảnh `BACKGROUND` riêng của từng `Item` có tâm ảnh độc lập, không dùng chung tâm ảnh của `Collection`*), bổ sung trực tiếp hai cột nullable vào schema gốc của bảng [`item_assets`](../02-database/item-assets.md):
- `focal_x` (`INTEGER`, `NULL` — giá trị `0–100`, mặc định hiển thị `50`)
- `focal_y` (`INTEGER`, `NULL` — giá trị `0–100`, mặc định hiển thị `50`)

### 9.3 Minh họa Dữ liệu Các Cột JSON (`backdrop` và `rows`)

> *Lưu ý: Các khối JSON dưới đây minh họa cấu trúc dữ liệu lưu trong cột `backdrop` và cột `rows` của một dòng `collection_detail_layouts`.*

**Cột `backdrop`:**

```json
{
  "preset": "CINEMATIC",
  "image_enabled": true,
  "collection_bg_path": "collections/backdrop-movies.webp",
  "collection_bg_focal_x": 50,
  "collection_bg_focal_y": 35,
  "collection_bg_zoom": 100,
  "mode": "HERO_FADE",
  "blur_px": 8,
  "scrim_opacity": 65,
  "tint_mode": "DYNAMIC_ITEM",
  "fallback_tint_gradient": "crimson",
  "tint_intensity": 18
}
```

**Cột `rows`:**

```json
[
  {
    "id": "row_hero",
    "preset": "33_67",
    "collapse_empty_columns": false,
    "columns": [
      {
        "id": "col_poster",
        "span": 4,
        "stack_order": 2,
        "frames": [
          {
            "id": "frm_cover",
            "style": "GHOST",
            "behavior": "STATIC",
            "inner_columns": 1,
            "padding_override": 0,
            "blocks": [
              {
                "id": "blk_cover",
                "kind": "MEDIA_ROLE",
                "role": "COVER",
                "keep_placeholder_when_empty": true
              }
            ]
          }
        ]
      },
      {
        "id": "col_summary",
        "span": 8,
        "stack_order": 1,
        "frames": [
          {
            "id": "frm_header",
            "style": "GHOST",
            "behavior": "STATIC",
            "inner_columns": 1,
            "blocks": [
              {
                "id": "blk_title",
                "kind": "SYSTEM_TITLE",
                "size": "HERO",
                "show_item_logo": true
              }
            ]
          },
          {
            "id": "frm_quick_stats",
            "title": "Thông tin chính",
            "style": "CARD",
            "behavior": "STATIC",
            "inner_columns": 2,
            "blocks": [
              {
                "id": "blk_attr_year",
                "kind": "ATTRIBUTE",
                "attribute_id": 12,
                "display_variant": "NUMBER",
                "label_placement": "STACKED",
                "keep_placeholder_when_empty": true
              },
              {
                "id": "blk_attr_rating",
                "kind": "ATTRIBUTE",
                "attribute_id": 14,
                "display_variant": "RATING_ICONS",
                "label_placement": "STACKED",
                "quick_interact": true,
                "keep_placeholder_when_empty": true
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "row_media",
    "preset": "100",
    "collapse_empty_columns": false,
    "columns": [
      {
        "id": "col_gallery",
        "span": 12,
        "stack_order": 1,
        "frames": [
          {
            "id": "frm_gallery",
            "title": "Hình ảnh & Hậu trường",
            "style": "OUTLINED",
            "behavior": "TABBED",
            "tabs": [
              {
                "id": "tab_stills",
                "label": "Gallery",
                "inner_columns": 1,
                "blocks": [
                  {
                    "id": "blk_gallery",
                    "kind": "MEDIA_ROLE",
                    "role": "GALLERY",
                    "list_mode": "CAROUSEL",
                    "row_height_px": 200,
                    "aspect_ratio": "ORIGINAL"
                  }
                ]
              },
              {
                "id": "tab_cast",
                "label": "Diễn viên",
                "inner_columns": 1,
                "blocks": [
                  {
                    "id": "blk_cast_ref",
                    "kind": "ATTRIBUTE",
                    "attribute_id": 18,
                    "display_variant": "REFERENCE_GRID",
                    "initial_rows": 2
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
]
```

### 9.4 Quy tắc Kiểm tra Tính hợp lệ (`Validation Invariants`)
Khi lưu bản ghi `collection_detail_layouts` ở tầng dịch vụ, hệ thống thực thi nghiêm ngặt các quy tắc kiểm tra sau (không có fallback cho schema cũ trước `v1.0`):
1. **Tổng độ rộng và ngưỡng tối thiểu cột của mỗi `Hàng` (đồng nhất tuyệt đối với mục 3.1):**
   - Số lượng cột `N ∈ {1, 2, 3, 4}` và tổng $\sum_{k=0}^{N-1} \text{span}_k = 12$ (mỗi `span` là số nguyên dương).
   - Giới hạn `span` tối thiểu phụ thuộc vào số cột `N` của `Hàng`:
     - Nếu `N = 1`: bắt buộc `span = 12`.
     - Nếu `N = 2`: bắt buộc mỗi cột có **`span >= 3`** (từ chối các cấu hình lệch cực đoan như `2 + 10` hoặc `1 + 11`).
     - Nếu `N ∈ {3, 4}`: bắt buộc mỗi cột có **`span >= 2`**.
2. **Không trùng lặp trường dữ liệu trên cùng một trang:** Mỗi `attribute_id` chỉ được xuất hiện **tối đa 1 lần** trong toàn bộ cây `rows` (và không đồng thời nằm trong cả `rows` lẫn `hidden_attribute_ids`).
3. **Không lồng `Khung` quá độ sâu quy định:** Bên trong `blocks` của `Khung` (hoặc của từng ngăn `tabs`) chỉ chấp nhận các phần tử cấp `Khối` (`ATTRIBUTE`, `MEDIA_ROLE`, `SYSTEM_*`, `DECORATIVE_*`, `WIDGET_*`), từ chối mọi cấu trúc lồng `Frame` hoặc `Row` bên trong `Frame`.
4. **Tính di động của đường dẫn ảnh nền Collection (`collection_bg_path`):** Chỉ chấp nhận đường dẫn tương đối bên trong `vault-storage/` (ví dụ `collections/<uuid>.<ext>`) hoặc chuỗi URL `http://` / `https://` nguyên văn (không tải về đĩa); từ chối mọi đường dẫn tuyệt đối của hệ điều hành.
5. **Khớp phạm vi enum & giá trị biên:** Kiểm tra `max_width`, `spacing_preset`, `custom_spacing` (chỉ hợp lệ khi `spacing_preset = 'CUSTOM'`), và clamp các thông số số học (`blur_px`, `scrim_opacity`, `tint_intensity`, `focal_x/y`, `zoom`) về đúng miền an toàn.

---

## 10. Phụ lục: Khối Hệ thống Mở rộng & Tiện ích Tổng hợp (`Studio Widgets`)

Các phần tử dưới đây thuộc **Tầng 4** trong kiến trúc 4 tầng của [field-types-spec.md](./field-types-spec.md#12-mô-hình-4-tầng-trách-nhiệm): chúng hoạt động trên trang `Item Detail` mà **không tạo thêm `FieldType` mới và không sinh dữ liệu độc lập trong `items.properties`**.

| Loại `Khối` (`kind`) | Mục đích & Cấu hình trong `Studio` | Hành vi ở `Detail View Mode` & Trạng thái Rỗng |
| :--- | :--- | :--- |
| **`SYSTEM_FAVORITE`** *(Nút Yêu thích)* | Đọc/ghi trực tiếp cột hệ thống `items.is_favorite` (chi tiết tại mục 7 của [field-types-spec.md](./field-types-spec.md#7-tính-năng-cấp-hệ-thống--đánh-dấu-yêu-thích-favorite)).<br>- *Thông số:* Kiểu biểu tượng (`Ngôi sao` / `Trái tim` / `Ghim`), Hiển thị nhãn chữ kèm theo (`Có` / `Không`). | Bấm bật/tắt tức thì ngay khi Xem mà không cần vào chế độ Sửa (đồng bộ trạng thái với nút Yêu thích cố định trên thanh công cụ đầu trang). Không bao giờ bị coi là rỗng. |
| **`WIDGET_CHART`** *(Biểu đồ tổng hợp — `Chart Block`)* | Trực quan hóa nhiều trường số học sẵn có của **cùng một `Item`** mà không nhân đôi dữ liệu.<br>- *Kiểu biểu đồ:* `Radar` (ví dụ chỉ số nhân vật *ATK / DEF / SPD / HP*), `Bar` (cột ngang/dọc so sánh các hạng mục), `Donut / Pie` (tỉ trọng phân bổ ngân sách/thời gian).<br>- *Nguồn dữ liệu:* Chọn từ `2..12` `Attribute` thuộc kiểu `number`, `rating`, `counter`, `duration`, hoặc `formula` trả về số; tùy chọn chuẩn hóa thang tối đa chung (`max_scale`).<br>- *Lưu ý:* Không tính vào giới hạn *"mỗi `attribute_id` chỉ đặt 1 lần"* của khối `ATTRIBUTE` (người dùng vừa có thể đặt các con số chi tiết ở một khung, vừa vẽ biểu đồ Radar tổng hợp ở khung cạnh bên). | Tự động ẩn khối biểu đồ ở `Detail View Mode` nếu **tất cả** các trường nguồn đều đang trống trên `Item` đó; nếu chỉ một số trường trống thì coi giá trị trống là `0` (có thể chọn ẩn trục trống trên biểu đồ Cột/Tròn). |
| **`WIDGET_POMODORO`** *(Đồng hồ đếm phiên làm việc)* | Phục vụ học tập, đọc sách hoặc làm việc tập trung ngay trong lúc mở trang `Item`.<br>- *Thông số:* Thời lượng phiên mặc định (ví dụ `25 phút`), Thời lượng nghỉ (`5 phút`), và tùy chọn **`target_duration_attribute_id`** liên kết tới một trường `duration` của `Collection`. | Bộ đếm thời gian chạy hoàn toàn trong bộ nhớ phiên giao diện (`Start` / `Pause` / `Reset`). Nếu có gắn `target_duration_attribute_id`, khi kết thúc một phiên (hoặc bấm nút *"Ghi nhận thời gian đã chạy"*), ứng dụng tự động cộng dồn số giây thực tế vào trường `duration` đó của `Item` qua cơ chế lưu ngầm như `Quick-Interact`. |

