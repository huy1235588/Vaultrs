# 💾 Tổng quan Database — Vaultrs

> **Mục tiêu:** Mô tả kiến trúc tổng thể tầng cơ sở dữ liệu SQLite của Vaultrs và mục lục tới tài liệu chi tiết của từng bảng.

---

## 📋 Danh sách Bảng

Database SQLite hiện có **6 bảng vật lý** và **1 bảng ảo FTS5**, mỗi bảng được đặc tả chi tiết trong một file riêng:

| Bảng | Loại | Vai trò chính | Tài liệu chi tiết |
| --- | --- | --- | --- |
| `collections` | Table | Metadata bộ sưu tập, cover/icon banner | [collections.md](./collections.md) |
| `collection_settings` | Table | Cấu hình theo Collection (`appearance`, `media`, `behavior` dạng JSON), quan hệ 1–1 | [collection-settings.md](./collection-settings.md) |
| `attributes` | Table | Định nghĩa schema custom field cho từng Collection (13 kiểu dữ liệu) | [attributes.md](./attributes.md) |
| `items` | Table | Bản ghi dữ liệu chính, thuộc tính tuỳ biến lưu dạng JSON `properties` | [items.md](./items.md) |
| `items_fts` | Virtual Table (FTS5) | Chỉ mục tìm kiếm toàn văn external-content, đồng bộ tự động qua trigger | [items-fts.md](./items-fts.md) |
| `assets` | Table | Metadata tài nguyên media (`LOCAL` / `REMOTE`), WebP thumbnail & on-demand cache | [assets.md](./assets.md) |
| `item_assets` | Table | Bảng liên kết `items` ↔ `assets` theo 7 vai trò (Singular & Plural) | [item-assets.md](./item-assets.md) |

---

## 🗺️ Sơ đồ Quan hệ (ERD)

```mermaid
erDiagram
    collections ||--|| collection_settings : "1-1 (CASCADE)"
    collections ||--o{ attributes : "1-N (CASCADE)"
    collections ||--o{ items : "1-N (CASCADE)"
    items ||--|| items_fts : "FTS5 trigger sync"
    items ||--o{ item_assets : "1-N (CASCADE)"
    assets ||--o{ item_assets : "1-N (RESTRICT)"

    collections {
        INTEGER id PK
        TEXT name
        TEXT slug UK
        TEXT icon
        TEXT description
        TEXT cover_path
        TEXT cover_gradient
        INTEGER cover_position_x
        INTEGER cover_position_y
        INTEGER cover_zoom
        INTEGER icon_position_x
        INTEGER icon_position_y
        INTEGER created_at
        INTEGER updated_at
    }

    collection_settings {
        INTEGER id PK
        INTEGER collection_id FK
        TEXT appearance
        TEXT media
        TEXT behavior
        INTEGER created_at
        INTEGER updated_at
    }

    attributes {
        INTEGER id PK
        INTEGER collection_id FK
        TEXT name
        TEXT key
        TEXT type
        TEXT options
        INTEGER display_order
        INTEGER required
        INTEGER searchable
        INTEGER created_at
    }

    items {
        INTEGER id PK
        INTEGER collection_id FK
        TEXT title
        INTEGER created_at
        INTEGER updated_at
        TEXT properties
    }

    items_fts {
        TEXT title
        TEXT properties
    }

    assets {
        INTEGER id PK
        TEXT source_type
        TEXT source_url
        TEXT media_type
        TEXT mime_type
        TEXT original_filename
        TEXT relative_path
        TEXT local_cache_path
        TEXT thumbnail_path
        BIGINT file_size_bytes
        INTEGER width
        INTEGER height
        TEXT checksum
        TEXT state
        TEXT error_message
        TEXT metadata
        INTEGER created_at
        INTEGER updated_at
    }

    item_assets {
        INTEGER id PK
        INTEGER item_id FK
        INTEGER asset_id FK
        TEXT role
        INTEGER display_order
        INTEGER created_at
    }
```

---

## ⚙️ Cấu hình Kết nối SQLite

Khởi tạo trong `desktop/src-tauri/src/db/connection.rs` qua SeaORM + SQLx:

| Tham số | Giá trị | Mục đích |
| --- | --- | --- |
| Connection pool | `min = 1`, `max = 5`, `connect_timeout = 8s`, `idle_timeout = 300s` | Tối ưu cho desktop app local |
| `PRAGMA journal_mode` | `WAL` | Cho phép đọc song song khi ghi |
| `PRAGMA synchronous` | `NORMAL` | Cân bằng hiệu năng ghi và độ an toàn trong WAL mode |
| `PRAGMA foreign_keys` | `ON` | Enforce ràng buộc khoá ngoại và `ON DELETE` |
| `PRAGMA busy_timeout` | `5000` (5s) | Tránh lỗi `SQLITE_BUSY` khi truy cập đồng thời |
| `PRAGMA cache_size` | `-20000` (20 MB) | Tăng tốc đọc index và bảng lớn |
| `PRAGMA temp_store` | `MEMORY` | Lưu bảng tạm/sort trên RAM |

> **Quy ước timestamp:** Toàn bộ cột `created_at` và `updated_at` trên mọi bảng dùng kiểu `INTEGER` (Unix timestamp tính bằng giây, mặc định `(strftime('%s', 'now'))`).

---

## 🧭 Nguyên tắc Thiết kế

1. **Dynamic Schema (EAV lai JSON):** `attributes` định nghĩa schema trường tuỳ chỉnh theo Collection, còn giá trị được lưu trong cột JSON `items.properties` — đọc 1 Item chỉ cần 1 dòng, không JOIN nhiều bảng giá trị.
2. **Local-first & Portable:** Database và thư mục media `vault-storage/` nằm cùng trong thư mục Vault do người dùng chọn; mọi đường dẫn media cục bộ lưu trong DB đều là đường dẫn tương đối. URL bên ngoài (`http://`, `https://`) được lưu nguyên văn, không tự ý tải về đĩa.
3. **Tách biệt vòng đời:** Settings tách sang `collection_settings` (JSON nhóm theo chức năng); liên kết Item ↔ Asset tách sang `item_assets` để hỗ trợ 7 vai trò (4 Singular + 3 Plural).
4. **Hiệu năng ở quy mô lớn:** Dùng Keyset Cursor Pagination `(sort_col, id)` cho Infinite Scroll, external-content FTS5 cho tìm kiếm toàn văn, và WebP thumbnail nhẹ cho Grid/Table/Reference Picker.

---

## 🔄 Lịch sử Migrations

Đăng ký tại `desktop/src-tauri/src/db/migrations/mod.rs`:

| # | Migration | Nội dung |
| --- | --- | --- |
| 1 | `m20260716_000001_create_collections` | Tạo bảng `collections`, index `slug`, trigger `updated_at` |
| 2 | `m20260716_000002_create_attributes` | Tạo bảng `attributes`, unique `(collection_id, key)`, index `collection_id` |
| 3 | `m20260716_000003_create_items` | Tạo bảng `items`, indexes hiệu năng, trigger `updated_at`, bảng ảo `items_fts` và 3 trigger đồng bộ FTS5 |
| 4 | `m20260806_000004_create_collection_settings` | Tạo bảng `collection_settings`, unique `collection_id`, trigger `updated_at`, trigger `auto_create_collection_settings`, backfill cho collection cũ |
| 5 | `m20260806_000005_create_assets` | Tạo bảng `assets` và `item_assets`, indexes, 4 partial unique indexes cho Singular Roles, trigger `updated_at` |
| 6 | `m20260919_000006_drop_asset_preview_path` | Xoá cột `preview_path` khỏi bảng `assets` (ADR-0007) |
| 7 | `m20261127_000007_add_collection_cover_fields` | Thêm `cover_path`, `cover_gradient`, `cover_position_y` vào `collections` |
| 8 | `m20261127_000008_add_cover_focal_and_icon_position` | Thêm `cover_position_x`, `cover_zoom`, `icon_position_x`, `icon_position_y` vào `collections` |

---

## 🔗 Tài liệu Liên quan

* [ADR-0001: Embedded SQLite WAL](../adr/0001-embedded-sqlite-wal-tauri-v2.md)
* [ADR-0002: Hybrid EAV + JSON Properties](../adr/0002-hybrid-eav-json-properties-storage.md)
* [ADR-0003: Keyset Cursor Pagination](../adr/0003-keyset-cursor-pagination-at-scale.md)
* [ADR-0004: Trigger-Synchronized FTS5 Search](../adr/0004-trigger-synchronized-fts5-search.md)
* [ADR-0005: Co-Located Asset Storage](../adr/0005-co-located-asset-storage-relative-to-db.md)
* [ADR-0007: Asset Storage & Derivative Strategy](../adr/0007-asset-storage-and-derivative-strategy.md)

---

_Cập nhật: 2026-11-29_
