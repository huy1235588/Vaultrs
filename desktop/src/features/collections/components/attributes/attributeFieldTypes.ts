/**
 * attributeFieldTypes — shared metadata, grouping, and smart defaults for custom field ("attribute") types.
 */
import {
    AlignLeft,
    Calculator,
    Calendar,
    CalendarClock,
    CheckSquare,
    GitBranch,
    Hash,
    LayoutList,
    Link2,
    ListChecks,
    Type,
    type LucideIcon,
} from "lucide-react";
import type { FieldType } from "../../types";

export type FieldTypeGroupId = "text" | "number_date" | "choice" | "relation";

export interface FieldTypeMeta {
    value: FieldType;
    label: string;
    description: string;
    icon: LucideIcon;
    group: FieldTypeGroupId;
}

export interface FieldTypeGroup {
    id: FieldTypeGroupId;
    label: string;
    types: FieldTypeMeta[];
}

export const FIELD_TYPES: FieldTypeMeta[] = [
    // Text
    { value: "text", label: "Text", description: "Single line text field", icon: Type, group: "text" },
    { value: "textarea", label: "Text Area", description: "Multi-line text field", icon: AlignLeft, group: "text" },
    { value: "url", label: "URL", description: "Web link", icon: Link2, group: "text" },

    // Number & Date
    { value: "number", label: "Number", description: "Integer values", icon: Hash, group: "number_date" },
    { value: "decimal", label: "Decimal", description: "Floating point values", icon: Calculator, group: "number_date" },
    { value: "date", label: "Date", description: "Calendar date selector", icon: Calendar, group: "number_date" },
    { value: "datetime", label: "Date & Time", description: "Date and time selector", icon: CalendarClock, group: "number_date" },

    // Choice
    { value: "select", label: "Select (Dropdown)", description: "Select single option from a list", icon: LayoutList, group: "choice" },
    { value: "multiselect", label: "Multi-Select", description: "Select multiple options from a list", icon: ListChecks, group: "choice" },
    { value: "checkbox", label: "Checkbox (Boolean)", description: "Yes/No toggle", icon: CheckSquare, group: "choice" },

    // Relation
    { value: "reference", label: "Reference", description: "Link to items in another collection", icon: GitBranch, group: "relation" },
];

const GROUP_DEFINITIONS: { id: FieldTypeGroupId; label: string }[] = [
    { id: "text", label: "Text" },
    { id: "number_date", label: "Number & Date" },
    { id: "choice", label: "Choice" },
    { id: "relation", label: "Relation" },
];

export const FIELD_TYPE_GROUPS: FieldTypeGroup[] = GROUP_DEFINITIONS.map((group) => ({
    ...group,
    types: FIELD_TYPES.filter((t) => t.group === group.id),
}));

const FIELD_TYPE_MAP = new Map(FIELD_TYPES.map((t) => [t.value, t]));

/** Look up display metadata for a field type, falling back to the first type if unknown. */
export function getFieldTypeMeta(type: FieldType): FieldTypeMeta {
    return FIELD_TYPE_MAP.get(type) ?? FIELD_TYPES[0];
}

/** Whether a field type stores a fixed list of choices (select / multiselect). */
export function isChoiceFieldType(type: FieldType): boolean {
    return type === "select" || type === "multiselect";
}

/** Whether a field type is a cross-collection reference. */
export function isReferenceFieldType(type: FieldType): boolean {
    return type === "reference";
}

/**
 * Smart default for full-text search indexing:
 * Enabled by default only for text-based fields (Text, Text Area, URL),
 * and disabled by default for structured/numeric/date/boolean/reference fields.
 */
export function isDefaultSearchableFieldType(type: FieldType): boolean {
    return type === "text" || type === "textarea" || type === "url";
}

/** Contextual helper text explaining full-text search behavior for the given field type. */
export function getSearchableDescription(type: FieldType): string {
    if (isDefaultSearchableFieldType(type)) {
        return "Index this text field for full-text keyword search.";
    }
    return "Off by default for structured fields to avoid redundant full-text indexing.";
}
