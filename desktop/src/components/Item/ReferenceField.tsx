/**
 * ReferenceField — Component for selecting and displaying cross-collection item references.
 *
 * Renders a list of referenced items as interactive badges (with collection icon + title),
 * a "Browse" button that opens an ItemPickerModal, and remove buttons on each badge.
 *
 * UX notes:
 *  - Each selected ID renders its own chip independently: while it's resolving it shows a
 *    skeleton, and if resolution ever fails it falls back to a plain "Item #id" chip that can
 *    still be removed.
 *  - The ItemPickerModal is pre-seeded with the current selection and already-resolved items
 *    so the footer mini-list appears instantly without an extra fetch.
 *  - `allowMultiple` (default true) controls whether the modal allows multiple checkboxes.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GitBranch, Loader2, TableProperties, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import * as relationService from "@/core/api/relationService";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import type { ReferencedItem } from "@/core/types/common";
import { cn } from "@/lib/utils";
import { ItemPickerModal } from "./ItemPickerModal";

interface ReferenceFieldProps {
    /** Attribute key (property key in item JSON). */
    attributeKey: string;
    /** Target collection ID to search within. */
    targetCollectionId: number;
    /** Current value — array of item IDs. */
    value: number[] | null;
    /** Callback when references change. */
    onChange: (value: number[]) => void;
    /** Whether the user can pick multiple items (default: true). */
    allowMultiple?: boolean;
    className?: string;
}

export function ReferenceField({
    attributeKey,
    targetCollectionId,
    value,
    onChange,
    allowMultiple = true,
    className,
}: ReferenceFieldProps) {
    const { collections } = useCollections();
    const { selectedItem } = useItem();

    const [resolvedItems, setResolvedItems] = useState<ReferencedItem[]>([]);
    const [loading, setLoading] = useState(false);

    // Cache of resolved items by ID to prevent stale SQLite queries from overwriting optimistic local state
    const itemCacheRef = useRef<Map<number, ReferencedItem>>(new Map());
    const prevItemIdRef = useRef<number | null>(selectedItem?.id ?? null);

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);

    const selectedIds = useMemo(() => (Array.isArray(value) ? value : []), [value]);
    const selectedIdsKey = useMemo(() => JSON.stringify(selectedIds), [selectedIds]);
    const targetCollection = collections.find((c) => c.id === targetCollectionId);

    // Reset item cache when selected item changes
    useEffect(() => {
        if (selectedItem?.id !== prevItemIdRef.current) {
            prevItemIdRef.current = selectedItem?.id ?? null;
            itemCacheRef.current.clear();
        }
    }, [selectedItem?.id]);

    // Resolve referenced items when value changes
    useEffect(() => {
        if (selectedIds.length === 0) {
            setResolvedItems([]);
            return;
        }

        // Check which IDs are missing from local cache
        const missingIds = selectedIds.filter((id) => !itemCacheRef.current.has(id));

        // If all IDs are already cached, sync immediately without querying SQLite
        if (missingIds.length === 0) {
            setResolvedItems(
                selectedIds
                    .map((id) => itemCacheRef.current.get(id))
                    .filter((item): item is ReferencedItem => Boolean(item)),
            );
            return;
        }

        // If some are already cached, display them immediately to prevent flicker
        const cachedAvailable = selectedIds
            .map((id) => itemCacheRef.current.get(id))
            .filter((item): item is ReferencedItem => Boolean(item));
        if (cachedAvailable.length > 0) {
            setResolvedItems(cachedAvailable);
        }

        const itemId = selectedItem?.id;
        if (!itemId) return;

        setLoading(true);
        relationService
            .resolveReferences(itemId, [attributeKey])
            .then((response) => {
                const items = response.references[attributeKey] ?? [];
                for (const it of items) {
                    itemCacheRef.current.set(it.id, it);
                }
                setResolvedItems(
                    selectedIds
                        .map((id) => itemCacheRef.current.get(id))
                        .filter((item): item is ReferencedItem => Boolean(item)),
                );
            })
            .catch((err) => {
                console.error("Failed to resolve references:", err);
                setResolvedItems(
                    selectedIds
                        .map((id) => itemCacheRef.current.get(id))
                        .filter((item): item is ReferencedItem => Boolean(item)),
                );
            })
            .finally(() => setLoading(false));
    }, [selectedItem?.id, attributeKey, selectedIds, selectedIdsKey]);

    const handleRemoveReference = useCallback(
        (itemId: number) => {
            const newIds = selectedIds.filter((id) => id !== itemId);
            setResolvedItems((prev) => prev.filter((item) => item.id !== itemId));
            onChange(newIds);
        },
        [selectedIds, onChange],
    );

    const handleModalConfirm = useCallback(
        (ids: number[]) => {
            onChange(ids);
        },
        [onChange],
    );

    return (
        <div className={cn("space-y-2", className)}>
            {/* Referenced items list — one chip per selected ID, independent of resolve state */}
            <div className="flex min-h-9 flex-wrap gap-1.5 rounded-md border bg-background/30 p-2">
                {selectedIds.length === 0 ? (
                    <span className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                        <GitBranch className="size-3" />
                        No references yet
                        {targetCollection && (
                            <span>
                                — add items from{" "}
                                <strong className="font-medium text-foreground">
                                    {targetCollection.name}
                                </strong>
                            </span>
                        )}
                    </span>
                ) : (
                    selectedIds.map((id) => {
                        const item = resolvedItems.find((r) => r.id === id);

                        // Still resolving (or resolution failed): show a lightweight, still-removable chip
                        if (!item) {
                            return loading ? (
                                <span
                                    key={id}
                                    className="h-6 w-20 animate-pulse rounded-full bg-muted/60"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Badge
                                    key={id}
                                    variant="secondary"
                                    className="gap-1 pr-1 text-xs text-muted-foreground"
                                >
                                    <GitBranch className="size-3" />
                                    Item #{id}
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveReference(id);
                                        }}
                                        aria-label={`Remove reference to item ${id}`}
                                        className="ml-0.5 rounded-full p-0.5 opacity-50 transition-all hover:bg-destructive/20 hover:text-destructive hover:opacity-100"
                                    >
                                        <X className="size-2.5" />
                                    </button>
                                </Badge>
                            );
                        }

                        return (
                            <Tooltip key={id}>
                                <TooltipTrigger asChild>
                                    <Badge
                                        variant="secondary"
                                        className="group/badge cursor-default gap-1 pr-1 text-xs transition-colors"
                                    >
                                        <span className="text-sm leading-none">
                                            {item.collection_icon || "??"}
                                        </span>
                                        <span className="max-w-[140px] truncate font-medium">
                                            {item.title}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleRemoveReference(item.id);
                                            }}
                                            aria-label={`Remove reference to ${item.title}`}
                                            className="ml-0.5 rounded-full p-0.5 opacity-50 transition-all hover:bg-destructive/20 hover:text-destructive hover:opacity-100"
                                        >
                                            <X className="size-2.5" />
                                        </button>
                                    </Badge>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">
                                    <span className="text-xs">
                                        {item.collection_name} ? {item.title}
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                        );
                    })
                )}
            </div>

            {/* Browse button */}
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setModalOpen(true)}
            >
                {loading ? (
                    <Loader2 className="size-3 animate-spin" />
                ) : (
                    <TableProperties className="size-3" />
                )}
                Browse
                {targetCollection && (
                    <span className="text-muted-foreground">
                        {targetCollection.icon || "??"} {targetCollection.name}
                    </span>
                )}
            </Button>

            {/* Item Picker Modal */}
            <ItemPickerModal
                open={modalOpen}
                onOpenChange={setModalOpen}
                targetCollectionId={targetCollectionId}
                targetCollectionName={targetCollection?.name}
                targetCollectionIcon={targetCollection?.icon}
                value={selectedIds}
                resolvedItems={resolvedItems}
                allowMultiple={allowMultiple}
                onConfirm={handleModalConfirm}
            />
        </div>
    );
}
