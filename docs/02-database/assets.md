# 🖼️ Bảng `assets`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service / Storage:** `desktop/src-tauri/src/assets/{models,service,storage,thumbnail}.rs`  
> **Migrations:** `m20260806_000005_create_assets`, `m20260919_000006_drop_asset_preview_path`

---

## 1. Vai trò

Lưu trữ metadata cho mọi tài nguyên media của Item theo kiến trúc **dual-source**:

* **`LOCAL`**: tệp cục bộ được copy vào `vault-storage/originals/`.
* **`REMOTE`**: tham chiếu URL bên ngoài (`source_url`), tự động sinh WebP thumbnail nhẹ (fail-open) và hỗ trợ tải bản cache full-resolution theo yêu cầu (`on-demand`).

> Theo [ADR-0007](../adr/0007-asset-storage-and-derivative-strategy.md), cột `preview_path` đã bị xoá để giảm dung lượng đĩa — màn hình chi tiết đọc trực tiếp từ `relative_path`, `local_cache_path` hoặc `source_url`.

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `source_type` | `TEXT` | ✔ | `'LOCAL'` | `LOCAL` \| `REMOTE` |
| `source_url` | `TEXT` | | `NULL` | URL gốc (bắt buộc về mặt nghiệp vụ khi `REMOTE`) |
| `media_type` | `TEXT` | ✔ | `'IMAGE'` | Phân loại nội dung (hiện tại là `IMAGE`) |
| `mime_type` | `TEXT` | ✔ | — | MIME type (ví dụ `image/jpeg`, `image/png`, `image/webp`) |
| `original_filename` | `TEXT` | ✔ | — | Tên tệp gốc phục vụ hiển thị |
| `relative_path` | `TEXT` | | `NULL` | Đường dẫn tương đối tới tệp gốc `LOCAL` (ví dụ `originals/{uuid}.jpg`) |
| `local_cache_path` | `TEXT` | | `NULL` | Đường dẫn tương đối tới bản cache full-res của Asset `REMOTE` (ví dụ `cache/{uuid}.jpg`) |
| `thumbnail_path` | `TEXT` | | `NULL` | Đường dẫn tương đối tới bản WebP thumbnail (ví dụ `thumbnails/{uuid}_thumb.webp`) |
| `file_size_bytes` | `BIGINT` | | `NULL` | Dung lượng tệp (bytes) |
| `width` | `INTEGER` | | `NULL` | Chiều rộng ảnh gốc (px) |
| `height` | `INTEGER` | | `NULL` | Chiều cao ảnh gốc (px) |
| `checksum` | `TEXT` | | `NULL` | SHA-256 hex digest của nội dung tệp (`LOCAL` hoặc `REMOTE` đã cache) |
| `state` | `TEXT` | ✔ | `'PROCESSING'` | `PROCESSING` \| `READY` \| `CACHED` \| `ERROR` \| `MISSING` \| `DELETED` |
| `error_message` | `TEXT` | | `NULL` | Thông báo lỗi khi `state = ERROR` |
| `metadata` | `TEXT` | | `NULL` | JSON mở rộng cho metadata phụ trợ |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |
| `updated_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây), tự động cập nhật qua trigger |

---

## 3. Indexes & Triggers

| Loại | Tên | Định nghĩa | Mục đích |
| --- | --- | --- | --- |
| Index | `idx_assets_source_state` | `(source_type, state)` | Quét Asset theo nguồn và trạng thái |
| Index | `idx_assets_checksum` | `(checksum)` | Tra cứu/đối chiếu theo SHA-256 checksum |
| Trigger | `update_assets_updated_at` | `AFTER UPDATE ON assets` | Cập nhật `updated_at = strftime('%s', 'now')` |

> **Lưu ý:** Không có `CHECK` constraint ở tầng SQLite cho `source_type`, `state` hay ràng buộc phụ thuộc giữa các cột; toàn bộ giá trị được kiểm soát qua Rust enum (`SourceType`, `AssetState`) ở tầng Service.

---

## 4. Cấu trúc Thư mục `vault-storage/`

Quản lý bởi `VaultStorage` (`desktop/src-tauri/src/assets/storage.rs`). Mọi đường dẫn lưu trong DB đều tương đối so với `<vault_root>/vault-storage/`:

```text
<vault_root>/
└── vault-storage/
    ├── originals/        # File gốc của Asset LOCAL: {uuid}.{ext}
    ├── thumbnails/       # WebP thumbnail cho cả LOCAL & REMOTE: {uuid}_thumb.webp
    ├── cache/            # Bản cache full-res on-demand cho Asset REMOTE: {uuid}.{ext}
    └── collections/      # Ảnh cover/icon cục bộ của bảng collections: {uuid}.{ext}
```

---

## 5. Vòng đời Trạng thái & Luồng Xử lý Thực tế

### Asset `LOCAL` (`AssetService::create_local`)

1. Copy file vào `originals/{uuid}.{ext}`, tính `file_size_bytes` và `checksum` (SHA-256).
2. Chèn bản ghi `assets` với `state = PROCESSING`.
3. Nếu là định dạng ảnh hỗ trợ, sinh WebP thumbnail vào `thumbnails/{uuid}_thumb.webp` (đồng bộ):
   * Thành công → cập nhật `thumbnail_path`, `width`, `height`, `state = READY`.
   * Thất bại → cập nhật `state = ERROR`, ghi `error_message`.
   * Định dạng không phải ảnh → chuyển thẳng `state = READY` (không có thumbnail).
4. Tạo liên kết trong [`item_assets`](./item-assets.md).

### Asset `REMOTE` (`AssetService::create_remote`, `cache_remote_asset`, `evict_cache`)

```mermaid
stateDiagram-v2
    [*] --> READY : "create_remote (lưu source_url)"
    READY --> READY : "try_generate_remote_thumbnail (WebP, fail-open)"
    READY --> CACHED : "cache_remote_asset (tải full-res vào cache/)"
    CACHED --> READY : "evict_cache (xoá file cache, giữ source_url)"
```

* **`create_remote`:** Tạo bản ghi thẳng ở `state = READY` với `source_url`, tạo liên kết `item_assets`, sau đó thử tải ảnh để sinh WebP thumbnail (fail-open — nếu mạng lỗi vẫn giữ `READY` và render fallback từ `source_url`).
* **`backfill_remote_thumbnails`:** Quét các Asset `REMOTE` có `source_url IS NOT NULL` và `thumbnail_path IS NULL` để sinh bù thumbnail.
* **`cache_remote_asset`:** Tải bản full-resolution vào `cache/{uuid}.{ext}`, tính `checksum`/`file_size_bytes`, sinh thumbnail nếu thiếu, và chuyển `state = CACHED`.
* **`evict_cache`:** Xoá file ở `local_cache_path`, đặt `local_cache_path = NULL`, chuyển về `state = READY`.

### Xoá Asset (`AssetService::delete`)

* Hiện tại thực hiện **hard-delete** ngay lập tức: xoá mọi liên kết `item_assets` trỏ tới `asset_id`, xoá các file vật lý (`relative_path`, `thumbnail_path`, `local_cache_path`), và xoá hẳn bản ghi khỏi bảng `assets`.
* Chưa triển khai tiến trình nền Garbage Collection theo trạng thái `DELETED` (khi gọi `AssetService::unlink`, chỉ xoá dòng `item_assets` mà giữ nguyên bản ghi `assets`).

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `item_assets`](./item-assets.md)
* [ADR-0005: Co-Located Asset Storage](../adr/0005-co-located-asset-storage-relative-to-db.md)
* [ADR-0007: Asset Storage & Derivative Strategy](../adr/0007-asset-storage-and-derivative-strategy.md)

---

_Cập nhật: 2026-11-29_
