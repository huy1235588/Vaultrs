/**
 * Shared foundational TypeScript types used across features and core modules.
 */

/** Base entity with timestamp fields. */
export interface BaseEntity {
    id: number;
    created_at: number;
    updated_at: number;
}

/** Paginated response from the backend. */
export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}

/** Sortable fields for item lists. */
export type SortField = "title" | "created_at" | "updated_at";

/** Sort direction. */
export type SortOrder = "ASC" | "DESC";

/** Asset role in the context of an item or collection media policy. */
export type AssetRole =
    | "COVER"
    | "BACKGROUND"
    | "LOGO"
    | "BANNER"
    | "GALLERY"
    | "SCREENSHOT"
    | "ATTACHMENT";
