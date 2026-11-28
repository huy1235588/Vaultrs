import type { SortField } from "@/core/types/common";
import type { Attribute, CardAspectPreset, ViewMode } from "../types";

export const CARD_WIDTH_BOUNDS = { min: 130, max: 400, step: 5 } as const;
export const CARD_HEIGHT_BOUNDS = { min: 75, max: 600, step: 5 } as const;

export interface LayoutModeOption {
    value: ViewMode;
    label: string;
    description: string;
}

export const LAYOUT_MODE_OPTIONS: LayoutModeOption[] = [
    {
        value: "table",
        label: "Table View",
        description: "Structured rows and columns",
    },
    {
        value: "grid",
        label: "Grid View",
        description: "Visual cards with cover art",
    },
];

export interface AspectRatioOption {
    value: CardAspectPreset;
    label: string;
    ratioLabel: string;
    heightToWidthRatio: number | null;
    previewClassName: string;
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
    {
        value: "poster",
        label: "Poster",
        ratioLabel: "2:3",
        heightToWidthRatio: 1.5,
        previewClassName: "w-4 h-6",
    },
    {
        value: "book",
        label: "Book",
        ratioLabel: "3:4",
        heightToWidthRatio: 4 / 3,
        previewClassName: "w-[18px] h-6",
    },
    {
        value: "square",
        label: "Square",
        ratioLabel: "1:1",
        heightToWidthRatio: 1,
        previewClassName: "w-5 h-5",
    },
    {
        value: "landscape",
        label: "Landscape",
        ratioLabel: "16:10",
        heightToWidthRatio: 0.625,
        previewClassName: "w-6 h-[15px]",
    },
    {
        value: "video",
        label: "Video",
        ratioLabel: "16:9",
        heightToWidthRatio: 0.5625,
        previewClassName: "w-6 h-[13px]",
    },
    {
        value: "custom",
        label: "Custom",
        ratioLabel: "Free",
        heightToWidthRatio: null,
        previewClassName: "w-5 h-5 border-dashed",
    },
];

export interface SortFieldOption {
    value: SortField;
    label: string;
}

export const SORT_FIELD_OPTIONS: SortFieldOption[] = [
    { value: "created_at", label: "Date created" },
    { value: "updated_at", label: "Date updated" },
    { value: "title", label: "Title" },
];

export const CARD_DISPLAYABLE_FIELD_TYPES = new Set<string>([
    "text",
    "number",
    "decimal",
    "select",
    "multiselect",
    "checkbox",
    "date",
    "datetime",
]);

/** Returns true if an attribute type can be cleanly summarized on a grid card. */
export function isCardDisplayableAttribute(attr: Attribute): boolean {
    return CARD_DISPLAYABLE_FIELD_TYPES.has(attr.field_type);
}

/** Pick up to `maxCount` concise default attributes without dumping all fields. */
export function getDefaultVisibleAttributeKeys(
    attributes: Attribute[],
    maxCount = 2,
): string[] {
    const supported = attributes.filter(isCardDisplayableAttribute);
    if (supported.length === 0) return [];

    const scoreAttr = (attr: Attribute): number => {
        const keyLower = attr.key.toLowerCase();
        const nameLower = attr.name.toLowerCase();
        if (
            keyLower.includes("rating") ||
            nameLower.includes("rating") ||
            keyLower.includes("score")
        ) {
            return 3;
        }
        if (attr.field_type === "select" || attr.field_type === "multiselect") {
            return 2;
        }
        return 1;
    };

    return [...supported]
        .sort((a, b) => scoreAttr(b) - scoreAttr(a))
        .slice(0, maxCount)
        .map((attr) => attr.key);
}

/** Clamp a numeric dimension safely, returning `min` for non-finite/NaN inputs. */
export function clampDimension(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) return min;
    return Math.max(min, Math.min(max, Math.round(value)));
}
