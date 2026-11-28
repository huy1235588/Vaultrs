# 🔍 Bảng ảo `items_fts` (FTS5)

> **Tài liệu tổng quan:** [Tổng quan Database](./overview.md)  
> **Service:** `desktop/src-tauri/src/search/service.rs`  
> **Migration:** `m20260716_000003_create_items`

---

## 1. Vai trò

Bảng ảo SQLite **FTS5** (Full-Text Search 5) dạng **external content** (`content='items'`, `content_rowid='id'`), cung cấp tìm kiếm toàn văn tốc độ cao kèm relevance ranking (`rank`) mà không nhân đôi dữ liệu văn bản của bảng [`items`](./items.md).

---

## 2. Cấu trúc Bảng ảo

| Cột FTS5 | Nguồn dữ liệu | Mô tả |
| --- | --- | --- |
| `rowid` | `items.id` | Khoá ánh xạ 1–1 về bản ghi gốc trong `items` |
| `title` | `items.title` | Tiêu đề Item |
| `properties` | `items.properties` | Toàn bộ chuỗi JSON `properties` của Item |

---

## 3. Đồng bộ Tự động qua Triggers

Ba trigger trên bảng `items` giữ `items_fts` luôn nhất quán ở tầng database:

| Trigger | Sự kiện | Hành vi |
| --- | --- | --- |
| `items_fts_insert` | `AFTER INSERT ON items` | Chèn `(NEW.id, NEW.title, NEW.properties)` vào `items_fts` |
| `items_fts_delete` | `AFTER DELETE ON items` | Ghi lệnh `'delete'` cho `(OLD.id, OLD.title, OLD.properties)` vào `items_fts` |
| `items_fts_update` | `AFTER UPDATE ON items` | Ghi lệnh `'delete'` cho bản ghi `OLD`, sau đó chèn bản ghi `NEW` |

---

## 4. Hành vi Truy vấn (`SearchService`)

* **Tự động thêm prefix wildcard (`*`):** Nếu chuỗi tìm kiếm không chứa toán tử FTS5 (`"`, `*`, `OR`, `AND`, `NOT`, `NEAR`), service tách từng từ và gắn hậu tố `*` (ví dụ `"dark kn"` → `"dark* kn*"`) để hỗ trợ tìm kiếm tức thời khi đang gõ.
* **Lọc theo Collection:** Hỗ trợ tuỳ chọn `collection_id` bằng cách `JOIN items ON items.id = items_fts.rowid` và lọc `items.collection_id = ?2`.
* **Sắp xếp & Giới hạn:**
  * Sắp xếp theo `rank` (BM25 mặc định của FTS5 — giá trị càng thấp càng liên quan).
  * `search`: `limit` mặc định `50`, tối đa `200`, có `offset` và `total`.
  * `quick_search`: `limit` mặc định `10`, tối đa `20`.

---

## 5. Ghi chú Triển khai Hiện tại

* **Chưa lọc theo `attributes.searchable`:** Hiện tại toàn bộ nội dung chuỗi JSON `items.properties` (bao gồm cả tên key JSON và giá trị của mọi field) đều được đẩy vào `items_fts`, chưa lọc riêng theo cờ `searchable` trên bảng [`attributes`](./attributes.md).

---

## 🔗 Tài liệu Liên quan

* [Tổng quan Database](./overview.md)
* [Bảng `items`](./items.md)
* [Bảng `attributes`](./attributes.md)
* [ADR-0004: Trigger-Synchronized FTS5 Search](../adr/0004-trigger-synchronized-fts5-search.md)

---

_Cập nhật: 2026-11-29_
