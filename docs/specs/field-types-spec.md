# Đặc tả Thiết kế: Hệ thống Kiểu Trường Dữ liệu Mở rộng (Extended Field Types & Property Contract)

- **Trạng thái:** Bản thảo Đặc tả Thiết kế (Design Specification — Chưa triển khai code)
- **Phạm vi:** Kiến trúc phân tầng kiểu dữ liệu, Hợp đồng 8 mặt (`8-Facet Contract`), thiết kế schema cơ sở dữ liệu mở rộng (`items.is_favorite`, `items.search_text`, `attributes.deleted_at`, `item_assets.attribute_id`), danh mục 29 `FieldType` chia 6 nhóm × 3 đợt triển khai, quy tắc xác thực tại tầng Rust, ma trận chuyển đổi kiểu và thùng rác trường dữ liệu 30 ngày.
- **Tài liệu nền tảng liên quan:**
  - [CONTEXT.md](../../CONTEXT.md) — Ngôn ngữ miền (`Field Type`, `Display Variant`, `Favorite`), Chính sách Media/Lưu trữ và Chính sách Greenfield Schema
  - [ADR-0002: Hybrid EAV + JSON Properties](../adr/0002-hybrid-eav-json-properties-storage.md) — Mô hình lưu trữ lai bảng `attributes` + JSON `items.properties`
  - [ADR-0004: Trigger-Synchronized FTS5](../adr/0004-trigger-synchronized-fts5-search.md) — Đồng bộ tìm kiếm toàn văn qua SQLite Trigger
  - [ADR-0007: Asset Storage & Derivative Strategy](../adr/0007-asset-storage-and-derivative-strategy.md) — Quản lý tệp `LOCAL`/`REMOTE` và tạo WebP thumbnail nhẹ
  - [ADR-0008: Asset-Backed Media Attributes](../adr/0008-asset-backed-media-attributes.md) — Trường Media lưu qua `item_assets.attribute_id` thay vì chuỗi đường dẫn trần
  - [ADR-0009: Projected Search Text](../adr/0009-projected-search-text.md) — Tách cột `items.search_text` thay vì đánh chỉ mục nguyên chuỗi JSON
  - [Đặc tả Bố cục Trang Chi tiết Item](./item-detail-layout-spec.md) — Tầng trình bày `Display Variant`, `Quick-Interact` và `Detail Layout Studio`

---

## 1. Kiến trúc Phân tầng & Quy tắc Phân loại

### 1.1 Bối cảnh & Vấn đề cần giải quyết
Hệ thống hiện tại có 13 `FieldType` cơ bản, đủ cho biểu mẫu phẳng nhưng bộc lộ 4 giới hạn lớn khi mở rộng sang nhu cầu cá nhân hóa sâu ở quy mô 10.000.000+ `Item`:
1. **Thiếu ranh giới giữa kiểu lưu trữ, cấu hình định dạng và cách vẽ giao diện:** Nếu biến mọi nhu cầu hiển thị (đơn vị `cm`/`°C`, tiền tệ, đếm ngược, biểu đồ) thành `FieldType` riêng, schema sẽ phình ra hàng chục kiểu trùng lặp; ngược lại, nếu đẩy các cấu hình mang ngữ nghĩa dữ liệu (như đơn vị đo hay thang sao) sang `Detail Layout Studio`, `Table` và `Grid` sẽ mất tính nhất quán.
2. **Trường Media đi vòng qua hệ thống `Asset`:** `image` và `file` hiện lưu chuỗi đường dẫn thô trong `items.properties`, không tận dụng được WebP thumbnail, kiểm tra tệp mất (`MISSING`), chống xóa nhầm hay dọn rác của bảng `assets`.
3. **Chỉ mục tìm kiếm `items_fts` bị nhiễu:** Trigger hiện đẩy nguyên chuỗi JSON `items.properties` vào FTS5, bỏ qua cờ `attributes.searchable` và nạp cả ID lựa chọn, mã màu, tọa độ vào chỉ mục.
4. **Chưa có kiểm soát vòng đời an toàn ở Backend:** `ItemService` ghi thẳng JSON xuống SQLite mà chưa chuẩn hóa theo kiểu; `AttributeService::delete` chỉ xóa dòng định nghĩa, để lại dữ liệu mồ côi trong `items.properties`.

### 1.2 Mô hình 4 Tầng Trách nhiệm

Mọi tính năng liên quan đến dữ liệu và hiển thị của `Item` bắt buộc phải đặt đúng vào **1 trong 4 tầng** dưới đây:

```mermaid
flowchart TD
    L1["Tầng 1 — System Column trên bảng items\nTính năng xuyên suốt mọi Collection, cần SQLite Index trực tiếp\n(title, created_at, updated_at, is_favorite, search_text)"]
    L2["Tầng 2 — FieldType trên bảng attributes\nQuyết định dạng lưu trữ, trình nhập liệu, toán tử lọc/sắp xếp & văn bản tìm kiếm\n(Gọn trong 29 kiểu chia 6 nhóm)"]
    L3["Tầng 3 — attributes.options (Schema-level Config)\nCấu hình định dạng & ràng buộc phải thống nhất trên MỌI bề mặt\n(đơn vị, mã tiền tệ, số chữ số thập phân, thang sao, danh sách choices, công thức)"]
    L4["Tầng 4 — Display Variant & Studio Widget\nChỉ đổi cách vẽ trên trang Item Detail hoặc tổng hợp nhiều trường sẵn có\n(Progress Bar, Countdown, Choice Grid, Chart Block, Pomodoro)"]

    L1 --> L2
    L2 --> L3
    L3 --> L4
```

| Tầng | Nơi lưu cấu hình | Phạm vi tác động | Ví dụ điển hình |
| :--- | :--- | :--- | :--- |
| **1. System Column** | Cột vật lý trên bảng `items` | Toàn bộ `Vault` & mọi `Collection` | `is_favorite` (Yêu thích), `title` |
| **2. `FieldType`** | Cột `attributes.type` | Lưu trữ, Form, `Table`, `Grid`, Sort, Filter, FTS | `number`, `rating`, `duration`, `checklist`, `video` |
| **3. `attributes.options`** | Cột JSON `attributes.options` | Thống nhất trên `Table`, `Grid`, Form, Filter và `Detail` | Đơn vị `°C`, tiền tệ `VND`, `allow_create` (tags), nhóm trạng thái `group` |
| **4. `Display Variant` / Widget** | Bảng `collection_detail_layouts` | Chỉ trang `Item Detail` | `Progress Bar`, `Countdown`, `Chart Block`, `Pomodoro` |

### 1.3 Quy tắc Phân xử ("Khi nào được tạo `FieldType` mới?")

Chỉ tạo một **`FieldType` mới** khi thỏa mãn **ít nhất 1 trong 3 điều kiện**:
1. **Dạng lưu trữ khác biệt** (khác cấu trúc JSON trong `items.properties`, hoặc chuyển sang lưu qua bảng `item_assets`).
2. **Trình nhập liệu (`Input Widget`) khác biệt về bản chất tương tác**, không đơn thuần là mặt nạ định dạng ký tự (ví dụ: chấm sao, bấm nút cộng/trừ, chọn bảng màu, kéo khung vẽ, nhập cụm `Giờ : Phút : Giây`).
3. **Tập toán tử sắp xếp / lọc (`Sort / Filter`) mang ngữ nghĩa riêng** (ví dụ: khoảng giao nhau của `date_range` / `number_range`, tỉ lệ hoàn thành của `checklist`).

> [!IMPORTANT]
> Nếu hai ý tưởng có cùng dạng lưu trữ, cùng cách nhập và cùng toán tử lọc — chỉ khác nhãn đơn vị (`cm`, `kg`, `%`, `₫`), số chữ số lẻ, hay kiểm tra định dạng hiển thị — **bắt buộc gộp vào `attributes.options`**, không tách `FieldType`. *(Ngoại lệ duy nhất có chủ đích về UX: `email` và `phone` được tách ngang hàng với `url` để người dùng dễ tìm trong nhóm Liên hệ và có nút hành động `mailto:` / `tel:` riêng).*

### 1.4 Hợp đồng 8 Mặt bắt buộc (`8-Facet FieldType Contract`)

Mỗi `FieldType` trong hệ thống phải định nghĩa tường minh đủ **8 mặt** dưới đây (không để trống hoặc suy diễn ngầm ở tầng UI):

| Mặt | Tên kỹ thuật | Ý nghĩa |
| :-: | :--- | :--- |
| **(a)** | **Storage Shape** | Kiểu JSON lưu trong `items.properties[key]` — hoặc rỗng khi lưu qua `item_assets.attribute_id` |
| **(b)** | **Options Schema** | Cấu trúc tĩnh của `attributes.options` (được kiểm tra kiểu bằng enum Rust `AttributeOptions`) |
| **(c)** | **Input Widget** | Thành phần nhập liệu chuẩn trong `Detail Edit Mode`, `Quick Form Mode` và hộp thoại tạo mới |
| **(d)** | **Compact Renderer** | Cách hiển thị thu gọn trên ô `Table` và thẻ `Grid` |
| **(e)** | **Sort Projection** | Giá trị vô hướng (`REAL` / `INTEGER` / `TEXT`) trích xuất để sắp xếp (`NULL` luôn xếp cuối) |
| **(f)** | **Filter Operators** | Tập toán tử lọc hợp lệ cho kiểu đó trên thanh lọc nâng cao |
| **(g)** | **Search Projection** | Chuỗi văn bản thuần trích xuất vào `items.search_text` khi `attributes.searchable = 1` |
| **(h)** | **`Quick-Interact`** | Khả năng cho phép thao tác sửa nhanh trực tiếp khi đang Xem mà không cần mở chế độ Sửa |

---

## 2. Thiết kế Lưu trữ & Thay đổi Schema Cơ sở Dữ liệu

Tuân thủ **Greenfield Schema Policy** trong [CONTEXT.md](../../CONTEXT.md): toàn bộ thay đổi dưới đây được cập nhật trực tiếp vào định nghĩa bảng gốc của dự án, không viết script di chuyển dữ liệu cũ và không giữ nhánh đọc tương thích ngược.

### 2.1 Bảng `items` & Bảng ảo `items_fts`

Bổ sung 2 cột hệ thống mới vào bảng `items`:

| Cột mới | Kiểu SQLite | Bắt buộc | Mặc định | Mục đích |
| :--- | :--- | :------: | :--- | :--- |
| `is_favorite` | `INTEGER` | ✔ | `0` | Đánh dấu Yêu thích cấp hệ thống (`0` = thường, `1` = yêu thích) |
| `search_text` | `TEXT` | ✔ | `''` | Văn bản phẳng do Rust tổng hợp từ các `Attribute` có `searchable = 1` (theo [ADR-0009](../adr/0009-projected-search-text.md)) |

- **Indexes bổ sung trên `items`:**
  - `idx_items_collection_favorite_created`: `(collection_id, is_favorite DESC, created_at DESC, id DESC)` — phục vụ chế độ ưu tiên mục Yêu thích lên đầu danh sách mà vẫn giữ tốc độ `O(1)` với keyset cursor.
  - `idx_items_favorite_updated`: `(is_favorite, updated_at DESC, id DESC) WHERE is_favorite = 1` — partial index gọn nhẹ phục vụ màn hình *"Yêu thích toàn Vault"*.
- **Cập nhật bảng ảo `items_fts` & 3 Trigger đồng bộ:**
  - Thay cột `properties` bằng `search_text` trong định nghĩa `CREATE VIRTUAL TABLE items_fts USING fts5(title, search_text, content='items', content_rowid='id', tokenize='unicode61 remove_diacritics 2')`.
  - Ba trigger `items_fts_insert`, `items_fts_update` (chỉ kích hoạt `AFTER UPDATE OF title, search_text ON items`), và `items_fts_delete` chỉ đồng bộ `title` và `search_text` — giúp cập nhật `is_favorite` hoặc sửa trường `searchable = 0` **không làm bẩn hay ghi thừa vào chỉ mục FTS5**.

### 2.2 Bảng `attributes`

- **Gộp `decimal` vào `number`:** Xóa giá trị `decimal` khỏi enum `FieldType`; dùng thống nhất `number` kết hợp `options.decimals` (`0` cho số nguyên, `1..8` cho số thập phân).
- **Bổ sung cột xóa mềm `deleted_at`:**

| Cột mới | Kiểu SQLite | Bắt buộc | Mặc định | Mục đích |
| :--- | :--- | :------: | :--- | :--- |
| `deleted_at` | `INTEGER` | | `NULL` | Unix timestamp (giây) thời điểm đưa trường vào mục *"Trường đã xóa"*; `NULL` = đang hoạt động |

- **Index cập nhật:** `idx_attributes_collection_active` trên `(collection_id, deleted_at, display_order)` để truy vấn danh sách trường đang hoạt động của Collection tức thì. Ràng buộc `idx_attributes_collection_key UNIQUE (collection_id, key)` giữ nguyên trên toàn bảng để bảo vệ khóa của cả các trường đang nằm trong thùng rác.

### 2.3 Bảng `item_assets` (Lưu trữ Trường Media — [ADR-0008](../adr/0008-asset-backed-media-attributes.md))

Mở rộng bảng `item_assets` để phục vụ đồng thời cả **Asset Role cấp hệ thống** (`COVER`, `GALLERY`...) lẫn **Trường Media tùy chỉnh** (`image`, `video`, `audio`, `file`, `sketch`):

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Thay đổi so với thiết kế cũ |
| :--- | :--- | :------: | :--- | :--- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Giữ nguyên |
| `item_id` | `INTEGER` | ✔ | — | FK → `items(id) ON DELETE CASCADE` |
| `asset_id` | `INTEGER` | ✔ | — | FK → `assets(id) ON DELETE RESTRICT` |
| `role` | `TEXT` | | `NULL` | Chuyển thành **cho phép `NULL`** khi dòng thuộc về một `Attribute` |
| `attribute_id` | `INTEGER` | | `NULL` | **Mới:** FK → `attributes(id) ON DELETE CASCADE` |
| `display_order` | `INTEGER` | | `0` | Thứ tự hiển thị (dùng cho cả Plural Role lẫn trường Media bật `multiple: true`) |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Giữ nguyên |

- **Ràng buộc loại trừ bắt buộc (`CHECK`):**
  ```sql
  CHECK (
      (role IS NOT NULL AND attribute_id IS NULL)
      OR (role IS NULL AND attribute_id IS NOT NULL)
  )
  ```
- **Nguồn sự thật duy nhất (`Single Source of Truth`):** Đối với 5 kiểu Media (`image`, `video`, `audio`, `file`, `sketch`), `items.properties` **không lưu bất kỳ khóa hay mảng ID bản sao nào**. Mọi thao tác đọc danh sách/chi tiết truy vấn qua `item_assets` theo index `(item_id, attribute_id, display_order)`.

### 2.4 Ranh giới Chiến lược Index cho Sort / Filter theo `Property`

Đặc tả này quy định đầy đủ **Sort Projection (mặt e)** và **Filter Operators (mặt f)** cho mọi `FieldType`. Về cơ chế thực thi vật lý ở quy mô 10M+ bản ghi:
- Với các Collection quy mô vừa và nhỏ, SQLite có thể lọc/sắp xếp qua biểu thức JSON kết hợp index `(collection_id)`.
- Trước khi triển khai **Đợt 3** (`formula`), dự án sẽ chốt một ADR riêng về cơ chế chỉ mục hóa giá trị chiếu (ví dụ: bảng chỉ mục phẳng có kiểu `item_property_index(collection_id, attribute_id, num_val, text_val, item_id)` so với expression index động) để bảo toàn độ trễ `O(1)` của Keyset Cursor Pagination.

---

## 3. Danh mục Tổng quan 29 `FieldType` (6 Nhóm × 3 Đợt)

| # | `FieldType` | Nhóm | Nguồn lưu trữ | Đợt | `Quick-Interact` | Ghi chú cốt lõi |
| :-: | :--- | :--- | :--- | :-: | :-: | :--- |
| 1 | `text` | Văn bản | `properties` | Sẵn có | — | Văn bản ngắn 1 dòng |
| 2 | `textarea` | Văn bản | `properties` | Sẵn có | — | Văn bản thuần nhiều dòng |
| 3 | `markdown` | Văn bản | `properties` | **Đợt 1** | — | Soạn thảo GFM có định dạng, hỗ trợ ảnh `vault://` |
| 4 | `number` | Số học | `properties` | **Đợt 1** | *Variant* | Gộp `decimal`; hỗ trợ `plain`, `unit`, `currency`, `percent` |
| 5 | `rating` | Số học | `properties` | **Đợt 1** | ✔ | Điểm đánh giá theo thang `5` / `10` / `100` |
| 6 | `counter` | Số học | `properties` | **Đợt 1** | ✔ | Bộ đếm bước nhảy `+N` / `-N` / `Reset` |
| 7 | `number_range` | Số học | `properties` | **Đợt 2** | — | Khoảng số `{ min?, max? }` |
| 8 | `checkbox` | Lựa chọn & Màu | `properties` | Sẵn có | ✔ | Đúng / Sai (`boolean`) |
| 9 | `select` | Lựa chọn & Màu | `properties` | **Đợt 1** | — | Chọn 1 theo `choice.id`; hỗ trợ phân nhóm trạng thái (`group`) |
| 10 | `multiselect` | Lựa chọn & Màu | `properties` | **Đợt 1** | *Variant* | Chọn nhiều `choice.id[]`; bật `allow_create` thành `tags` |
| 11 | `checklist` | Lựa chọn & Màu | `properties` | **Đợt 1** | ✔ *(Detail)* | Danh sách việc cần làm riêng trên từng `Item` |
| 12 | `color` | Lựa chọn & Màu | `properties` | **Đợt 1** | — | Màu đơn hoặc Bảng màu (`multiple: true`) |
| 13 | `date` | Thời gian | `properties` | **Đợt 2** | — | Ngày `YYYY-MM-DD`; hỗ trợ báo hạn `due_indicator` |
| 14 | `datetime` | Thời gian | `properties` | **Đợt 2** | — | Ngày giờ ISO UTC; hỗ trợ báo hạn `due_indicator` |
| 15 | `date_range` | Thời gian | `properties` | **Đợt 2** | — | Khoảng ngày `{ start?, end? }` (hỗ trợ "đến hiện tại") |
| 16 | `duration` | Thời gian | `properties` | **Đợt 1** | — | Thời lượng lưu chuẩn bằng tổng số giây |
| 17 | `timestamps` | Thời gian | `properties` | **Đợt 2** | — | Nhiều mốc giây kèm nhãn & ghi chú, nhảy trình phát |
| 18 | `image` | Media (`Asset`) | `item_assets` | **Đợt 2** | — | Chuyển sang nền `Asset`, hỗ trợ đơn hoặc danh sách ảnh |
| 19 | `video` | Media (`Asset`) | `item_assets` | **Đợt 2** | — | Tệp video cục bộ hoặc URL nhúng (YouTube/Vimeo click-to-load) |
| 20 | `audio` | Media (`Asset`) | `item_assets` | **Đợt 2** | — | Tệp âm thanh cục bộ hoặc URL nhúng |
| 21 | `file` | Media (`Asset`) | `item_assets` | **Đợt 2** | — | Tệp đính kèm có ngữ nghĩa riêng theo trường |
| 22 | `sketch` | Media (`Asset`) | `item_assets` | **Đợt 3** | — | Khung vẽ vector lưu `.svg` nhúng dữ liệu nét gốc |
| 23 | `url` | Liên kết & Động | `properties` | Sẵn có | — | Đường dẫn web `http://` / `https://` |
| 24 | `email` | Liên kết & Động | `properties` | **Đợt 1** | — | Địa chỉ thư điện tử kèm nút sao chép / `mailto:` |
| 25 | `phone` | Liên kết & Động | `properties` | **Đợt 1** | — | Số điện thoại quốc tế/nội địa kèm nút sao chép / `tel:` |
| 26 | `location` | Liên kết & Động | `properties` | **Đợt 2** | — | Địa chỉ & tọa độ tách offline từ link bản đồ |
| 27 | `reference` | Liên kết & Động | `properties` | Sẵn có | — | Liên kết chéo `Item` trong cùng hoặc khác `Collection` |
| 28 | `key_value` | Liên kết & Động | `properties` | **Đợt 2** | — | Danh sách cặp thông số động riêng cho từng `Item` |
| 29 | `formula` | Liên kết & Động | `properties` | **Đợt 3** | — | Biểu thức tính toán nội bộ trên cùng `Item` (materialized) |

---

## 4. Đặc tả Chi tiết Từng `FieldType` theo Hợp đồng 8 Mặt

### 4.1 Nhóm Văn bản (`text`, `textarea`, `markdown`)

| Thuộc tính | `text` | `textarea` | `markdown` *(Đợt 1)* |
| :--- | :--- | :--- | :--- |
| **(a) Storage** | `string` (cắt khoảng trắng đầu/cuối, không chứa ký tự xuống dòng) | `string` (giữ nguyên xuống dòng `\n`) | `string` (cú pháp GitHub Flavored Markdown thuần văn bản) |
| **(b) `options`** | `{ max_length?: number, placeholder?: string }` | `{ max_length?: number, placeholder?: string }` | `{ placeholder?: string }` |
| **(c) Input** | Ô nhập 1 dòng | Khung văn bản tự giãn chiều cao | Trình soạn thảo Markdown có thanh công cụ (Heading, Bold, Table, Code block) + xem thử trực tiếp |
| **(d) Table / Card** | 1 dòng cắt dấu `…` | Tối đa 2 dòng cắt dấu `…` | Bóc bỏ ký hiệu cú pháp Markdown, hiển thị văn bản phẳng 1–2 dòng |
| **(e) Sort** | `TEXT COLLATE NOCASE` | `TEXT COLLATE NOCASE` (256 ký tự đầu) | Văn bản đã bóc cú pháp (256 ký tự đầu, `COLLATE NOCASE`) |
| **(f) Filter** | `contains`, `not_contains`, `equals`, `starts_with`, `is_empty`, `is_not_empty` | `contains`, `not_contains`, `is_empty`, `is_not_empty` | `contains`, `not_contains`, `is_empty`, `is_not_empty` |
| **(g) Search** | Nguyên chuỗi | Nguyên chuỗi | Văn bản sau khi bóc cú pháp Markdown và bỏ đường dẫn URL thô |
| **(h) `Quick-Interact`** | Không | Không | Không *(ngoại trừ tick xem tạm; muốn lưu phải qua chế độ Sửa)* |

**Quy tắc xử lý hình ảnh bên trong `markdown`:**
1. **Dán ảnh từ clipboard hoặc kéo thả tệp cục bộ:** Trình soạn thảo tự động lưu tệp vào `vault-storage/` thông qua `AssetService`, gắn bản ghi `item_assets` với `attribute_id` của chính trường `markdown` đó, và chèn cú pháp nội bộ `![alt](vault://asset/<asset_id>)`. Khi xóa `Item` hoặc xóa vĩnh viễn trường `markdown`, các `Asset` không còn tham chiếu sẽ được dọn sạch.
2. **Ảnh từ đường dẫn ngoài (`https://...`):** Tuân thủ chính sách mạng *Click-to-load* — mặc định hiển thị khung giữ chỗ nhẹ ghi tên miền kèm nút *"Tải ảnh"*, không tự động phát request mạng ngay lúc mở `Item` (cung cấp công tắc tùy chọn cấp `Vault` nếu người dùng muốn tự động tải ảnh ngoài trong Markdown).
3. **Bảo mật hiển thị:** Cấm toàn bộ thẻ HTML thô nguy hiểm (`<script>`, `<iframe>`, `onerror`, `javascript:` URI) qua bộ lọc sanitize nghiêm ngặt trước khi dựng giao diện.

---

### 4.2 Nhóm Số học & Đo lường (`number`, `rating`, `counter`, `number_range`)

#### A. Bảng đặc tả 8 mặt

| Thuộc tính | `number` *(Đợt 1 — gộp `decimal`)* | `rating` *(Đợt 1)* | `counter` *(Đợt 1)* | `number_range` *(Đợt 2)* |
| :--- | :--- | :--- | :--- | :--- |
| **(a) Storage** | `number` (`i64` khi `decimals = 0`, `f64` khi `decimals > 0`) | `number` (`0 < val <= max` hoặc `0 <= val <= max`) | `number` | `{ min?: number, max?: number }` (ít nhất 1 trong 2 khóa phải có mặt; nếu có cả hai thì `min <= max`) |
| **(b) `options`** | `{ decimals: 0..8, min?: number, max?: number, format: "plain" \| "unit" \| "currency" \| "percent", unit?: string, unit_position?: "prefix" \| "suffix", currency_code?: string, thousand_sep?: boolean }` | `{ max: 5 \| 10 \| 100, allow_half: boolean, icon: "star" \| "heart" \| "score" }` | `{ decimals: 0..4, min?: number, max?: number, actions: number[], show_reset?: boolean, unit?: string }` | `{ decimals: 0..8, format: "plain" \| "unit" \| "currency", unit?: string, currency_code?: string }` |
| **(c) Input** | Ô số học có nhãn đơn vị / ký hiệu tiền tệ cố định bên cạnh | Dải biểu tượng bấm/kéo chọn mức (hoặc ô số cho thang `100`) | Ô số trung tâm kèm dải nút bấm nhanh (`-1`, `+1`, `+5`...) | Hai ô `Từ` – `Đến` nằm ngang |
| **(d) Table / Card** | Số đã định dạng (`500.000 ₫`, `36.5 °C`, `25%`) | `★ 4.5` (kèm `/10` nếu thang khác 5) hoặc dải sao thu gọn | Con số kèm 2 nút gọn `-` / `+` | `2 – 4 người`, `Từ 18`, `Tối đa 100` |
| **(e) Sort** | `REAL` | `REAL` | `REAL` | Ưu tiên `COALESCE(min, max)` (`REAL`), phụ theo `max` |
| **(f) Filter** | `=`, `!=`, `>`, `>=`, `<`, `<=`, `between`, `is_empty`, `is_not_empty` | `=`, `>=`, `<=`, `between`, `is_empty`, `is_not_empty` | `=`, `>=`, `<=`, `between`, `is_empty`, `is_not_empty` | `contains_value` (`min <= X <= max`), `overlaps_range`, `is_empty`, `is_not_empty` |
| **(g) Search** | Không đưa vào FTS | Không đưa vào FTS | Không đưa vào FTS | Không đưa vào FTS |
| **(h) `Quick-Interact`** | Chỉ khi dùng biến thể `Progress Bar` trên `Detail` | **Có** | **Có** | Không |

#### B. Các quy ước số học bắt buộc
1. **Quy ước phần trăm (`format: "percent"`):** Lưu đúng con số phần trăm người dùng nhìn thấy — người dùng gõ `25` thì lưu `25` và hiển thị `25%` (không chia `100` ngầm thành `0.25`). Trong `formula`, tính giảm giá viết tường minh là `{old_price} * (1 - {discount_pct} / 100)`.
2. **Quy ước tiền tệ (`format: "currency"`):** Mỗi trường `number` tiền tệ gắn với **1 mã tiền tệ ISO 4217 duy nhất** trong `options.currency_code` (ví dụ `VND`, `USD`, `JPY`, `EUR`) để đảm bảo sắp xếp và cộng trừ chính xác tuyệt đối mà không cần bảng tỷ giá động. Số chữ số thập phân mặc định gợi ý theo chuẩn mã tiền (`VND`/`JPY` mặc định `decimals = 0`; `USD`/`EUR` mặc định `decimals = 2`).
3. **Đổi thang điểm `rating.max`:** Khi người dùng đổi `options.max` của một trường `rating` đã có dữ liệu (ví dụ từ `10` xuống `5`), hộp thoại lưu cấu hình yêu cầu chọn 1 trong 2 chế độ:
   - **Quy đổi theo tỉ lệ *(Mặc định)*:** Nhân toàn bộ điểm hiện có với `new_max / old_max` (làm tròn theo `allow_half`).
   - **Giữ nguyên con số gốc:** Chỉ cắt trần các giá trị vượt quá `new_max`.
4. **Giới hạn phép tính của `counter`:** `options.actions` là mảng các bước nhảy cộng/trừ hữu hạn (mặc định `[-1, 1]`, tối đa 6 nút như `[-5, -1, 1, 5]`) kèm tùy chọn nút `Reset` (đưa về `min` nếu có, ngược lại đưa về `0`). **Không hỗ trợ phép nhân/chia** trong `counter` để tránh phát sinh số thập phân vô hạn tuần hoàn.

---

### 4.3 Nhóm Lựa chọn, Công việc & Màu sắc (`checkbox`, `select`, `multiselect`, `checklist`, `color`)

#### A. Cấu trúc Định danh Lựa chọn Ổn định (`ChoiceOption`)

Cả `select` và `multiselect` đều dùng chung cấu trúc danh sách lựa chọn định danh bằng `id` bất biến trong `attributes.options`:

```ts
type StatusGroup = "todo" | "in_progress" | "done" | "archived";

interface ChoiceOption {
    id: string;          // Định danh ngắn bất biến, ví dụ "ch_a8f3k2"
    label: string;       // Nhãn hiển thị (đổi tên thoải mái không cần sửa bảng items)
    color?: string;      // Mã màu sắc thái tùy chọn (token hoặc "#RRGGBB")
    group?: StatusGroup; // Chỉ bật khi options.enable_groups = true trên trường select
}
```

#### B. Bảng đặc tả 8 mặt

| Thuộc tính | `checkbox` | `select` *(Đợt 1 — gồm cả `status`)* | `multiselect` *(Đợt 1 — gồm cả `tags`)* | `checklist` *(Đợt 1)* | `color` *(Đợt 1)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **(a) Storage** | `boolean` (`true` / `false`) | `string` (`choice.id`) | `string[]` (mảng `choice.id` không trùng lặp) | `Array<{ id: string, text: string, done: boolean }>` | Đơn: `string` (`"#RRGGBB"` hoặc `"#RRGGBBAA"` viết hoa)<br>Nhiều: `Array<{ hex: string, name?: string }>` |
| **(b) `options`** | `{}` | `{ choices: ChoiceOption[], enable_groups?: boolean }` | `{ choices: ChoiceOption[], allow_create?: boolean }` | `{ show_progress?: boolean }` | `{ multiple?: boolean, allow_alpha?: boolean }` |
| **(c) Input** | Công tắc / Ô kiểm | Dropdown có tìm kiếm (nhóm theo `StatusGroup` nếu `enable_groups = true`) | Ô chọn nhiều viên thuốc; nếu `allow_create = true` cho phép gõ nhãn mới + `Enter` tạo ngay | Danh sách dòng riêng của `Item` (thêm dòng, xóa, kéo đổi thứ tự, tick hoàn thành) | Bộ chọn màu trực quan + nhập mã Hex/RGB/HSL/OKLCH (thêm/xóa ô màu khi `multiple = true`) |
| **(d) Table / Card** | Ô kiểm tương tác hoặc huy hiệu | Viên thuốc màu hiển thị `choice.label` | Dải viên thuốc gọn (`+N` nếu tràn ô) | Huy hiệu tiến độ `✓ 3/5 (60%)` | Ô vuông màu kèm mã Hex (hoặc dải bảng màu ngang khi `multiple = true`; bấm ô để sao chép mã) |
| **(e) Sort** | `INTEGER` (`1` trước `0` khi DESC) | Thứ tự vị trí (`index`) của `choice.id` trong `options.choices` | Số lượng lựa chọn đã gắn (`array_length`), phụ theo nhãn đầu | Tỉ lệ hoàn thành `done_count / total_count` (`REAL` từ `0.0` đến `1.0`) | Chuỗi mã Hex |
| **(f) Filter** | `is_true`, `is_false` | `is`, `is_not`, `in`, `in_group` *(khi bật group)*, `is_empty`, `is_not_empty` | `has_any`, `has_all`, `has_none`, `is_empty`, `is_not_empty` | `all_done`, `has_undone`, `contains_text`, `is_empty`, `is_not_empty` | `equals_hex`, `is_empty`, `is_not_empty` |
| **(g) Search** | Không | `choice.label` tương ứng | Danh sách `choice.label` cách nhau khoảng trắng | Nối toàn bộ `item.text` của các dòng | `name` của các ô màu (nếu có) + mã Hex |
| **(h) `Quick-Interact`** | **Có** | Không | Chỉ khi chọn biến thể `Choice Grid` trên `Detail` | **Có** trên `Detail View` *(không cho tick trên Table/Card)* | Không *(bấm ô màu ở chế độ Xem là thao tác Copy mã màu)* |

> [!NOTE]
> **Giải quyết dứt điểm sự khác biệt giữa `multiselect` (`tags`) và `checklist`:**
> - `multiselect` quản lý tập lựa chọn dùng chung cấp `Collection`. Khi bật `allow_create = true` (trải nghiệm `tags`), nếu người dùng gõ một nhãn chưa từng tồn tại lúc đang sửa `Item`, tầng dịch vụ Rust tự sinh `choice.id` mới và ghi bổ sung `{ id, label }` vào `attributes.options.choices` ngay trong cùng giao dịch SQLite — nhờ vậy tag tự do vẫn thừa hưởng toàn bộ tính năng gợi ý tự động, tô màu, đổi tên hàng loạt và lọc chính xác.
> - `checklist` quản lý các đầu việc con chỉ tồn tại bên trong riêng một `Item` cụ thể.

---

### 4.4 Nhóm Thời gian (`date`, `datetime`, `date_range`, `duration`, `timestamps`)

#### A. Bảng đặc tả 8 mặt

| Thuộc tính | `date` *(Đợt 2 mở rộng)* | `datetime` *(Đợt 2 mở rộng)* | `date_range` *(Đợt 2)* | `duration` *(Đợt 1)* | `timestamps` *(Đợt 2)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **(a) Storage** | `string` (`"YYYY-MM-DD"`) | `string` (ISO 8601 UTC `"YYYY-MM-DDTHH:mm:ssZ"`) | `{ start?: string, end?: string }` (`"YYYY-MM-DD"`, ít nhất 1 đầu mút; nếu đủ cả hai thì `start <= end`) | `number` (số nguyên không âm `i64 >= 0` biểu diễn **tổng số giây**) | `Array<{ id: string, sec: number, label: string, note?: string }>` (Backend luôn tự sắp tăng dần theo `sec >= 0`) |
| **(b) `options`** | `{ date_format?: "iso" \| "dmy" \| "mdy", due_indicator?: boolean, due_soon_days?: number, completed_by_attribute_id?: number }` | Cùng cấu hình như `date` + `{ time_24h?: boolean }` | `{ date_format?: "iso" \| "dmy" \| "mdy", ongoing_label?: string }` | `{ format: "hm" \| "hms" \| "colon" \| "minutes", allow_seconds?: boolean }` | `{ media_attribute_id?: number }` |
| **(c) Input** | Lịch chọn ngày + gõ bàn phím | Lịch chọn ngày giờ theo múi giờ máy cục bộ (tự đổi sang UTC khi lưu) | Cụm lịch `Từ ngày` – `Đến ngày` (bỏ trống `end` hiểu là *Đang diễn ra*) | Cụm 3 ô trực quan `Giờ : Phút : Giây` (chấp nhận gõ tắt như `2h 15m` hoặc `90m`) | Danh sách mốc thời gian (`mm:ss` / `hh:mm:ss` + Tiêu đề mốc + Ghi chú mở rộng) |
| **(d) Table / Card** | Ngày định dạng + chấm trạng thái hạn *(nếu bật `due_indicator`)* | Ngày giờ định dạng + chấm trạng thái hạn | `12/03/2026 – 20/03/2026` hoặc `2024 – Hiện tại` | Định dạng theo `options.format`: `2h 15m`, `02:15:00`, `03:43`, `135m` | Số lượng mốc (`4 mốc · đầu tiên 01:24`) |
| **(e) Sort** | Chuỗi ISO `"YYYY-MM-DD"` (thứ tự từ điển trùng khớp thứ tự thời gian) | Chuỗi ISO UTC | Ưu tiên `COALESCE(start, end)`, phụ theo `end` | Tổng số giây (`INTEGER`) | Tổng số mốc (hoặc mốc đầu tiên) |
| **(f) Filter** | `=`, `before`, `after`, `between`, `is_overdue`, `is_due_soon`, `is_empty`, `is_not_empty` | Như `date` | `overlaps_range`, `contains_date`, `is_ongoing` (`start` có, `end` trống), `is_empty` | `=`, `>`, `>=`, `<`, `<=`, `between`, `is_empty`, `is_not_empty` | `contains_text`, `has_any`, `is_empty` |
| **(g) Search** | Không | Không | Không | Không | Nối toàn bộ `label` và `note` của các mốc |
| **(h) `Quick-Interact`** | Không | Không | Không | Không | Không *(bấm vào mốc là hành động tua trình phát)* |

#### B. Hành vi Báo hạn (`due_indicator`) và Liên kết Mốc thời gian (`timestamps`)
1. **Cơ chế báo hạn không gây phiền (`due_indicator`):**
   - Mặc định `due_indicator = false` để các trường như *Ngày sinh*, *Ngày phát hành* không bao giờ hiện cảnh báo quá hạn.
   - Khi bật `due_indicator = true`: người dùng có thể gán `completed_by_attribute_id` trỏ tới một trường `checkbox` (coi là hoàn thành khi `= true`) hoặc một trường `select` có bật nhóm trạng thái (coi là hoàn thành khi thuộc nhóm `done` hoặc `archived`).
   - Nếu `Item` **đã hoàn thành**, nhãn quá hạn tự động tắt. Nếu **chưa hoàn thành**, trang `Collection` hiển thị bộ lọc tóm tắt nhanh nhẹ nhàng trên thanh công cụ (*"Quá hạn (N)"* · *"Sắp đến hạn trong `due_soon_days` ngày (M)"*, mặc định `due_soon_days = 3`) kèm chấm màu nhỏ cạnh ngày trên Card/Table — không bật hộp thoại popup ngắt quãng.
2. **Nhảy trình phát từ `timestamps`:**
   - Khi `options.media_attribute_id` trỏ tới một trường `video` hoặc `audio` trên cùng `Item`, bấm vào mốc giây bất kỳ ở `Detail View Mode` sẽ gửi sự kiện tua trình phát của khối Media đó tới đúng giây `sec` và bắt đầu phát (nếu trình phát YouTube/Vimeo đang ở trạng thái *Click-to-load* chưa nạp, hệ thống nạp trình phát kèm tham số bắt đầu tại đúng giây `sec`).

---

### 4.5 Nhóm Media & Sáng tạo — Nền `Asset` (`image`, `video`, `audio`, `file`, `sketch`)

Toàn bộ 5 kiểu trong nhóm này **không lưu dữ liệu trong `items.properties`**, mà lưu liên kết trong bảng `item_assets` với `attribute_id = attributes.id` (xem mục 2.3 và [ADR-0008](../adr/0008-asset-backed-media-attributes.md)).

| Thuộc tính | `image` *(Đợt 2 nâng cấp)* | `video` *(Đợt 2)* | `audio` *(Đợt 2)* | `file` *(Đợt 2 nâng cấp)* | `sketch` *(Đợt 3)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **(a) Storage** | `item_assets` (`media_type = 'IMAGE'`) | `item_assets` (`media_type = 'VIDEO'`) | `item_assets` (`media_type = 'AUDIO'`) | `item_assets` (`media_type = 'DOCUMENT' \| 'OTHER'`) | `item_assets` (`media_type = 'SKETCH'`, tệp `.svg` trong `vault-storage/`) |
| **(b) `options`** | `{ multiple?: boolean, max_items?: number }` | `{ multiple?: boolean, max_items?: number }` | `{ multiple?: boolean, max_items?: number }` | `{ multiple?: boolean, max_items?: number, allowed_extensions?: string[] }` | `{ multiple?: boolean, canvas_ratio?: "free" \| "16:9" \| "4:3" \| "1:1" }` |
| **(c) Input** | Tải tệp cục bộ, dán ảnh từ clipboard, hoặc nhập URL ảnh ngoài; kéo sắp thứ tự khi `multiple = true` | Chọn tệp video cục bộ (`.mp4`, `.webm`, `.mkv`) hoặc dán URL YouTube / Vimeo / `.mp4` trực tiếp | Chọn tệp âm thanh cục bộ (`.mp3`, `.flac`, `.wav`, `.m4a`, `.ogg`) hoặc dán URL âm thanh | Chọn tệp cục bộ hoặc dán URL tài liệu | Trình vẽ vector tích hợp (bút nét, hình cơ bản, chữ, tẩy, hoàn tác); lưu thành `.svg` |
| **(d) Table / Card** | Hình thu nhỏ WebP (`+N` nếu nhiều ảnh) | Thumbnail khung hình + biểu tượng `▶` nhỏ ở góc | Biểu tượng sóng âm + tên tệp / tiêu đề ngắn | Biểu tượng loại tệp + `original_filename` (`+N` nếu nhiều tệp) | Hình thu nhỏ WebP của bản vẽ |
| **(e) Sort** | Số lượng `Asset` gắn với trường (`COUNT`) | Số lượng `Asset` | Số lượng `Asset` | Tên tệp đầu tiên (`original_filename COLLATE NOCASE`) | Số lượng bản vẽ |
| **(f) Filter** | `has_any`, `is_empty`, `count_gte` | `has_any`, `is_empty`, `is_remote`, `is_local` | `has_any`, `is_empty` | `has_any`, `is_empty`, `filename_contains`, `ext_in` | `has_any`, `is_empty` |
| **(g) Search** | `assets.original_filename` | `assets.original_filename` | `assets.original_filename` | `assets.original_filename` | Văn bản nhãn chữ bên trong bản vẽ (nếu có) + tên bản vẽ |
| **(h) `Quick-Interact`** | Không | Không | Không | Không | Không |

**Quy tắc thiết kế đặc thù cho nhóm Media:**
1. **Phân biệt rõ `Asset Role` hệ thống và `Attribute` kiểu Media:**
   - `Asset Role` (`COVER`, `BACKGROUND`, `LOGO`, `BANNER`, `GALLERY`, `SCREENSHOT`, `ATTACHMENT`) đóng vai trò nhận diện thị giác chuẩn của `Item` trên toàn hệ thống.
   - `Attribute` kiểu Media dùng khi người dùng cần các trường có ngữ nghĩa nghiệp vụ riêng biệt (ví dụ trên cùng một `Item` có trường *"Ảnh mặt trước"*, *"Ảnh hóa đơn bảo hành"* và *"Video mở hộp"*).
2. **Cơ chế Thumbnail & *Click-to-load* cho `video` / `audio` URL ngoài:**
   - Ngay tại thời điểm người dùng chủ động dán URL ngoài (ví dụ link YouTube/Vimeo), Backend được phép lấy ảnh poster tĩnh 1 lần để tạo WebP thumbnail nội bộ ~10KB lưu vào `vault-storage/thumbnails/` theo chiến lược *fail-open* của [ADR-0007](../adr/0007-asset-storage-and-derivative-strategy.md) (nếu đang offline thì hiện khung biểu tượng mặc định).
   - Khi mở xem `Item`, giao diện **chỉ hiển thị ảnh thumbnail nội bộ + nút Play**, tuyệt đối không nạp `<iframe>` hay gọi mạng ngầm. Chỉ khi người dùng bấm Play mới khởi tạo khung phát nhúng (dùng miền giảm theo dõi như `youtube-nocookie.com`).
3. **Định dạng kép tự thân của `sketch`:**
   - Mỗi bản vẽ được lưu thành tệp `.svg` bên trong `vault-storage/` có nhúng dữ liệu cấu trúc nét vẽ gốc (scene JSON trong thẻ `<metadata>` của SVG), đồng thời sinh sẵn một ảnh `thumbnail_path` (WebP) trong bảng `assets`.
   - Nhờ vậy, `Table`, `Grid` và `Detail View Mode` hiển thị bản vẽ tức thì như một bức ảnh nhẹ mà không cần nạp thư viện khung vẽ; khi người dùng bấm sửa bản vẽ mới đọc lại scene JSON từ metadata để tách sửa từng nét.

---

### 4.6 Nhóm Liên kết, Liên hệ & Động (`url`, `email`, `phone`, `location`, `reference`, `key_value`, `formula`)

#### A. Bảng đặc tả 8 mặt (Phần 1: Liên kết & Địa điểm)

| Thuộc tính | `url` | `email` *(Đợt 1)* | `phone` *(Đợt 1)* | `location` *(Đợt 2)* |
| :--- | :--- | :--- | :--- | :--- |
| **(a) Storage** | `string` (`http://` hoặc `https://`) | `string` (chuẩn hóa chữ thường phần tên miền) | `string` (giữ chuỗi gốc người dùng nhập như `"+84 90 123 4567"` hoặc `"1900 1234"`) | `{ label?: string, address?: string, lat?: number, lng?: number, map_url?: string }` |
| **(b) `options`** | `{ show_domain_only?: boolean }` | `{}` | `{}` | `{}` |
| **(c) Input** | Ô nhập URL | Ô nhập email | Ô nhập điện thoại | Ô nhập địa chỉ + ô dán nhanh link Google Maps / OpenStreetMap (tự bóc `@lat,lng` hoàn toàn offline) |
| **(d) Table / Card** | Tên miền gọn hoặc liên kết bấm mở trình duyệt | Địa chỉ email + nút copy nhanh | Số điện thoại + nút copy nhanh | `label` hoặc `address` (1 dòng) + nút mở bản đồ ngoài |
| **(e) Sort** | `TEXT COLLATE NOCASE` | `TEXT COLLATE NOCASE` | Chuỗi chỉ giữ chữ số (`digits_only`) | `COALESCE(label, address) COLLATE NOCASE` |
| **(f) Filter** | `contains`, `domain_is`, `is_empty`, `is_not_empty` | `contains`, `domain_is`, `is_empty`, `is_not_empty` | `contains`, `is_empty`, `is_not_empty` | `contains`, `has_coordinates`, `is_empty`, `is_not_empty` |
| **(g) Search** | Chuỗi URL (bóc `https://www.`) | Nguyên địa chỉ email | Nguyên chuỗi + bản viết liền bỏ khoảng trắng/dấu gạch | `label` + `address` (không đưa `lat`/`lng` vào FTS) |
| **(h) `Quick-Interact`** | Không | Không | Không | Không |

> [!TIP]
> **Kiểm tra hợp lệ vừa đủ cho `phone` và `location`:**
> - `phone` chỉ kiểm tra chuỗi có chứa ít nhất 3 chữ số và chỉ gồm các ký tự hợp lệ (`0-9`, `+`, `-`, `(`, `)`, `.`, khoảng trắng, nhánh `ext` / `#`) — tránh dùng biểu thức chính quy quá cứng làm chặn số tổng đài ngắn hoặc số quốc tế đặc thù.
> - `location` phân tích cú pháp chuỗi URL bản đồ (ví dụ tách vĩ độ/kinh độ từ mẫu `@10.7769,106.7009` hoặc `?q=10.7769,106.7009`) ngay bằng Rust/TypeScript cục bộ; không nhúng `<iframe>` Google Maps để tránh phụ thuộc API key và cookie theo dõi.

#### B. Bảng đặc tả 8 mặt (Phần 2: Tham chiếu, Cặp thông số & Công thức)

| Thuộc tính | `reference` | `key_value` *(Đợt 2)* | `formula` *(Đợt 3)* |
| :--- | :--- | :--- | :--- |
| **(a) Storage** | Đơn: `number` (`target_item_id`)<br>Nhiều: `number[]` (`target_item_id[]`) | `Array<{ id: string, key: string, value: string }>` | Giá trị kết quả đã tính sẵn (`number \| string \| boolean`) hoặc đối tượng lỗi `{ "$err": "DIV_ZERO" \| "TYPE" \| "REF" }` |
| **(b) `options`** | `{ target_collection_id: number, multiple?: boolean }` | `{ suggested_keys?: string[] }` | `{ expression: string, result_type: "number" \| "text" \| "boolean", decimals?: number, format?: "plain" \| "unit" \| "currency" \| "percent", unit?: string, currency_code?: string }` |
| **(c) Input** | Hộp thoại chọn `Item` đích có tìm kiếm (`Item Picker`) | Bảng mini 2 cột `Tên thông số` – `Giá trị` (thêm/xóa/kéo dòng; gợi ý `suggested_keys`) | **Chỉ đọc** trên Form `Item` (hiển thị trực tiếp kết quả tính thử theo bản nháp đang gõ) |
| **(d) Table / Card** | Viên thuốc chứa ảnh thu nhỏ + tiêu đề `Item` đích | `3 thông số` hoặc `VRAM: 16GB · TDP: 250W` | Hiển thị theo đúng `result_type` và `format` (hoặc nhãn mờ `—` / `#DIV/0!` khi lỗi phép chia) |
| **(e) Sort** | Số lượng `Item` liên kết | Số lượng cặp thông số | Theo `result_type` (`REAL` cho số, `TEXT` cho chuỗi, `INTEGER` cho boolean; giá trị lỗi xếp cuối cùng như rỗng) |
| **(f) Filter** | `links_to_any`, `links_to_all`, `is_empty`, `is_not_empty` | `has_key`, `value_contains`, `is_empty`, `is_not_empty` | Khớp theo `result_type` (`number` / `text` / `boolean`) + `has_error` |
| **(g) Search** | Không đưa tiêu đề `Item` đích vào `search_text` *(tránh ghi dây chuyền khi `Item` đích đổi tên)* | Nối toàn bộ `key` và `value` | Chuỗi kết quả nếu `result_type = "text"` và `searchable = 1` |
| **(h) `Quick-Interact`** | Không | Không | Không |

#### C. Phạm vi và Cơ chế Tính toán của `formula` (Đợt 3)
1. **Chỉ đọc dữ liệu nội bộ trên cùng một `Item`:** Biểu thức tham chiếu tới các trường khác của cùng `Item` qua cú pháp `{attribute_key}` (ví dụ: `({original_price} - {sale_price}) / {original_price} * 100`) và các cột hệ thống (`{created_at}`, `{updated_at}`). Không truy vấn sang `Item` khác (nhu cầu tổng hợp qua liên kết thuộc về `rollup` ở giai đoạn sau).
2. **Tập hàm chuẩn an toàn, tất định:**
   - Số học & làm tròn: `+`, `-`, `*`, `/`, `%`, `abs`, `round(x, d)`, `floor`, `ceil`, `min`, `max`, `clamp`.
   - Điều kiện & logic: `if(cond, a, b)`, `and`, `or`, `not`, `coalesce(a, b)`, `is_empty(x)`.
   - Chuỗi & thời gian: `concat`, `lower`, `upper`, `len`, `date_diff(d1, d2, "days")` *(cần truyền tham chiếu tường minh, không dùng hàm `now()` biến động theo từng giây trong giá trị lưu cứng)*.
3. **Phát hiện chu trình & Tính sẵn lúc ghi (`Materialized on Write`):**
   - Khi tạo hoặc sửa `options.expression` của một trường `formula`, bộ phân tích cú pháp ở tầng Rust kiểm tra đồ thị phụ thuộc giữa các `formula` trong cùng `Collection` — từ chối ngay nếu có tham chiếu vòng (`A → B → A`) hoặc trỏ tới `key` không tồn tại.
   - Mỗi lần `ItemService::create` hoặc `update` chạy, Backend tính lại các trường `formula` theo đúng thứ tự tô-pô (`topological order`) và lưu kết quả vào `items.properties` trước khi ghi xuống SQLite.
   - Khi người dùng sửa công thức của một `Attribute` đã có dữ liệu, tác vụ nền tính lại giá trị trường đó theo từng lô cho toàn bộ `Item` trong `Collection`.

---

## 5. Quy tắc Xác thực, Giá trị Rỗng, `Quick-Interact` & Mạng

### 5.1 Tầng Dịch vụ Rust làm Trọng tài Duy nhất (`Single Validation Gate`)

Mọi thao tác ghi `Attribute` và `Item` bắt buộc đi qua bộ kiểm tra có kiểu tĩnh ở Backend (`desktop/src-tauri/src/custom_fields/` và `items/`):
1. **Kiểu hóa `AttributeOptions`:** Thay kiểu `serde_json::Value` tự do bằng enum Rust gắn nhãn theo `FieldType` để từ chối ngay cấu hình sai cấu trúc (ví dụ `rating` thiếu `max`, `reference` thiếu `target_collection_id`).
2. **Chuẩn hóa từng `Property` khi ghi `Item`:**
   - Đọc danh sách `Attributes` của `Collection` (gồm cả danh sách đang dùng và danh sách đang nằm trong mục *Trường đã xóa* — xem mục 6.2).
   - Với mỗi trường đang hoạt động: kiểm tra kiểu dữ liệu JSON, ép chuẩn (trim chuỗi `text`, viết hoa mã Hex của `color`, sắp tăng dần mảng `timestamps` theo `sec`, kiểm tra `choice.id` tồn tại hoặc tự tạo mới nếu `allow_create = true`), kiểm tra ràng buộc `required`, rồi tính lại các trường `formula` và tổng hợp chuỗi `items.search_text`.
   - Nếu có trường vi phạm định dạng hoặc ràng buộc `min`/`max`/`required`, **từ chối giao dịch** và trả về danh sách lỗi gắn theo từng `attribute.key` để UI tô đỏ đúng ô nhập.
   - Mọi khóa lạ trong payload gửi lên không thuộc bất kỳ `Attribute` nào của `Collection` đều bị loại bỏ.

### 5.2 Quy ước Giá trị Rỗng (`Key Absence`) & Sắp xếp

- **Một cách biểu diễn rỗng duy nhất:** Một trường không có giá trị trên `Item` được biểu diễn bằng việc **vắng mặt hoàn toàn khóa `key`** trong đối tượng JSON `items.properties`. Backend tự động dọn bỏ mọi giá trị rỗng tương đương trước khi lưu: `null`, chuỗi rỗng `""` (sau khi trim với `text`/`url`/`email`/`phone`), mảng rỗng `[]` (`multiselect`, `checklist`, `timestamps`, `key_value`, `color` nhiều màu, `reference` nhiều mục), hoặc đối tượng khoảng trống `{}` (`date_range`, `number_range`, `location` không có trường con nào).
- **Ngoại lệ của `checkbox`:** Trường `checkbox` luôn mang ngữ nghĩa nhị phân 2 trạng thái (`false` hoặc vắng khóa đều đồng nhất hiểu là *Chưa đánh dấu* `false`, không tồn tại trạng thái thứ ba `unknown`).
- **Quy tắc `NULLS LAST` khi sắp xếp:** Khi sắp xếp danh sách `Item` theo bất kỳ `Attribute` nào (dù chiều `ASC` hay `DESC`), các `Item` không có giá trị ở trường đó (hoặc `formula` đang bị lỗi phép tính) **luôn xếp xuống cuối danh sách** để không che khuất dữ liệu thật ở đầu trang.

### 5.3 Bề mặt cho phép `Quick-Interact`

Mở rộng có kiểm soát cơ chế `Quick-Interact` cho các kiểu dữ liệu điều khiển trạng thái nhanh (`checkbox`, `rating`, `counter`, biến thể `Progress Bar` của `number`, biến thể `Choice Grid` của `multiselect`, và `checklist`):

| Bề mặt hiển thị | Trạng thái mặc định | Quy tắc an toàn |
| :--- | :--- | :--- |
| **Trang `Item Detail` (`Detail View Mode`)** | **Bật** *(có thể khóa riêng từng khối trong `Studio`)* | Cho phép đầy đủ các kiểu `Quick-Interact`, bao gồm cả tick từng dòng của `checklist`. |
| **Ô bảng `Table` (`View Mode: Table`)** | **Bật** cho `checkbox`, `rating`, `counter` | Không bật tick dòng lẻ cho `checklist` (chỉ hiện huy hiệu `3/5`) để giữ chiều cao hàng bảng cố định. |
| **Thẻ lưới `Grid` (`View Mode: Grid`)** | **Tắt mặc định** *(có công tắc bật trong `CollectionSettings`)* | Trên lưới thẻ, toàn bộ diện tích thẻ vốn là vùng bấm mở chi tiết `Item`; mặc định tắt để tránh bấm nhầm khi cuộn chuột. Khi bật, vùng nút `Quick-Interact` phải chặn nổi bọt sự kiện (`stopPropagation`) rõ ràng. |

### 5.4 Chính sách Tính năng Cần Mạng (`Strict Click-to-Load`)

Để bảo toàn tính riêng tư và trải nghiệm mượt mà khi ngoại tuyến:
- **Không bao giờ phát sinh request mạng tự động khi mở danh sách `Collection` hoặc mở xem trang `Item Detail`** đối với các khối nhúng bên thứ ba (`video` YouTube/Vimeo, `audio` nhúng, ảnh `https://` bên trong `markdown`).
- Mọi tài nguyên nhúng ngoài đều hiển thị bằng dữ liệu nội bộ trước (WebP thumbnail đã tạo lúc nhập hoặc khung giữ chỗ tĩnh), chỉ kết nối tới máy chủ bên ngoài khi người dùng chủ động nhấn nút phát/tải.

---

## 6. Vòng đời `Attribute` & `Choice`

### 6.1 Ma trận Chuyển đổi Kiểu (`FieldType Conversion`) 3 Mức

Khi người dùng đổi `FieldType` của một `Attribute` đã tồn tại, hệ thống áp dụng 3 mức bảo vệ dựa trên độ tương thích dữ liệu:

| Mức | Các cặp chuyển đổi được phép | Hành vi hệ thống |
| :--- | :--- | :--- |
| **1. Tự do (Không mất dữ liệu)** | - `number` ↔ `rating` ↔ `counter` *(nếu ngoài khoảng `min/max` thì hỏi quy đổi/cắt trần)*<br>- `text` → `textarea` → `markdown`<br>- `email` / `phone` / `url` → `text`<br>- `select` → `multiselect` *(bọc `choice.id` đơn thành mảng 1 phần tử)*<br>- `date` → `datetime` *(gán giờ `00:00:00Z`)* | Chuyển đổi trực tiếp qua tác vụ nền và tính lại `search_text`. |
| **2. Cảnh báo (Có thể mất dữ liệu)** | - `markdown` / `textarea` → `text` *(gộp dòng / bóc cú pháp)*<br>- `text` → `number` / `email` / `phone` / `url` *(các chuỗi không hợp lệ sẽ bị bỏ trống)*<br>- `multiselect` → `select` *(chỉ giữ phần tử đầu tiên của mảng)*<br>- `datetime` → `date` *(cắt bỏ phần giờ)* | Chạy bước đếm thử trước khi lưu và hiện cảnh báo rõ: *"N trên tổng số M Item sẽ bị cắt bớt hoặc mất giá trị ở trường này"*, yêu cầu người dùng xác nhận rõ ràng. |
| **3. Chặn hẳn (Khác nền lưu trữ)** | - Chuyển qua lại giữa nhóm **Media nền `Asset`** (`image`, `video`, `audio`, `file`, `sketch`) và nhóm **JSON `properties`**<br>- Chuyển từ kiểu bất kỳ sang `formula` hoặc từ `formula` sang kiểu nhập tay *(trừ tùy chọn "Đóng băng kết quả `formula` thành trường tĩnh `number`/`text`")* | Vô hiệu hóa trong menu đổi kiểu kèm gợi ý tạo trường mới để tránh làm hỏng dữ liệu. |

### 6.2 Thùng rác Trường Dữ liệu (`attributes.deleted_at` — Giữ 30 ngày)

Xóa nhầm một `Attribute` có phạm vi ảnh hưởng tới toàn bộ `Collection`, vì vậy thao tác xóa trường được thiết kế theo mô hình **2 bước an toàn** ngay bên trong ngăn `Manage Fields` (không ảnh hưởng tới các bảng khác):

```mermaid
stateDiagram-v2
    [*] --> Active : Trường đang hoạt động (deleted_at = NULL)
    Active --> Blocked : Bấm Xóa nhưng còn trường formula phụ thuộc
    Blocked --> Active : Báo tên công thức đang dùng, chặn xóa
    Active --> SoftDeleted : Xác nhận Xóa (gán deleted_at = now)
    SoftDeleted --> Active : Bấm "Khôi phục" trong vòng 30 ngày (O(1) tức thì)
    SoftDeleted --> Purging : Bấm "Xóa vĩnh viễn" hoặc quá hạn 30 ngày khi mở Vault
    Purging --> [*] : Lô nền xóa key khỏi properties, xóa Asset mồ côi & xóa dòng attributes
```

1. **Bước 1 — Đưa vào mục `"Trường đã xóa"` (`Soft Delete`):**
   - Kiểm tra đồ thị `formula`: nếu có công thức đang hoạt động tham chiếu tới trường này, chặn thao tác và chỉ rõ tên trường công thức cần sửa/xóa trước.
   - Hộp thoại xác nhận hiển thị rõ số lượng `Item` đang có dữ liệu (và số tệp đính kèm nếu là trường Media), đồng thời thông báo trường có thể khôi phục trong 30 ngày.
   - Khi xác nhận: gán `attributes.deleted_at = strftime('%s', 'now')` và gỡ ngay `attribute_id` khỏi `collection_detail_layouts` (`rows` và `hidden_attribute_ids`).
   - **Không quét sửa `items.properties` và không xóa tệp trong `vault-storage/` ở bước này** — giúp thao tác xóa hoàn tất tức thì `O(1)` trên cả Collection hàng triệu bản ghi. *(Riêng nếu trường có `searchable = 1`, một tác vụ nền chạy cập nhật `items.search_text` để kết quả tìm kiếm không còn khớp dữ liệu đã ẩn).*
2. **Quy tắc bảo toàn trong thời gian nằm ở mục `"Trường đã xóa"`:**
   - Khi `ItemService::update` lưu thay đổi cho một `Item`, nó **bảo toàn nguyên vẹn** các khóa trong `existing.properties` thuộc về những trường đang có `deleted_at IS NOT NULL`.
   - `RelationService` lọc `attributes.deleted_at IS NULL` để không hiển thị liên kết ngược (`Referenced By`) từ trường `reference` đã xóa.
   - Nếu người dùng tạo trường mới trùng tên dẫn tới đụng khóa `key` với trường đang nằm trong mục *Đã xóa*, giao diện hỏi trực tiếp: *"Trường có khóa này đang nằm trong mục Đã xóa — Khôi phục trường cũ hay Tạo trường mới với khóa `<key>_2`?"*.
3. **Khôi phục (`Restore`):**
   - Đặt lại `attributes.deleted_at = NULL` (và chạy nền cộng lại vào `search_text` nếu `searchable = 1`). Toàn bộ dữ liệu `properties` và tệp Media hiện lại tức thì; trên trang chi tiết đã tùy biến bố cục, trường vừa khôi phục tự động xuất hiện ở khung *"Trường khác"* kèm huy hiệu `Mới` theo đúng cơ chế của [item-detail-layout-spec.md](./item-detail-layout-spec.md#62-vòng-đời-đồng-bộ-giữa-manage-fields-và-collection_detail_layouts).
4. **Bước 2 — Xóa vĩnh viễn (`Purge`):**
   - Kích hoạt khi người dùng bấm **"Xóa vĩnh viễn"** trong mục *Trường đã xóa*, hoặc tự động quét các trường có `deleted_at < now - 30 ngày` khi mở `Vault`.
   - Chạy theo lô dưới nền: gọi `json_remove(properties, '$.<key>')` trên các `Item` của `Collection`; nếu là trường Media (hoặc `markdown` có gắn ảnh nội bộ), tìm các `asset_id` thuộc `item_assets.attribute_id` mà **không còn bất kỳ dòng `item_assets` nào khác tham chiếu**, xóa tệp vật lý + thumbnail trong `vault-storage/` và xóa dòng `assets`; cuối cùng xóa hẳn bản ghi trong bảng `attributes`.

### 6.3 Vòng đời Lựa chọn (`Choice`) trong `select` / `multiselect`

- **Đổi tên hoặc đổi màu `Choice`:** Chỉ cập nhật JSON `attributes.options.choices` (`O(1)`). Nếu trường có `searchable = 1` và đổi `label`, kích hoạt tác vụ nền làm mới `items.search_text` cho các `Item` có chứa `choice.id` đó.
- **Xóa một `Choice` khỏi danh sách:** Đếm số `Item` đang chứa `choice.id` để cảnh báo người dùng; khi xác nhận xóa, gỡ `choice.id` đó khỏi `items.properties` của các `Item` liên quan (với `multiselect`, nếu mảng sau khi gỡ trở thành rỗng `[]` thì xóa luôn khóa theo mục 5.2).

---

## 7. Tính năng Cấp Hệ thống — Đánh dấu Yêu thích (`Favorite`)

Thay vì bắt người dùng tạo thủ công một trường Checkbox cho từng `Collection`, `Favorite` được triển khai thành cột hệ thống `items.is_favorite` xuyên suốt toàn `Vault`:

1. **Tương tác nhất quán trên mọi bề mặt:**
   - Nút biểu tượng Ngôi sao / Ghim yêu thích luôn có sẵn trên góc thẻ `Grid`, cột đầu bảng `Table`, và thanh công cụ trên cùng của trang `Item Detail` (cập nhật tức thì không cần mở chế độ Sửa, không chạm tới cột `updated_at` hay `items_fts`).
   - Trong `Detail Layout Studio`, cung cấp thêm khối hệ thống `SYSTEM_FAVORITE` để người dùng tùy ý đặt nút Yêu thích vào bất kỳ `Khung` thông tin nào trên thân trang.
2. **Chế độ *"Ưu tiên mục Yêu thích lên đầu"* và Keyset Cursor:**
   - Trên thanh `SortFilterBar` của trang `Collection`, bổ sung công tắc bật/tắt nhanh **"Ưu tiên Yêu thích lên đầu"** (cùng bộ lọc *"Chỉ hiện mục Yêu thích"*).
   - Khi công tắc này bật, truy vấn `ItemService::get_by_collection_cursor` mở rộng bộ khóa sắp xếp thành bộ ba **`(is_favorite DESC, sort_col, id)`**, đảm bảo cuộn vô tận (`Infinite Scroll`) không bao giờ bị trùng hay sót bản ghi.
3. **Màn hình *"Yêu thích toàn Vault"*:**
   - Lối vào đặt trên thanh điều hướng chính của `Vault`, liệt kê toàn bộ `Item` có `is_favorite = 1` từ mọi `Collection` (hỗ trợ lọc nhanh theo từng `Collection`, hiển thị huy hiệu tên `Collection` trên mỗi thẻ/dòng).

---

## 8. Lộ trình Triển khai 3 Đợt

### Đợt 1 — Mở rộng Nhanh Giá trị Cao & Nền tảng Xác thực (Không đổi luồng Media)
- **Database & Backend lõi:** Gộp `decimal` → `number`; thêm `items.is_favorite` + màn hình Yêu thích toàn Vault; thêm `attributes.deleted_at` + mục *"Trường đã xóa"*; xây dựng `AttributeOptions` tĩnh và bộ chuẩn hóa `Property` tại Rust; nâng cấp `ChoiceOption` lưu theo `choice.id`.
- **Các `FieldType` hoàn thiện ở Đợt 1:** `number` (`plain` / `unit` / `currency` / `percent`), `rating`, `counter`, `duration`, `markdown` *(bản văn bản + ảnh ngoài click-to-load)*, `select` *(có `group` trạng thái)*, `multiselect` *(có `allow_create` cho tags)*, `checklist`, `color` *(đơn & bảng màu)*, `email`, `phone`.
- **UI đồng bộ:** Bật `Quick-Interact` cho `checkbox`, `rating`, `counter` trên `Table` và `Detail View` (kèm `checklist` trên `Detail View`).

### Đợt 2 — Thống nhất Nền `Asset` cho Media, Chỉ mục `search_text` & Các Kiểu Cấu trúc
- **Database & Backend lõi:** Bổ sung `items.search_text` và chuyển trigger `items_fts` theo [ADR-0009](../adr/0009-projected-search-text.md); mở rộng `item_assets.attribute_id` theo [ADR-0008](../adr/0008-asset-backed-media-attributes.md) và chuyển `image`, `file` sang nền `Asset` (kèm hỗ trợ dán ảnh `vault://` trong `markdown`).
- **Các `FieldType` hoàn thiện ở Đợt 2:** `image` *(đơn/nhiều)*, `video` *(cục bộ + nhúng click-to-load)*, `audio`, `file` *(đơn/nhiều)*, `timestamps` *(liên kết tua trình phát)*, `date` & `datetime` *(bổ sung `due_indicator` + `completed_by_attribute_id`)*, `date_range`, `number_range`, `location`, `key_value`.

### Đợt 3 — Tính toán Động & Sáng tạo Vector
- **Điều kiện tiên quyết:** Chốt ADR chiến lược chỉ mục hóa `Property` cho Sort/Filter quy mô lớn (mục 2.4).
- **Các `FieldType` hoàn thiện ở Đợt 3:** `formula` *(công thức nội bộ cùng `Item`, kiểm tra chu trình, tính sẵn khi ghi và chạy nền khi sửa biểu thức)* và `sketch` *(khung vẽ vector lưu `.svg` nhúng scene JSON + WebP thumbnail)*.

---

## 9. Danh mục Tạm hoãn & Tách Spec Riêng

Các tính năng dưới đây đã được phân tích trong quá trình thiết kế và chủ động tách khỏi phạm vi đặc tả này để giữ kiến trúc gọn sạch:

| Hạng mục | Lý do tách / tạm hoãn | Hướng xử lý tiếp theo |
| :--- | :--- | :--- |
| **Biểu đồ (`Chart Block`), Đếm phiên (`Pomodoro`), `SYSTEM_FAVORITE`** | Thuộc tầng 4 (`Detail Layout Studio`), không tạo dữ liệu mới trong `items.properties` | Quy định tại Phụ lục của [item-detail-layout-spec.md](./item-detail-layout-spec.md) |
| **Trình đọc Tài liệu Hiện đại (`.pdf`, `.epub`)** | Là trình xem chuyên biệt (`Document Reader`) cho `Asset` kiểu `file` / `ATTACHMENT`, không phải `FieldType` riêng | Viết đặc tả riêng (`document-reader-spec.md`), lưu tiến độ trang đọc và stream qua Rust để không chạm ổ `C:\` |
| **`rollup` (Tổng hợp qua trường `reference`)** | Gây ghi dây chuyền xuyên `Item` khi bản ghi đích thay đổi; cần đi chung với kiến trúc chỉ mục `Property` | Xem xét sau khi hoàn tất `formula` ở Đợt 3 |
| **`code` (Khối mã nguồn chuyên biệt)** | Nhu cầu hiện đã được đáp ứng tốt qua fenced code block của `markdown` và biến thể `Monospace` của `textarea` | Chỉ mở lại nếu phát sinh nhu cầu chạy/kiểm tra snippet riêng |
| **Quy đổi đơn vị đa thang SI trên cùng 1 cột** *(trộn `g` và `kg`)* | Tăng độ phức tạp nhập liệu trong khi 95% bộ sưu tập dùng 1 đơn vị thống nhất cho mỗi cột | Dùng `number` với 1 `unit` cố định ở Đợt 1 |
| **Tác vụ Dịch nhanh (`Translate` UI Action)** | Phụ thuộc quyết định quản lý khóa API (BYOK) hoặc đóng gói mô hình dịch ngoại tuyến | Thiết kế sau dưới dạng tiện ích mở rộng cấp ứng dụng |
