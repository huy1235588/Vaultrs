/**
 * Item, Relation (Item Reference) & Item Asset domain types.
 */
import type { AssetRole, BaseEntity } from "@/core/types/common";

/** Item within a collection. */
export interface Item extends BaseEntity {
    collection_id: number;
    title: string;
    properties: string; // JSON string
}

export interface CreateItemDto {
    collection_id: number;
    title: string;
    properties?: Record<string, unknown>;
}

export interface UpdateItemDto {
    title?: string;
    properties?: Record<string, unknown>;
}

export interface PaginationParams {
    page?: number;
    page_size?: number;
}

export interface CursorParams {
    after_id?: number;
    limit?: number;
    /** Sort field: "title", "created_at", "updated_at". */
    sort_field?: string;
    /** Sort order: "ASC" or "DESC". */
    sort_order?: string;
    /** Filter items by title (partial match, case-insensitive). */
    filter_title?: string;
    /** Compound cursor: sort column value of the last item (for keyset pagination). */
    after_sort_value?: string;
}

export interface CursorResponse<T> {
    data: T[];
    has_more: boolean;
    total: number;
}

// ═══════════════════════════════════════════════════════════════════════
// Relations Types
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
// Asset System Types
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
