# 🔗 Bảng `item_assets`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service:** `desktop/src-tauri/src/assets/{models,service}.rs`  
> **Migration:** `m20260806_000005_create_assets`

---

## 1. Vai trò

Bảng liên kết (junction table) giữa [`items`](./items.md) và [`assets`](./assets.md), gán ngữ nghĩa vai trò (`role`) và thứ tự hiển thị (`display_order`) cho từng tài nguyên media thuộc một Item.

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `item_id` | `INTEGER` | ✔ | — | FK → `items.id` (`ON DELETE CASCADE`) |
| `asset_id` | `INTEGER` | ✔ | — | FK → `assets.id` (`ON DELETE RESTRICT`) |
| `role` | `TEXT` | ✔ | — | Vai trò của Asset đối với Item (7 giá trị trong `AssetRole`) |
| `display_order` | `INTEGER` | | `NULL` | Thứ tự hiển thị (dùng cho các Plural Roles) |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm liên kết |

---

## 3. Hệ thống 7 Role (`AssetRole`)

| Role | Nhóm | Tối đa / Item | Mô tả |
| --- | --- | :-----------: | --- |
| `COVER` | **Singular** | 1 | Ảnh bìa đại diện chính của Item (Grid/Table/Header) |
| `BACKGROUND` | **Singular** | 1 | Ảnh nền / hero backdrop cho trang chi tiết |
| `LOGO` | **Singular** | 1 | Logo hoặc title treatment riêng của Item |
| `BANNER` | **Singular** | 1 | Banner header / ảnh quảng bá ngang |
| `GALLERY` | **Plural** | Không giới hạn | Bộ sưu tập hình ảnh liên quan |
| `SCREENSHOT` | **Plural** | Không giới hạn | Ảnh chụp màn hình (game, phần mềm...) |
| `ATTACHMENT` | **Plural** | Không giới hạn | Tệp đính kèm tổng quát |

---

## 4. Indexes & Constraints

### Foreign Keys

| Cột | Tham chiếu | `ON DELETE` | Ý nghĩa |
| --- | --- | --- | --- |
| `item_id` | `items(id)` | `CASCADE` | Xoá Item sẽ tự động xoá các dòng liên kết `item_assets` |
| `asset_id` | `assets(id)` | `RESTRICT` | Ngăn xoá trực tiếp `assets` khi vẫn còn `item_assets` tham chiếu |

### Indexes

| Tên index | Định nghĩa | Loại | Mục đích |
| --- | --- | --- | --- |
| `idx_item_assets_item` | `(item_id)` | Index | Lấy toàn bộ Asset của một Item |
| `idx_item_assets_item_role` | `(item_id, role)` | Index | Truy vấn nóng: lấy Cover/Background theo Item (kể cả batch) |
| `idx_item_assets_asset` | `(asset_id)` | Index | Truy vấn ngược: tìm các Item đang dùng một Asset |
| `idx_item_assets_unique` | `(item_id, asset_id)` | `UNIQUE` | Ngăn gắn trùng cùng 1 Asset nhiều lần vào cùng 1 Item |
| `idx_item_assets_singular_cover` | `(item_id) WHERE role = 'COVER'` | Partial `UNIQUE` | Enforce tối đa 1 `COVER` / Item ở tầng DB |
| `idx_item_assets_singular_background` | `(item_id) WHERE role = 'BACKGROUND'` | Partial `UNIQUE` | Enforce tối đa 1 `BACKGROUND` / Item ở tầng DB |
| `idx_item_assets_singular_logo` | `(item_id) WHERE role = 'LOGO'` | Partial `UNIQUE` | Enforce tối đa 1 `LOGO` / Item ở tầng DB |
| `idx_item_assets_singular_banner` | `(item_id) WHERE role = 'BANNER'` | Partial `UNIQUE` | Enforce tối đa 1 `BANNER` / Item ở tầng DB |

---

## 5. Query Patterns & Ghi chú Triển khai (`AssetService`)

* **Batch Cover cho Grid/Table (`get_covers_batch`):** Truy vấn `item_assets WHERE item_id IN (...) AND role = 'COVER'`, sau đó batch-load bảng `assets` theo danh sách `asset_id` — tránh N+1 query.
* **Trang chi tiết Item (`get_assets_for_item`):** Lấy toàn bộ `item_assets` theo `item_id`, sắp xếp theo `(role ASC, display_order ASC)` rồi ghép với `assets`.
* **Thay thế Singular Role (`link_asset` / `set_cover`):** Khi gắn một Singular Role, service xoá liên kết cũ có cùng `(item_id, role)` rồi chèn liên kết mới.
  * *Lưu ý triển khai hiện tại:* Hai thao tác `delete_many` và `insert` đang chạy tuần tự (chưa bọc trong transaction), và `AssetService` chưa kiểm tra `collection_settings.media.media_enabled` hay `allowed_roles` ở tầng backend.
* **Không có `CHECK` constraint cho `role` ở tầng DB:** Danh sách 7 role được định nghĩa qua `AssetRole` ở tầng Rust.

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `items`](./items.md)
* [Bảng `assets`](./assets.md)
* [Bảng `collection_settings`](./collection-settings.md)

---

_Cập nhật: 2026-11-29_
