/**
 * Collection, Collection Settings, View Preferences & Attribute domain types.
 */
import type {
    AssetRole,
    BaseEntity,
    SortField,
    SortOrder,
} from "@/core/types/common";

/** Collection definition. */
export interface Collection extends BaseEntity {
    name: string;
    slug: string;
    icon: string | null;
    description: string | null;
    cover_path: string | null;
    cover_gradient: string | null;
    cover_position_x: number | null;
    cover_position_y: number | null;
    cover_zoom: number | null;
    icon_position_x: number | null;
    icon_position_y: number | null;
    item_count?: number;
}

export interface CreateCollectionDto {
    name: string;
    slug?: string;
    icon?: string;
    description?: string;
    cover_path?: string;
    cover_gradient?: string;
    cover_position_x?: number;
    cover_position_y?: number;
    cover_zoom?: number;
    icon_position_x?: number;
    icon_position_y?: number;
    default_view_mode?: "GRID" | "TABLE";
    card_aspect_ratio?: CardAspectPreset;
}

export interface UpdateCollectionDto {
    name?: string;
    icon?: string;
    description?: string;
    cover_path?: string;
    cover_gradient?: string;
    cover_position_x?: number;
    cover_position_y?: number;
    cover_zoom?: number;
    icon_position_x?: number;
    icon_position_y?: number;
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

export interface CreateAttributeDto {
    collection_id: number;
    name: string;
    key: string;
    field_type: FieldType;
    options?: Record<string, unknown>;
    display_order?: number;
    required?: boolean;
    searchable?: boolean;
}

export interface UpdateAttributeDto {
    name?: string;
    field_type?: FieldType;
    options?: Record<string, unknown>;
    display_order?: number;
    required?: boolean;
    searchable?: boolean;
}

/** Collection item layout view mode. */
export type ViewMode = "table" | "grid";

export type CardAspectPreset =
    | "poster"
    | "book"
    | "square"
    | "landscape"
    | "video"
    | "custom";

export interface CollectionViewPrefs {
    viewMode: ViewMode;
    sortField: SortField;
    sortOrder: SortOrder;
    cardSize?: "SMALL" | "MEDIUM" | "LARGE";
    cardWidth?: number;
    cardHeight?: number;
    aspectPreset?: CardAspectPreset;
    lockAspectRatio?: boolean;
    showTitleOnCard?: boolean;
    showPropertiesOnCard?: boolean;
    showDateOnCard?: boolean;
    visibleCardAttributeKeys?: string[];
}

/** Appearance settings for a collection. */
export interface AppearanceSettings {
    default_view_mode: "TABLE" | "GRID";
    card_size: "SMALL" | "MEDIUM" | "LARGE";
    show_title_on_card: boolean;
    card_aspect_ratio?: CardAspectPreset;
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

export interface UpdateSettingsDto {
    appearance?: Partial<AppearanceSettings>;
    media?: Partial<MediaSettings>;
    behavior?: Partial<BehaviorSettings>;
}
