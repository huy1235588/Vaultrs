# 📂 Bảng `collections`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service:** `desktop/src-tauri/src/collections/{models,service}.rs`  
> **Migrations:** `m20260716_000001`, `m20261127_000007`, `m20261127_000008`

---

## 1. Vai trò

Lưu trữ metadata định danh và cấu hình ảnh bìa/icon của từng bộ sưu tập (Movies, Books, Games, Notes...). Đây là thực thể gốc phân cấp của toàn bộ database; các thiết lập hiển thị/media/hành vi được tách sang bảng [`collection_settings`](./collection-settings.md).

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `name` | `TEXT` | ✔ | — | Tên hiển thị của bộ sưu tập |
| `slug` | `TEXT` | ✔ | — | Định danh URL-friendly, **UNIQUE** toàn hệ thống |
| `icon` | `TEXT` | | `NULL` | Emoji, URL ảnh bên ngoài, hoặc đường dẫn tương đối trong `vault-storage/collections/` |
| `description` | `TEXT` | | `NULL` | Mô tả ngắn về bộ sưu tập |
| `cover_path` | `TEXT` | | `NULL` | Ảnh cover banner của Collection (URL nguyên văn hoặc đường dẫn tương đối trong `vault-storage/collections/`) |
| `cover_gradient` | `TEXT` | | `NULL` | Tên preset gradient nền khi không dùng ảnh cover |
| `cover_position_x` | `INTEGER` | | `NULL` | Toạ độ focal ngang của cover (`0`–`100`, service mặc định `50`) |
| `cover_position_y` | `INTEGER` | | `NULL` | Toạ độ focal dọc của cover (`0`–`100`, service mặc định `50`) |
| `cover_zoom` | `INTEGER` | | `NULL` | Mức zoom ảnh cover theo % (`100`–`200`, service mặc định `100`) |
| `icon_position_x` | `INTEGER` | | `NULL` | Toạ độ focal ngang của icon (`0`–`100`, service mặc định `50`) |
| `icon_position_y` | `INTEGER` | | `NULL` | Toạ độ focal dọc của icon (`0`–`100`, service mặc định `50`) |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |
| `updated_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây), tự động cập nhật qua trigger |

---

## 3. Quan hệ

| Bảng đích | Quan hệ | Hành vi khi xoá `collections` |
| --- | --- | --- |
| [`collection_settings`](./collection-settings.md) | `1 - 1` | `ON DELETE CASCADE` |
| [`attributes`](./attributes.md) | `1 - N` | `ON DELETE CASCADE` |
| [`items`](./items.md) | `1 - N` | `ON DELETE CASCADE` (kéo theo xoá `item_assets` và sync `items_fts`) |

---

## 4. Indexes & Triggers

### Indexes

| Tên index | Cột | Loại | Mục đích |
| --- | --- | --- | --- |
| *(auto unique)* | `slug` | `UNIQUE` | Đảm bảo không trùng slug |
| `idx_collections_slug` | `slug` | Index thường | Tra cứu nhanh theo slug |

### Triggers

| Tên trigger | Sự kiện | Hành vi |
| --- | --- | --- |
| `update_collections_updated_at` | `AFTER UPDATE ON collections` | Tự động cập nhật `updated_at = strftime('%s', 'now')` |
| `auto_create_collection_settings` | `AFTER INSERT ON collections` | Tự động chèn 1 dòng mặc định vào `collection_settings` cho `NEW.id` |

---

## 5. Quy tắc ở Tầng Service (`CollectionService`)

* **Tạo `slug` tự động:** Nếu `slug` không được truyền vào `CreateCollectionDto`, service tự sinh từ `name` (lowercase, thay ký tự đặc biệt bằng `-`).
* **Chuẩn hoá chuỗi tuỳ chọn:** `icon`, `description`, `cover_path`, `cover_gradient` được trim khoảng trắng; chuỗi rỗng (`""` hoặc chỉ chứa khoảng trắng) được chuyển thành `NULL` (dùng để xoá cover/icon khi update).
* **Giới hạn phạm vi (Clamp):**
  * `cover_position_x`, `cover_position_y`, `icon_position_x`, `icon_position_y` bị clamp trong `[0, 100]` (mặc định `50` khi tạo mới).
  * `cover_zoom` bị clamp trong `[100, 200]` (mặc định `100` khi tạo mới).
* **Khởi tạo `collection_settings` khi tạo mới:** Sau khi `INSERT` vào `collections` (trigger tạo dòng settings mặc định), `CollectionService::create` gọi `CollectionSettingsService::update` để áp dụng `default_view_mode`, `card_aspect_ratio`, đồng thời đặt `media_enabled = true` và `cover_enabled = true`.
* **Lưu trữ ảnh cover/icon cục bộ:** File ảnh cục bộ hoặc ảnh dán từ clipboard được `VaultStorage::save_collection_media` lưu vào `vault-storage/collections/{uuid}.{ext}` (tối đa 20 MB); URL bên ngoài (`http://`, `https://`) được lưu nguyên văn vào `cover_path` / `icon`.

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `collection_settings`](./collection-settings.md)
* [Bảng `attributes`](./attributes.md)
* [Bảng `items`](./items.md)

---

_Cập nhật: 2026-11-29_
