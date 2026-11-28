# ⚙️ Bảng `collection_settings`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service:** `desktop/src-tauri/src/collection_settings/{models,service}.rs`  
> **Migration:** `m20260806_000004_create_collection_settings`

---

## 1. Vai trò

Lưu trữ cấu hình riêng cho từng Collection theo quan hệ **1–1** với [`collections`](./collections.md). Các thiết lập được chia thành **3 cột JSON** (`appearance`, `media`, `behavior`) để dễ bổ sung trường mới mà không cần ALTER TABLE migration.

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định (SQL) | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `collection_id` | `INTEGER` | ✔ | — | FK → `collections.id` (`ON DELETE CASCADE`), **UNIQUE** |
| `appearance` | `TEXT` | ✔ | `DEFAULT_APPEARANCE` | JSON — thiết lập giao diện hiển thị |
| `media` | `TEXT` | ✔ | `DEFAULT_MEDIA` | JSON — thiết lập media, cover, default cover, role |
| `behavior` | `TEXT` | ✔ | `DEFAULT_BEHAVIOR` | JSON — thiết lập sắp xếp mặc định |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |
| `updated_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây), tự động cập nhật qua trigger |

---

## 3. Indexes & Triggers

| Loại | Tên | Chi tiết |
| --- | --- | --- |
| Unique Index | `idx_collection_settings_collection` | `UNIQUE(collection_id)` — đảm bảo quan hệ 1–1 và tra cứu nhanh theo Collection |
| Trigger | `update_collection_settings_updated_at` | `AFTER UPDATE ON collection_settings` → cập nhật `updated_at = strftime('%s', 'now')` |
| Trigger | `auto_create_collection_settings` | `AFTER INSERT ON collections` → tự động tạo bản ghi `collection_settings` mặc định |

---

## 4. Cấu trúc 3 Nhóm JSON

### 4.1 `appearance` (`AppearanceSettings`)

```json
{
    "default_view_mode": "TABLE",
    "card_size": "MEDIUM",
    "show_title_on_card": true,
    "card_aspect_ratio": "poster"
}
```

| Trường | Kiểu | Mặc định (Rust) | Giá trị hợp lệ / Ghi chú |
| --- | --- | --- | --- |
| `default_view_mode` | `string` | `"TABLE"` | `"GRID"` \| `"TABLE"`. Giá trị `"LIST"` cũ (kể cả trong `DEFAULT_APPEARANCE` của migration) tự động ánh xạ sang `"TABLE"` khi deserialize |
| `card_size` | `string` | `"MEDIUM"` | `"SMALL"` \| `"MEDIUM"` \| `"LARGE"` |
| `show_title_on_card` | `boolean` | `true` | Hiển thị tiêu đề Item trên card trong Grid View |
| `card_aspect_ratio` | `string` | `"poster"` | Tỉ lệ khung card (ví dụ: `"poster"`, `"video"`, `"square"`, ...) |

### 4.2 `media` (`MediaSettings`)

```json
{
    "media_enabled": true,
    "cover_enabled": true,
    "default_cover_mode": "SYSTEM",
    "default_cover_asset_id": null,
    "allowed_roles": ["COVER", "GALLERY", "SCREENSHOT", "ATTACHMENT"]
}
```

| Trường | Kiểu | Mặc định (SQL / Rust) | Mô tả |
| --- | --- | --- | --- |
| `media_enabled` | `boolean` | SQL: `false` / Rust: `true` | Bật/tắt tính năng Media cho Collection |
| `cover_enabled` | `boolean` | `true` | Cho phép hiển thị ảnh bìa (Cover) trong Grid/Table |
| `default_cover_mode` | `string` | `"SYSTEM"` | `"SYSTEM"` (ảnh mặc định hệ thống) \| `"CUSTOM"` (Asset cụ thể) \| `"NONE"` (không hiển thị) |
| `default_cover_asset_id` | `integer?` | `null` | Tham chiếu logic tới `assets.id` khi `default_cover_mode = "CUSTOM"` (không phải FK ở tầng DB) |
| `allowed_roles` | `string[]` | `["COVER", "GALLERY", "SCREENSHOT", "ATTACHMENT"]` | Danh sách role được phép sử dụng trong Collection |

> **Lưu ý về giá trị mặc định thực tế:**  
> Migration `m20260806_000004` đặt `DEFAULT_MEDIA` với `media_enabled: false`, nhưng `MediaSettings::default()` trong Rust đặt `media_enabled: true` và `CollectionService::create` luôn ghi đè `media_enabled = true`, `cover_enabled = true` cho mọi Collection mới tạo (cả `GRID` và `TABLE`).

### 4.3 `behavior` (`BehaviorSettings`)

```json
{
    "default_sort_field": "created_at",
    "default_sort_order": "DESC"
}
```

| Trường | Kiểu | Mặc định | Giá trị hợp lệ |
| --- | --- | --- | --- |
| `default_sort_field` | `string` | `"created_at"` | `"created_at"` \| `"updated_at"` \| `"title"` |
| `default_sort_order` | `string` | `"DESC"` | `"ASC"` \| `"DESC"` |

---

## 5. Cơ chế Default Cover Fallback

Khi hiển thị Cover cho một Item, ứng dụng fallback theo thứ tự (không tạo dòng `item_assets` mặc định cho từng Item):

```mermaid
flowchart TD
    START["Render Cover cho Item"] --> CHECK_MEDIA{"media_enabled = true?"}
    CHECK_MEDIA -->|Không| NO_COVER["Không hiển thị Cover"]
    CHECK_MEDIA -->|Có| CHECK_COVER{"cover_enabled = true?"}
    CHECK_COVER -->|Không| NO_COVER
    CHECK_COVER -->|Có| HAS_ITEM_COVER{"Item có ItemAsset role = COVER?"}
    HAS_ITEM_COVER -->|Có| USE_ITEM["Dùng Asset của Item"]
    HAS_ITEM_COVER -->|Không| MODE{"default_cover_mode?"}
    MODE -->|SYSTEM| USE_SYS["Dùng ảnh mặc định hệ thống"]
    MODE -->|CUSTOM| USE_CUSTOM["Dùng Asset #default_cover_asset_id"]
    MODE -->|NONE| NO_COVER
```

---

## 6. Forward Compatibility & Ghi chú Triển khai

* **Forward compatibility:** Mọi trường trong `AppearanceSettings`, `MediaSettings`, `BehaviorSettings` đều có `#[serde(default = "...")]`. Khi đọc JSON cũ thiếu trường mới (ví dụ `card_aspect_ratio`), serde tự động điền giá trị mặc định mà không cần chạy migration.
* **Fallback khi thiếu bản ghi:** `CollectionSettingsService::get_by_collection` và `update` tự gọi `ensure_exists` nếu một Collection chưa có dòng `collection_settings`.
* **Chưa triển khai in-memory cache ở backend:** `CollectionSettingsService` hiện đọc trực tiếp từ SQLite mỗi lần gọi (chưa có tầng cache in-memory trong Rust).

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `collections`](./collections.md)
* [Bảng `item_assets`](./item-assets.md)

---

_Cập nhật: 2026-11-29_
