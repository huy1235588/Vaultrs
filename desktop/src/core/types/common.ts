/**
 * Shared TypeScript types used across the application.
 */

/** Base entity with timestamp fields. */
export interface BaseEntity {
    id: number;
    created_at: number;
    updated_at: number;
}

/** Collection definition. */
export interface Collection extends BaseEntity {
    name: string;
    slug: string;
    icon: string | null;
    description: string | null;
}

/** Item within a collection. */
export interface Item extends BaseEntity {
    collection_id: number;
    title: string;
    properties: string; // JSON string
}

/** Attribute (custom field) definition. */
export interface Attribute {
    id: number;
    collection_id: number;
    name: string;
    key: string;
    field_type: string;
    options: string | null; // JSON string
    display_order: number | null;
    required: number | null; // 0 or 1
    searchable: number | null; // 0 or 1
    created_at: number;
}

/** Paginated response from the backend. */
export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}

/** Field type enum (mirrors Rust FieldType). */
export type FieldType =
    | "text"
    | "textarea"
    | "number"
    | "decimal"
    | "date"
    | "datetime"
    | "select"
    | "multiselect"
    | "checkbox"
    | "url"
    | "image"
    | "file"
    | "reference";

// ═══════════════════════════════════════════════════════════════════════
// Sort & Filter Types (Phase 5A)
// ═══════════════════════════════════════════════════════════════════════

/** Sortable fields for item lists. */
export type SortField = "title" | "created_at" | "updated_at";

/** Sort direction. */
export type SortOrder = "ASC" | "DESC";

// ═══════════════════════════════════════════════════════════════════════
// Relations Types (Phase 5B)
// ═══════════════════════════════════════════════════════════════════════

/** A resolved reference — an item from another collection with context. */
export interface ReferencedItem {
    id: number;
    title: string;
    collection_id: number;
    collection_name: string;
    collection_icon: string | null;
    /** Thumbnail path for the item's COVER asset, or null if none. */
    thumbnail_path: string | null;
    /** Source URL for remote COVER assets (fallback when thumbnail is not yet cached). */
    source_url: string | null;
    /** Unix timestamp (seconds) — when the item was created. */
    created_at: number;
    /** Unix timestamp (seconds) — when the item was last updated. */
    updated_at: number;
}

/** A back-reference — an item that references the current item. */
export interface BackReference {
    item_id: number;
    item_title: string;
    collection_id: number;
    collection_name: string;
    collection_icon: string | null;
    attribute_name: string;
}

/** Resolved references grouped by attribute key. */
export interface ResolvedReferencesResponse {
    references: Record<string, ReferencedItem[]>;
}

// ═══════════════════════════════════════════════════════════════════════
// Asset System Types (Phase 4B)
// ═══════════════════════════════════════════════════════════════════════

/** Asset source type. */
export type SourceType = "LOCAL" | "REMOTE";

/** Asset lifecycle state. */
export type AssetState =
    | "PROCESSING"
    | "READY"
    | "CACHED"
    | "ERROR"
    | "MISSING"
    | "DELETED";

/** Asset role in the context of an item. */
export type AssetRole =
    | "COVER"
    | "BACKGROUND"
    | "LOGO"
    | "BANNER"
    | "GALLERY"
    | "SCREENSHOT"
    | "ATTACHMENT";

/** Media asset record. */
export interface Asset extends BaseEntity {
    source_type: SourceType;
    source_url: string | null;
    media_type: string;
    mime_type: string;
    original_filename: string;
    relative_path: string | null;
    local_cache_path: string | null;
    thumbnail_path: string | null;
    file_size_bytes: number | null;
    width: number | null;
    height: number | null;
    checksum: string | null;
    state: AssetState;
    error_message: string | null;
    metadata: string | null; // JSON string
}

/** Asset with its role context (from item_assets join). */
export interface AssetWithRole extends Asset {
    role: AssetRole;
    display_order: number | null;
    item_asset_id: number;
}

// ═══════════════════════════════════════════════════════════════════════
// CollectionSettings Types (Phase 4B)
// ═══════════════════════════════════════════════════════════════════════

/** Appearance settings for a collection. */
export interface AppearanceSettings {
    default_view_mode: "LIST" | "GRID";
    card_size: "SMALL" | "MEDIUM" | "LARGE";
    show_title_on_card: boolean;
}

/** Media settings for a collection. */
export interface MediaSettings {
    media_enabled: boolean;
    cover_enabled: boolean;
    default_cover_mode: "SYSTEM" | "CUSTOM" | "NONE";
    default_cover_asset_id: number | null;
    allowed_roles: AssetRole[];
}

/** Behavior settings for a collection. */
export interface BehaviorSettings {
    default_sort_field: string;
    default_sort_order: "ASC" | "DESC";
}

/** Parsed collection settings returned from the backend. */
export interface CollectionSettings {
    id: number;
    collection_id: number;
    appearance: AppearanceSettings;
    media: MediaSettings;
    behavior: BehaviorSettings;
    created_at: number;
    updated_at: number;
}
