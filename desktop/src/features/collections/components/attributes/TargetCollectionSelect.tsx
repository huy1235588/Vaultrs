/**
 * TargetCollectionSelect — Full-width searchable collection picker for Reference fields,
 * built on the reusable SearchableSelect component with clear, recognizable collection thumbnails.
 */
import { useMemo } from "react";
import {
    SearchableSelect,
    type SearchableSelectOption,
} from "@/components/ui/searchable-select";
import { CollectionIcon } from "../CollectionIcon";
import type { Collection } from "../../types";

interface TargetCollectionSelectProps {
    id?: string;
    collections: Collection[];
    value: number | null;
    onChange: (collectionId: number) => void;
    disabled?: boolean;
}

function formatCollectionSubtitle(c: Collection): string {
    const parts: string[] = [];
    if (typeof c.item_count === "number") {
        parts.push(`${c.item_count} ${c.item_count === 1 ? "item" : "items"}`);
    }
    if (c.description?.trim()) {
        parts.push(c.description.trim());
    } else if (parts.length === 0 && c.slug) {
        parts.push(`/${c.slug}`);
    }
    return parts.join(" · ");
}

export function TargetCollectionSelect({
    id,
    collections,
    value,
    onChange,
    disabled = false,
}: TargetCollectionSelectProps) {
    const options: SearchableSelectOption<number>[] = useMemo(
        () =>
            collections.map((c) => {
                const subtitle = formatCollectionSubtitle(c);
                return {
                    value: c.id,
                    label: c.name,
                    description: subtitle || undefined,
                    keywords: [c.slug, c.description ?? ""].filter(Boolean),
                    icon: (
                        <CollectionIcon
                            icon={c.icon}
                            coverPath={c.cover_path}
                            coverPositionX={c.cover_position_x}
                            coverPositionY={c.cover_position_y}
                            coverZoom={c.cover_zoom}
                            iconPositionX={c.icon_position_x}
                            iconPositionY={c.icon_position_y}
                            coverGradient={c.cover_gradient}
                            fallbackSeed={c.name}
                            size="lg"
                            className="size-11 rounded-lg ring-1 ring-border/70 shadow-xs"
                            emojiClassName="text-xl"
                        />
                    ),
                    triggerIcon: (
                        <CollectionIcon
                            icon={c.icon}
                            coverPath={c.cover_path}
                            coverPositionX={c.cover_position_x}
                            coverPositionY={c.cover_position_y}
                            coverZoom={c.cover_zoom}
                            iconPositionX={c.icon_position_x}
                            iconPositionY={c.icon_position_y}
                            coverGradient={c.cover_gradient}
                            fallbackSeed={c.name}
                            size="lg"
                            className="size-9 rounded-lg ring-1 ring-border/70 shadow-2xs"
                            emojiClassName="text-lg"
                        />
                    ),
                };
            }),
        [collections],
    );

    if (collections.length === 0) {
        return (
            <div className="rounded-lg border border-dashed border-border/80 bg-background/60 px-3 py-2.5 text-xs text-muted-foreground">
                No other collections available yet. Create another collection first to link items.
            </div>
        );
    }

    return (
        <SearchableSelect<number>
            id={id}
            value={value}
            onChange={onChange}
            options={options}
            disabled={disabled}
            searchable
            showCount
            placeholder="Select target collection..."
            searchPlaceholder="Search collections by name or slug..."
            noResultsMessage={(q) => `No collections match "${q}".`}
            maxListHeight={300}
            estimatedItemHeight={60}
            triggerClassName={
                value !== null
                    ? "min-h-13 bg-background/80 py-2"
                    : "min-h-11 bg-background/80"
            }
            itemClassName="py-2"
            renderTriggerValue={(selected) => (
                <span className="flex min-w-0 items-center gap-3">
                    {selected.triggerIcon}
                    <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-semibold text-foreground">
                            {selected.label}
                        </span>
                        {selected.description && (
                            <span className="truncate text-[11px] text-muted-foreground">
                                {selected.description}
                            </span>
                        )}
                    </span>
                </span>
            )}
        />
    );
}
