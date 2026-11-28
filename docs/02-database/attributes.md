# 🏷️ Bảng `attributes`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service:** `desktop/src-tauri/src/custom_fields/{models,service}.rs`  
> **Migration:** `m20260716_000002_create_attributes`

---

## 1. Vai trò

Định nghĩa schema cho các trường dữ liệu tuỳ chỉnh (custom fields) của mỗi Collection. Mỗi dòng trong `attributes` mô tả tên hiển thị, khoá JSON (`key`), kiểu dữ liệu (`type`) và cấu hình hiển thị tương ứng với một cặp key-value bên trong cột JSON [`items.properties`](./items.md).

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `collection_id` | `INTEGER` | ✔ | — | FK → `collections.id` (`ON DELETE CASCADE`) |
| `name` | `TEXT` | ✔ | — | Tên hiển thị trên UI |
| `key` | `TEXT` | ✔ | — | Tên khoá trong JSON `items.properties`, **UNIQUE trong phạm vi 1 Collection** |
| `type` | `TEXT` | ✔ | — | Kiểu dữ liệu trường (13 giá trị trong `FieldType`) |
| `options` | `TEXT` | | `NULL` | JSON cấu hình bổ sung (danh sách lựa chọn cho `select`/`multiselect`, hoặc cấu hình target collection cho `reference`) |
| `display_order` | `INTEGER` | | `0` | Thứ tự hiển thị trên UI |
| `required` | `INTEGER` | | `0` | Cờ bắt buộc nhập (`0` = false, `1` = true) |
| `searchable` | `INTEGER` | | `0` | Cờ đánh dấu tìm kiếm (`0` = false, `1` = true) |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |

---

## 3. Danh sách Kiểu Dữ liệu (`FieldType`)

Định nghĩa tại `desktop/src-tauri/src/custom_fields/models.rs`:

| `type` | Nhóm | Lưu trong `items.properties` | Ghi chú |
| --- | --- | --- | --- |
| `text` | Văn bản ngắn | `string` | Text input |
| `textarea` | Văn bản dài | `string` | Text area |
| `number` | Số nguyên | `number` | Number input |
| `decimal` | Số thực | `number` | Number input (thập phân) |
| `date` | Ngày | `string` | ISO date |
| `datetime` | Ngày giờ | `string` | ISO datetime |
| `select` | Chọn đơn | `string` | Giá trị thuộc danh sách `options` |
| `multiselect` | Chọn nhiều | `string[]` | Mảng giá trị thuộc danh sách `options` |
| `checkbox` | Boolean | `boolean` | Checkbox |
| `url` | Liên kết | `string` | URL input |
| `image` | Hình ảnh | `string` | Đường dẫn/URL ảnh |
| `file` | Tệp tin | `string` | Đường dẫn tệp |
| `reference` | Liên kết chéo | `number` hoặc `number[]` | ID của các `items` ở Collection đích; được giải mã qua `RelationService` (`relations/`) |

---

## 4. Indexes & Constraints

| Loại | Tên | Cột | Mục đích |
| --- | --- | --- | --- |
| Foreign Key | — | `collection_id` → `collections(id)` | `ON DELETE CASCADE` — xoá Collection kéo theo xoá toàn bộ Attributes |
| Unique Index | `idx_attributes_collection_key` | `(collection_id, key)` | Một Collection không thể có hai trường trùng khoá JSON |
| Index | `idx_attributes_collection` | `collection_id` | Lấy danh sách định nghĩa trường khi mở Collection / render form |

---

## 5. Ghi chú Triển khai Hiện tại

* **Cột `searchable` và FTS5:** Hiện tại trigger đồng bộ [`items_fts`](./items-fts.md) đẩy toàn bộ chuỗi JSON `items.properties` vào chỉ mục FTS5, **chưa lọc** riêng theo cờ `attributes.searchable = 1`.
* **Liên kết chéo (`reference`):** Không có bảng junction riêng; ID tham chiếu lưu trực tiếp trong `items.properties[key]`. `RelationService` hỗ trợ giải mã cả dạng mảng ID (`[1, 2]`) lẫn ID đơn lẻ (`1`) và truy vấn ngược (`back-references`).

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `collections`](./collections.md)
* [Bảng `items`](./items.md)
* [Bảng ảo `items_fts`](./items-fts.md)

---

_Cập nhật: 2026-11-29_
