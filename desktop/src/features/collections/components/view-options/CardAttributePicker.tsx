import { useMemo } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { isCardDisplayableAttribute } from "../../constants/viewOptionsConfig";
import type { Attribute } from "../../types";

interface CardAttributePickerProps {
    attributes: Attribute[];
    selectedKeys: string[];
    onChange: (keys: string[]) => void;
    onManageFields?: () => void;
}

/**
 * CardAttributePicker — Inline configuration list allowing users to explicitly
 * pick which supported attributes appear on Grid cards.
 */
export function CardAttributePicker({
    attributes,
    selectedKeys,
    onChange,
    onManageFields,
}: CardAttributePickerProps) {
    const supportedAttributes = useMemo(
        () => attributes.filter(isCardDisplayableAttribute),
        [attributes],
    );

    const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
    const selectedCount = supportedAttributes.filter((attr) =>
        selectedSet.has(attr.key),
    ).length;

    const handleToggle = (key: string, checked: boolean) => {
        if (checked) {
            onChange([...selectedKeys, key]);
        } else {
            onChange(selectedKeys.filter((k) => k !== key));
        }
    };

    if (supportedAttributes.length === 0) {
        return (
            <div className="rounded-lg border border-border/60 bg-background/60 p-3 text-center">
                <p className="text-xs text-muted-foreground">
                    No displayable fields in this collection yet.
                </p>
                {onManageFields && (
                    <button
                        type="button"
                        onClick={onManageFields}
                        className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                        <SlidersHorizontal className="size-3" />
                        Manage fields
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="rounded-lg border border-border/60 bg-background/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                    {selectedCount} of {supportedAttributes.length} selected
                </span>
                {selectedCount > 0 && (
                    <button
                        type="button"
                        onClick={() => onChange([])}
                        className="cursor-pointer text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                        Clear
                    </button>
                )}
            </div>

            <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {supportedAttributes.map((attr) => {
                    const checked = selectedSet.has(attr.key);
                    return (
                        <label
                            key={attr.id}
                            className="flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-accent/50"
                        >
                            <div className="flex min-w-0 items-center gap-2.5">
                                <Checkbox
                                    checked={checked}
                                    onCheckedChange={(state) =>
                                        handleToggle(attr.key, state === true)
                                    }
                                />
                                <span className="truncate text-xs font-medium text-foreground">
                                    {attr.name}
                                </span>
                            </div>
                            <span className="shrink-0 rounded bg-input-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                {attr.field_type}
                            </span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}
