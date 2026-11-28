/**
 * FieldTypeSelect — Full-width grouped field type dropdown built on the reusable SearchableSelect,
 * featuring quick filter and max-height: 280px across 4 semantic categories.
 */
import { useMemo } from "react";
import {
    SearchableSelect,
    type SearchableSelectGroup,
} from "@/components/ui/searchable-select";
import { cn } from "@/lib/utils";
import { FIELD_TYPE_GROUPS } from "./attributeFieldTypes";
import type { FieldType } from "../../types";

interface FieldTypeSelectProps {
    id?: string;
    value: FieldType;
    onChange: (value: FieldType) => void;
    disabled?: boolean;
}

export function FieldTypeSelect({
    id,
    value,
    onChange,
    disabled = false,
}: FieldTypeSelectProps) {
    const groups: SearchableSelectGroup<FieldType>[] = useMemo(
        () =>
            FIELD_TYPE_GROUPS.map((group) => ({
                id: group.id,
                label: group.label,
                options: group.types.map((t) => {
                    const Icon = t.icon;
                    const isSelected = t.value === value;
                    return {
                        value: t.value,
                        label: t.label,
                        description: t.description,
                        icon: (
                            <span
                                className={cn(
                                    "flex size-7 items-center justify-center rounded-md border",
                                    isSelected
                                        ? "border-primary/40 bg-primary/15 text-primary"
                                        : "border-border/60 bg-card/70 text-muted-foreground",
                                )}
                            >
                                <Icon className="size-3.5" />
                            </span>
                        ),
                        triggerIcon: (
                            <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                                <Icon className="size-3.5" />
                            </span>
                        ),
                    };
                }),
            })),
        [value],
    );

    return (
        <SearchableSelect<FieldType>
            id={id}
            value={value}
            onChange={onChange}
            groups={groups}
            disabled={disabled}
            searchable
            searchPlaceholder="Filter field types..."
            noResultsMessage={(q) => `No field types match "${q}".`}
            maxListHeight={280}
        />
    );
}
