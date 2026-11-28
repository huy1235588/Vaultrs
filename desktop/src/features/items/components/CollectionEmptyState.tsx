import { FileText, Plus, SlidersHorizontal } from "lucide-react";
import type { Attribute } from "@/features/collections/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CollectionEmptyStateProps {
    attributes: Attribute[];
    onAddItem?: () => void;
    onManageFields?: () => void;
}

const MAX_VISIBLE_BADGES = 5;

/**
 * CollectionEmptyState — Actionable onboarding empty state shown when a Collection
 * has zero items, offering primary "+ Add first item" and secondary "Define/Edit fields"
 * actions along with a preview of configured schema fields.
 */
export function CollectionEmptyState({
    attributes,
    onAddItem,
    onManageFields,
}: CollectionEmptyStateProps) {
    const hasAttributes = attributes.length > 0;
    const visibleAttributes = attributes.slice(0, MAX_VISIBLE_BADGES);
    const remainingCount = Math.max(0, attributes.length - MAX_VISIBLE_BADGES);

    return (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border/70 bg-card text-muted-foreground">
                <FileText className="size-6" />
            </div>

            <h2 className="text-base font-semibold tracking-tight text-foreground">
                No items yet
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {hasAttributes
                    ? "Your fields are ready. Add your first item to start populating this collection."
                    : "Start by adding your first item, or define custom fields to structure your metadata."}
            </p>

            {hasAttributes && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                        {attributes.length}{" "}
                        {attributes.length === 1 ? "field" : "fields"} ready:
                    </span>
                    {visibleAttributes.map((attr) => (
                        <Badge
                            key={attr.id}
                            variant="secondary"
                            className="px-2 py-0.5 text-[11px] font-medium"
                        >
                            {attr.name}
                        </Badge>
                    ))}
                    {remainingCount > 0 && (
                        <Badge
                            variant="outline"
                            className="px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                            +{remainingCount} more
                        </Badge>
                    )}
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {onAddItem && (
                    <Button
                        type="button"
                        size="sm"
                        onClick={onAddItem}
                        className="h-9 gap-1.5 rounded-lg px-3.5"
                    >
                        <Plus className="size-4" />
                        Add first item
                    </Button>
                )}

                {onManageFields && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onManageFields}
                        className="h-9 gap-1.5 rounded-lg border-border/70 bg-card hover:bg-accent"
                    >
                        <SlidersHorizontal className="size-3.5" />
                        {hasAttributes ? "Edit fields" : "Define fields"}
                    </Button>
                )}
            </div>
        </div>
    );
}
