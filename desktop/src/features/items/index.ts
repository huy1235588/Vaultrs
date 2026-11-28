// Browsing & CRUD components
export { ItemGrid } from "./components/ItemGrid";
export { ItemTable } from "./components/ItemTable";
export { ItemCard } from "./components/ItemCard";
export { CollectionEmptyState } from "./components/CollectionEmptyState";
export { CreateItemDialog } from "./components/CreateItemDialog";
export { DeleteItemDialog } from "./components/DeleteItemDialog";

// Detail & field components
export { ItemDetailView } from "./components/detail/ItemDetailView";
export { ItemDetailEdit } from "./components/detail/ItemDetailEdit";
export { DynamicField } from "./components/detail/DynamicField";
export { FieldViewer, hasFieldValue } from "./components/detail/FieldViewer";
export { CoverUpload } from "./components/detail/CoverUpload";

// Relations components
export { ReferenceField } from "./components/relations/ReferenceField";
export { ItemPickerModal } from "./components/relations/ItemPickerModal";
export { BackReferences } from "./components/relations/BackReferences";

// Hooks
export { useInfiniteItems } from "./hooks/useInfiniteItems";
export { useCoverImages } from "./hooks/useCoverImages";

// API Services
export * as itemService from "./api/itemService";
export * as relationService from "./api/relationService";
export * as assetService from "./api/assetService";

// Types
export type {
    Asset,
    AssetState,
    AssetWithRole,
    BackReference,
    CreateItemDto,
    CursorParams,
    CursorResponse,
    Item,
    PaginationParams,
    ReferencedItem,
    ResolvedReferencesResponse,
    SourceType,
    UpdateItemDto,
} from "./types";
