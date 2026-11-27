// Components
export { CreateCollectionDialog } from "./components/CreateCollectionDialog";
export { DeleteCollectionDialog } from "./components/DeleteCollectionDialog";
export { ViewOptionsDrawer } from "./components/ViewOptionsDrawer";
export { CollectionSettingsView } from "./components/CollectionSettingsView";

// Attribute components & helpers
export { CreateAttributeDialog } from "./components/attributes/CreateAttributeDialog";
export { EditAttributeDialog } from "./components/attributes/EditAttributeDialog";
export { DeleteAttributeDialog } from "./components/attributes/DeleteAttributeDialog";
export { OptionsTagInput } from "./components/attributes/OptionsTagInput";
export { ManageFieldsView } from "./components/attributes/ManageFieldsView";
export {
    FIELD_TYPES,
    getFieldTypeMeta,
    isChoiceFieldType,
    isReferenceFieldType,
} from "./components/attributes/attributeFieldTypes";
export type { FieldTypeMeta } from "./components/attributes/attributeFieldTypes";

// Hooks
export { useCollectionSettings } from "./hooks/useCollectionSettings";
export {
    useCollectionViewPrefs,
    calculateHeightFromAspect,
} from "./hooks/useCollectionViewPrefs";
export type { UseCollectionViewPrefsResult } from "./hooks/useCollectionViewPrefs";

// API Services
export * as collectionService from "./api/collectionService";
export * as collectionSettingsService from "./api/collectionSettingsService";
export * as attributeService from "./api/attributeService";

// Types
export type {
    AppearanceSettings,
    Attribute,
    BehaviorSettings,
    CardAspectPreset,
    Collection,
    CollectionSettings,
    CollectionViewPrefs,
    CreateAttributeDto,
    CreateCollectionDto,
    FieldType,
    MediaSettings,
    UpdateAttributeDto,
    UpdateCollectionDto,
    UpdateSettingsDto,
    ViewMode,
} from "./types";
