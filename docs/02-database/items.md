# 📝 Bảng `items`

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Entity / Service:** `desktop/src-tauri/src/items/{models,service}.rs`  
> **Migration:** `m20260716_000003_create_items`

---

## 1. Vai trò

Bảng dữ liệu trung tâm lưu trữ các bản ghi trong từng Collection (thiết kế hướng tới quy mô 10.000.000+ bản ghi). Các trường tuỳ biến theo từng Collection được gom vào cột JSON `properties` để giữ bảng gọn nhẹ và đọc 1 Item chỉ trong 1 truy vấn.

---

## 2. Cấu trúc Cột

| Cột | Kiểu SQLite | Bắt buộc | Mặc định | Mô tả |
| --- | --- | :------: | --- | --- |
| `id` | `INTEGER` | ✔ | `AUTOINCREMENT` | Khoá chính tự tăng |
| `collection_id` | `INTEGER` | ✔ | — | FK → `collections.id` (`ON DELETE CASCADE`) |
| `title` | `TEXT` | ✔ | — | Tiêu đề Item, có index không phân biệt hoa/thường |
| `created_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây) thời điểm tạo |
| `updated_at` | `INTEGER` | ✔ | `strftime('%s', 'now')` | Unix timestamp (giây), tự động cập nhật qua trigger |
| `properties` | `TEXT` | ✔ | `'{}'` | JSON chứa giá trị các custom field, khớp với [`attributes.key`](./attributes.md) |

**Ví dụ cột `properties`:**

```json
{
    "director": "Christopher Nolan",
    "rating": 8.8,
    "release_year": 2010,
    "genre": ["Sci-Fi", "Thriller"],
    "related_books": [12, 45]
}
```

> Media (Cover, Background, Gallery, Attachment...) **không** lưu trong `properties` mà quản lý riêng qua [`item_assets`](./item-assets.md) và [`assets`](./assets.md).

---

## 3. Quan hệ

| Bảng liên quan | Quan hệ | Ghi chú |
| --- | --- | --- |
| [`collections`](./collections.md) | `N - 1` | `ON DELETE CASCADE` |
| [`item_assets`](./item-assets.md) | `1 - N` | Xoá Item kéo theo xoá liên kết `item_assets` (`ON DELETE CASCADE`) |
| [`items_fts`](./items-fts.md) | `1 - 1` (đồng bộ) | 3 trigger tự động đồng bộ `INSERT`, `UPDATE`, `DELETE` |

---

## 4. Indexes & Triggers

### Indexes

| Tên index | Định nghĩa | Mục đích |
| --- | --- | --- |
| `idx_items_collection` | `(collection_id)` | Lọc Item theo Collection |
| `idx_items_created_at` | `(created_at)` | Sắp xếp theo thời gian tạo |
| `idx_items_updated_at` | `(updated_at)` | Sắp xếp theo thời gian cập nhật |
| `idx_items_collection_created` | `(collection_id, created_at)` | Truy vấn tổ hợp phổ biến nhất: lấy Item mới nhất theo Collection |
| `idx_items_title` | `(title COLLATE NOCASE)` | Sắp xếp và tìm kiếm theo tiêu đề không phân biệt hoa/thường |

### Triggers

| Tên trigger | Sự kiện | Hành vi |
| --- | --- | --- |
| `update_items_updated_at` | `AFTER UPDATE ON items` | Cập nhật `updated_at = strftime('%s', 'now')` |
| `items_fts_insert` | `AFTER INSERT ON items` | Đồng bộ bản ghi mới sang [`items_fts`](./items-fts.md) |
| `items_fts_delete` | `AFTER DELETE ON items` | Xoá bản ghi tương ứng khỏi [`items_fts`](./items-fts.md) |
| `items_fts_update` | `AFTER UPDATE ON items` | Xoá entry cũ và chèn entry mới vào [`items_fts`](./items-fts.md) |

---

## 5. Chiến lược Phân trang (`ItemService`)

`ItemService` hỗ trợ 2 cơ chế:

1. **Keyset Cursor Pagination (`get_by_collection_cursor`)** — dùng cho Infinite Scroll:
   * Sắp xếp động theo `created_at` (mặc định), `updated_at`, hoặc `title` (`ASC` / `DESC`), kết hợp `id` làm tie-breaker `(sort_col, id)`.
   * Hỗ trợ lọc tiêu đề `filter_title` (case-insensitive `LIKE`).
   * `limit` mặc định `50`, tối đa `200`.
2. **Offset Pagination (`get_by_collection`)** — phân trang theo số trang (`page`, `page_size` mặc định `50`, tối đa `200`).

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `attributes`](./attributes.md)
* [Bảng ảo `items_fts`](./items-fts.md)
* [Bảng `item_assets`](./item-assets.md)
* [ADR-0002: Hybrid EAV + JSON Properties](../adr/0002-hybrid-eav-json-properties-storage.md)
* [ADR-0003: Keyset Cursor Pagination](../adr/0003-keyset-cursor-pagination-at-scale.md)

---

_Cập nhật: 2026-11-29_
