# 📁 Cấu trúc Thư mục - Vaultrs

> **Mục tiêu:** Mô tả chi tiết cấu trúc thư mục của dự án Vaultrs, giúp developer mới nhanh chóng hiểu được tổ chức code và tài liệu.

> **Kiến trúc:** Module-based Architecture - Tổ chức code theo tính năng/domain thay vì theo loại file.

---

## 📋 TL;DR - Tổng quan Nhanh

```
vaultrs/
├── 📂 desktop/         # 🖥️ Desktop App (Tauri + React)
│   ├── 📂 src/         # Frontend React - Module-based
│   └── 📂 src-tauri/   # Backend Rust (Tauri) - Module-based
├── 📂 docs/            # 📚 Tài liệu dự án
├── 📂 .github/         # GitHub workflows & templates
└── 📄 README.md        # Giới thiệu dự án
```

**💡 Nguyên tắc Module-based:**

-   Mỗi module chứa tất cả code liên quan đến một tính năng
-   Dễ dàng navigate, scale và maintain
-   Module độc lập, giảm coupling

---

## 1. 📂 Thư mục Root

### Cấu trúc Tổng quan

```
vaultrs/
├── .git/                    # Git metadata
├── .github/                 # GitHub workflows & templates
│   └── ...
├── .gitignore               # Files bỏ qua bởi Git
├── .vscode/                 # VS Code settings
├── .obsidian/               # Obsidian settings (cho docs)
│
├── desktop/                 # 🖥️ Desktop Application
│   ├── src/                 # ⚛️ Frontend React
│   ├── src-tauri/           # 🦀 Backend Rust (Tauri)
│   ├── public/              # Static assets
│   ├── package.json         # Node config & scripts
│   ├── pnpm-lock.yaml       # Lock file (pnpm)
│   ├── vite.config.ts       # Vite bundler config (Tailwind v4 via plugin)
│   ├── tsconfig.json        # TypeScript config
│   ├── .eslintrc.cjs        # ESLint config
│   └── components.json      # shadcn/ui config
│
├── docs/                    # 📚 Tài liệu dự án
│   └── ...
│
├── README.md                # Giới thiệu dự án
├── CHANGELOG.md             # Lịch sử thay đổi
├── CONTRIBUTING.md          # Hướng dẫn đóng góp
└── CODE_OF_CONDUCT.md       # Quy tắc ứng xử
```

### Mô tả Các Thư mục & File Quan trọng

| Đường dẫn                      | Mục đích                                 |
| ------------------------------ | ---------------------------------------- |
| `desktop/`                     | Chứa toàn bộ Tauri desktop app           |
| `desktop/package.json`         | Quản lý dependencies và scripts frontend |
| `desktop/src-tauri/Cargo.toml` | Quản lý dependencies Rust                |
| `desktop/vite.config.ts`       | Cấu hình bundler Vite (bao gồm Tailwind v4 plugin) |
| `desktop/tsconfig.json`        | Cấu hình TypeScript                      |
| `docs/`                        | Tài liệu kỹ thuật dự án                  |

---

## 2. 📚 Thư mục `docs/`

Tài liệu dự án được tổ chức theo số thứ tự ưu tiên và loại nội dung.

```
docs/
├── 00-meta/                 # Meta docs (hướng dẫn viết docs)
│   ├── 1-folder-structure.md    # 📁 File này
│   ├── 2-naming-convention.md   # 📝 Quy ước đặt tên
│   ├── 3-how-to-document.md     # 📘 Cách viết tài liệu
│   ├── 4-glossary.md            # 📖 Từ điển thuật ngữ
│   ├── 5-versioning.md          # 🏷️ Quy ước versioning
│   └── 6-docs-index.md          # 📚 Mục lục tài liệu
│
├── 01-architecture/         # Kiến trúc hệ thống
│   ├── 1-overview.md            # Tổng quan kiến trúc
│   ├── 2-system-design.md       # Thiết kế hệ thống chi tiết
│   └── 3-tech-stack.md          # Công nghệ sử dụng
│
├── 02-database/             # Database & storage (mỗi bảng 1 file)
│   ├── overview.md              # Tổng quan database, ERD, pragmas, migrations
│   ├── collections.md           # Bảng collections
│   ├── collection-settings.md   # Bảng collection_settings
│   ├── attributes.md            # Bảng attributes
│   ├── items.md                 # Bảng items
│   ├── items-fts.md             # Bảng ảo items_fts (FTS5)
│   ├── assets.md                # Bảng assets & vault-storage
│   └── item-assets.md           # Bảng item_assets (7 roles)
│
├── 03-backend-rust/         # Tài liệu Backend Rust (chưa viết)
├── 04-frontend-react/       # Tài liệu Frontend React (chưa viết)
│
└── 99-dev-notes/            # Ghi chép developer
    └── idea.md              # Ý tưởng & features mới
```

### Quy tắc Đánh số Thư mục

| Prefix | Ý nghĩa                               |
| ------ | ------------------------------------- |
| `00-`  | Meta (tài liệu về tài liệu)           |
| `01-`  | Kiến trúc tổng quan                   |
| `02-`  | Database & data layer                 |
| `03-`  | Backend Rust                          |
| `04-`  | Frontend React                        |
| `99-`  | Dev notes (ý tưởng, debug, temporary) |

> 💡 **Tip:** Prefix số giúp các thư mục tự động sắp xếp theo thứ tự đọc hợp lý.

---

## 3. 🦀 Thư mục `desktop/src-tauri/` (Backend Rust)

Backend Rust sử dụng Tauri framework, tổ chức theo **Module-based Architecture**.

```
desktop/src-tauri/
├── Cargo.toml               # Dependencies Rust
├── Cargo.lock               # Lock file
├── tauri.conf.json          # Cấu hình Tauri
├── build.rs                 # Build script
├── icons/                   # App icons
│   └── *.png, *.ico
│
└── src/
    ├── main.rs              # Entry point
    ├── lib.rs               # Library root - khai báo modules
    │
    ├── core/                # 🔧 Core utilities (shared across modules)
    │   ├── mod.rs
    │   ├── error.rs         # Custom error types
    │   ├── result.rs        # Result type aliases
    │   └── config.rs        # App configuration
    │
    ├── db/                  # 💾 Database connection & migrations
    │   ├── mod.rs
    │   ├── connection.rs    # SQLite connection (WAL mode)
    │   └── migrations/      # SeaORM migration files
    │
    ├── collections/         # 📂 Module: Collection Management
    │   ├── mod.rs           # Module root
    │   ├── commands.rs      # Tauri commands (CRUD collections)
    │   ├── service.rs       # Business logic
    │   ├── models.rs        # Collection entity & DTOs
    │   └── tests.rs         # Unit tests
    │
    ├── items/               # 📝 Module: Item Management
    │   ├── mod.rs           # Module root
    │   ├── commands.rs      # Tauri commands (CRUD items)
    │   ├── service.rs       # Business logic
    │   ├── models.rs        # Item entity & DTOs
    │   └── tests.rs         # Unit tests
    │
    ├── custom_fields/       # 🏷️ Module: Attribute Definitions
    │   ├── mod.rs           # Module root
    │   ├── commands.rs      # Tauri commands (field CRUD)
    │   ├── service.rs       # EAV engine — field definitions & typed values
    │   ├── models.rs        # Attribute entity & field types
    │   └── tests.rs         # Unit tests
    │
    ├── relations/           # 🔗 Module: Cross-Collection Links
    │   ├── mod.rs
    │   ├── service.rs       # Reference field resolution
    │   └── models.rs        # Relation models
    │
    └── search/              # 🔍 Module: Full-Text Search
        ├── mod.rs
        ├── commands.rs      # Tauri commands (search)
        ├── service.rs       # FTS5 indexing & query coordination
        └── tests.rs         # Unit tests
```

### Module Structure Pattern

Mỗi module tuân theo cấu trúc chuẩn:

```
module_name/
├── mod.rs           # Module root - exports public API
├── commands.rs      # Tauri commands (API cho frontend)
├── service.rs       # Business logic layer
├── models.rs        # Data structures & DTOs
├── storage.rs       # Persistence (nếu cần)
└── tests.rs         # Unit tests
```

### Module Dependencies

```
┌─────────────────────────────────────────────────────┐
│                    main.rs                          │
│                  (Entry Point)                      │
└─────────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────┐
│                     lib.rs                          │
│              (Module Registration)                   │
└─────────────────────────────────────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌───────────┐
    │  core   │    │ crypto  │    │  shared   │
    │ (utils) │    │ (crypto)│    │ utilities │
    └─────────┘    └─────────┘    └───────────┘
         │               │               │
         └───────────────┼───────────────┘
                         │
         ┌───────────────┼───────────────┬───────────────┐
         ▼               ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌───────────┐
    │  auth   │    │  vault  │    │  entry  │    │ generator │
    │ module  │◄───│ module  │───►│ module  │    │  module   │
    └─────────┘    └─────────┘    └─────────┘    └───────────┘
```

### Ví dụ Module: `vault/`

```rust
// desktop/src-tauri/src/vault/mod.rs
pub mod commands;
pub mod service;
pub mod models;
pub mod storage;

#[cfg(test)]
mod tests;

// Re-export public API
pub use commands::*;
pub use models::{Vault, VaultConfig};
```

```rust
// desktop/src-tauri/src/vault/commands.rs
use super::service::VaultService;
use super::models::*;

#[tauri::command]
pub async fn create_vault(config: VaultConfig) -> Result<Vault, String> {
    VaultService::create(config).await
}

#[tauri::command]
pub async fn unlock_vault(path: String, password: String) -> Result<Vault, String> {
    VaultService::unlock(&path, &password).await
}
```

---

## 4. ⚛️ Thư mục `desktop/src/` (Frontend React)

Frontend React với TypeScript, tổ chức theo **Feature-based Architecture** với chiều phụ thuộc một chiều:
`pages/ & layouts/` ──► `features/*` (chỉ import qua `index.ts`) ──► `components/ & core/`.

```
desktop/src/
├── main.tsx                 # Entry point
├── App.tsx                  # Root component & providers
├── index.css                # Global styles & design tokens
│
├── components/              # 🧩 Pure Generic UI Components (không chứa logic nghiệp vụ)
│   ├── ui/                  # shadcn/ui primitives (button, dialog, input, sheet, table...)
│   └── UnsavedChangesDialog.tsx
│
├── layouts/                 # 🪟 Application Shell
│   ├── MainLayout.tsx       # Khung bố cục chính (Sidebar + Header + Content)
│   ├── Sidebar.tsx          # Thanh điều hướng danh sách Collection & App Settings
│   ├── Header.tsx           # Thanh tiêu đề, breadcrumb, gắn GlobalSearch & nút Add Item
│   └── index.ts
│
├── features/                # 📦 Feature Slices (đóng gói theo domain)
│   │
│   ├── collections/         # 📂 Feature: Collection, Settings & Attribute Schema
│   │   ├── api/             # collectionService, collectionSettingsService, attributeService
│   │   ├── components/      # Create/DeleteCollectionDialog, ViewOptionsDrawer, CollectionSettingsView
│   │   │   └── attributes/  # Create/Edit/DeleteAttributeDialog, OptionsTagInput,
│   │   │                    # ManageFieldsView, attributeFieldTypes.ts
│   │   ├── hooks/           # useCollectionSettings, useCollectionViewPrefs
│   │   ├── types.ts         # Collection, Attribute, FieldType, CollectionSettings, ViewMode...
│   │   └── index.ts         # Public exports (@/features/collections)
│   │
│   ├── items/               # 📝 Feature: Item, Relations & Item Assets
│   │   ├── api/             # itemService, relationService, assetService
│   │   ├── components/      # ItemGrid, ItemTable, ItemCard, Create/DeleteItemDialog
│   │   │   ├── detail/      # ItemDetailView, ItemDetailEdit, DynamicField, FieldViewer, CoverUpload
│   │   │   └── relations/   # ReferenceField, ItemPickerModal, BackReferences
│   │   ├── hooks/           # useInfiniteItems, useCoverImages
│   │   ├── types.ts         # Item, Asset, AssetWithRole, ReferencedItem, BackReference...
│   │   └── index.ts         # Public exports (@/features/items)
│   │
│   ├── vault/               # 🗄️ Feature: Vault Directory & Global App Settings
│   │   ├── api/             # appSettingsService
│   │   ├── components/      # FirstRunVaultPicker, AppSettingsDialog
│   │   ├── types.ts         # AppSettingsDto, RecentVaultDto, VaultDirectoryStatus
│   │   └── index.ts         # Public exports (@/features/vault)
│   │
│   └── search/              # 🔍 Feature: Global Quick Search (Ctrl+K)
│       ├── api/             # searchService
│       ├── components/      # GlobalSearch
│       ├── types.ts         # SearchParams, SearchResult, SearchResponse
│       └── index.ts         # Public exports (@/features/search)
│
├── pages/                   # 📄 Thin Page Containers
│   ├── HomePage.tsx
│   ├── CollectionPage.tsx
│   ├── CollectionSettingsPage.tsx
│   ├── ManageFieldsPage.tsx
│   └── ItemDetailPage.tsx
│
├── core/                    # 🔧 Hạ tầng nền & Global State
│   ├── api/
│   │   └── tauri.ts         # Generic IPC invoke wrapper
│   ├── context/             # Global contexts (AppConfigContext, CollectionContext, ItemContext)
│   ├── hooks/               # Generic hooks (useDebounce, useLocalStorage)
│   ├── types/
│   │   └── common.ts        # BaseEntity, PaginatedResponse, SortField, SortOrder, AssetRole
│   └── utils/
│       └── assetResolver.ts # Chuyển đổi đường dẫn tương đối trong Vault sang asset:// URL
│
└── lib/
    └── utils.ts             # Tailwind class merge helper (cn)
```

### Feature Structure Pattern (Frontend)

Mỗi feature tuân theo cấu trúc chuẩn:

```
features/<feature_name>/
├── api/                 # Tauri IPC wrappers của feature
│   └── *Service.ts
├── components/          # UI components thuộc domain của feature (có thể chia nhóm con)
│   └── *.tsx
├── hooks/               # Custom domain hooks (nếu có)
│   └── use*.ts
├── types.ts             # Domain types & DTOs của feature
└── index.ts             # Public API duy nhất cho bên ngoài import
```

### Ví dụ Feature: `items/`

```typescript
// desktop/src/features/items/index.ts
export { ItemGrid } from "./components/ItemGrid";
export { ItemTable } from "./components/ItemTable";
export { CreateItemDialog } from "./components/CreateItemDialog";
export { ItemDetailView } from "./components/detail/ItemDetailView";
export { ItemDetailEdit } from "./components/detail/ItemDetailEdit";
export { useInfiniteItems } from "./hooks/useInfiniteItems";
export * as itemService from "./api/itemService";
export type { Item, Asset, ReferencedItem } from "./types";
```

```tsx
// Sử dụng trong page thông qua Public API (@/features/*)
import { useItem } from "@/core/context/ItemContext";
import { ItemDetailEdit, ItemDetailView } from "@/features/items";

export function ItemDetailPage() {
    const { selectedItem, isEditing } = useItem();
    if (!selectedItem) return null;
    return isEditing ? <ItemDetailEdit /> : <ItemDetailView />;
}
```

---

## 5. 📂 Thư mục `desktop/public/`

Static assets được serve trực tiếp.

```
desktop/public/
├── favicon.ico              # Tab icon
├── logo-1.png               # Full logo
└── logo-2.png               # Compact icon logo
```

---

## 6. 🔧 Conventions

### 6.1 Đặt tên File

| Loại               | Convention               | Ví dụ                          |
| ------------------ | ------------------------ | ------------------------------ |
| Rust module        | `snake_case.rs`          | `collection_service.rs`        |
| Rust module dir    | `snake_case/`            | `collections/`, `items/`       |
| React component    | `PascalCase.tsx`         | `ItemGrid.tsx`                 |
| React feature dir  | `kebab-case/` (số nhiều) | `collections/`, `items/`       |
| Hook               | `useCamelCase.ts`        | `useInfiniteItems.ts`          |
| Service            | `camelCaseService.ts`    | `itemService.ts`               |
| Types              | `types.ts` / `common.ts` | `features/items/types.ts`      |
| Documentation      | `kebab-case.md`          | `1-folder-structure.md`        |

### 6.2 Feature Export Pattern

```typescript
// features/<name>/index.ts - Clean public API
export { ComponentA } from "./components/ComponentA";
export { useFeatureHook } from "./hooks/useFeatureHook";
export * as featureService from "./api/featureService";
export type { TypeA, TypeB } from "./types";
```

### 6.3 Import Order

```tsx
// 1. React & external imports
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

// 2. Core & generic UI imports
import { useCollections } from "@/core/context/CollectionContext";
import { useDebounce } from "@/core/hooks/useDebounce";
import { Button } from "@/components/ui/button";

// 3. Feature public API imports
import { ViewOptionsDrawer, useCollectionViewPrefs } from "@/features/collections";
import { ItemGrid, ItemTable } from "@/features/items";

// 4. Local/relative imports (chỉ dùng bên trong cùng 1 feature/thư mục)
import { LocalSubComponent } from "./LocalSubComponent";

// 5. Types
import type { SortField, SortOrder } from "@/core/types/common";
```

### 6.4 Kiến trúc Phụ thuộc Frontend

```
┌─────────────────────────────────────────────────────────┐
│                     App.tsx                             │
│            (Providers + App Shell Mounting)             │
└────────────────────────────┬────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────┐
│              pages/  &  layouts/                        │
│   (Màn hình mỏng & khung Sidebar / Header điều hướng)   │
└────────────────────────────┬────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────┐
│                    features/*                           │
│     (collections │ items │ vault │ search)              │
└────────────────────────────┬────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────┐
│             components/  &  core/                       │
│   (shadcn/ui, generic dialogs, IPC tauri, contexts)     │
└─────────────────────────────────────────────────────────┘

Quy tắc:
• Bên ngoài feature CHỈ import qua `@/features/<name>` (barrel `index.ts`), không chọc sâu vào file nội bộ
• `components/` hoàn toàn thuần generic UI, tuyệt đối không import ngược từ `features/`
• Các màn hình trong `pages/` đóng vai trò vỏ điều hướng mỏng, uỷ quyền form/logic phức tạp vào `features/`
```

---

## 7. 🚀 Scripts & Commands

### Desktop App Scripts (từ thư mục `desktop/`)

```bash
cd desktop

# Frontend + Tauri development
pnpm run dev          # Start dev server (frontend + Tauri)
pnpm run build        # Build production
pnpm run preview      # Preview production build
pnpm run lint         # Run ESLint

# Tauri specific
pnpm tauri dev        # Start Tauri development
pnpm tauri build      # Build Tauri production app
```

### Cargo Commands (từ thư mục `desktop/src-tauri/`)

```bash
cd desktop/src-tauri

cargo build          # Build Rust backend
cargo test           # Run Rust tests
cargo clippy         # Lint Rust code
cargo fmt            # Format Rust code
```

---

## 8. 📝 Best Practices

### ✅ Nên làm

-   **Tổ chức theo module/feature**, không phải theo loại file
-   Mỗi module có **public API rõ ràng** qua `index.ts`/`mod.rs`
-   **Shared code** đặt trong `core/` hoặc `components/`
-   Giữ **module độc lập**, giảm dependencies giữa các module
-   Đặt **tests cùng với code** (`component.test.tsx`, `tests.rs`)
-   Cập nhật docs khi thêm/xóa module

### ❌ Không nên

-   Tạo thư mục theo loại (`hooks/`, `services/`) ở root level
-   Import private/internal code từ module khác
-   Để module phụ thuộc circular vào nhau
-   Tạo "god" modules với quá nhiều responsibilities
-   Import với đường dẫn sâu (`../../../modules/vault/components`)

---

## 9. 🔄 Migration từ Layer-based sang Feature-based

Nếu bạn đang có các component/hook/service gắn nghiệp vụ nằm lẫn trong `components/` hoặc `core/`, hãy gom về `features/`:

### Before (Trộn lẫn domain trong `components/` & `core/`)

```
desktop/src/
├── components/
│   ├── Collection/CreateCollectionDialog.tsx
│   ├── Item/ItemGrid.tsx
│   └── ui/button.tsx
├── core/hooks/
│   └── useInfiniteItems.ts
└── core/api/
    └── itemService.ts
```

### After (Feature-based)

```
desktop/src/
├── features/
│   ├── collections/
│   │   ├── components/CreateCollectionDialog.tsx
│   │   └── index.ts
│   └── items/
│       ├── api/itemService.ts
│       ├── components/ItemGrid.tsx
│       ├── hooks/useInfiniteItems.ts
│       └── index.ts
└── components/        # Chỉ giữ thuần generic UI
    ├── ui/button.tsx
    └── UnsavedChangesDialog.tsx
```

---

## 🔗 Tài liệu Liên quan

-   [Quy ước đặt tên](./2-naming-convention.md)
-   [Hướng dẫn viết docs](./3-how-to-document.md)

---

_Cập nhật: 2026-11-27_
