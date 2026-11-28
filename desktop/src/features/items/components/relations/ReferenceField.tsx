/**
 * ReferenceField — Component for selecting and displaying cross-collection item references.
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
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { CollectionIcon } from "@/features/collections/components/CollectionIcon";
import { cn } from "@/lib/utils";
import * as relationService from "../../api/relationService";
import type { ReferencedItem } from "../../types";
import { ItemPickerModal } from "./ItemPickerModal";

interface ReferenceFieldProps {
    attributeKey: string;
    targetCollectionId: number;
    value: number[] | null;
    onChange: (value: number[]) => void;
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

    const itemCacheRef = useRef<Map<number, ReferencedItem>>(new Map());
    const prevItemIdRef = useRef<number | null>(selectedItem?.id ?? null);

    const [modalOpen, setModalOpen] = useState(false);

    const selectedIds = useMemo(() => (Array.isArray(value) ? value : []), [value]);
    const selectedIdsKey = useMemo(() => JSON.stringify(selectedIds), [selectedIds]);
    const targetCollection = collections.find((c) => c.id === targetCollectionId);

    useEffect(() => {
        if (selectedItem?.id !== prevItemIdRef.current) {
            prevItemIdRef.current = selectedItem?.id ?? null;
            itemCacheRef.current.clear();
        }
    }, [selectedItem?.id]);

    useEffect(() => {
        if (selectedIds.length === 0) {
            setResolvedItems([]);
            return;
        }

        const missingIds = selectedIds.filter((id) => !itemCacheRef.current.has(id));

        if (missingIds.length === 0) {
            setResolvedItems(
                selectedIds
                    .map((id) => itemCacheRef.current.get(id))
                    .filter((item): item is ReferencedItem => Boolean(item)),
            );
            return;
        }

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
            <div className="flex min-h-9 flex-wrap gap-1.5 rounded-md border bg-background/30 p-2">
                {selectedIds.length === 0 ? (
                    <span className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                        <GitBranch className="size-3" />
                        No references yet
                        {targetCollection && (
                            <span>
                                {" "}add items from{" "}
                                <strong className="font-medium text-foreground">
                                    {targetCollection.name}
                                </strong>
                            </span>
                        )}
                    </span>
                ) : (
                    selectedIds.map((id) => {
                        const item = resolvedItems.find((r) => r.id === id);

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
                                        className="group/badge cursor-default gap-1.5 pr-1 text-xs transition-colors"
                                    >
                                        <CollectionIcon
                                            icon={item.collection_icon}
                                            fallbackSeed={item.collection_name}
                                            size="xs"
                                            className="size-4 rounded"
                                        />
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
                                        {item.collection_name} → {item.title}
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                        );
                    })
                )}
            </div>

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
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <CollectionIcon
                            icon={targetCollection.icon}
                            coverPath={targetCollection.cover_path}
                            coverPositionX={targetCollection.cover_position_x}
                            coverPositionY={targetCollection.cover_position_y}
                            coverZoom={targetCollection.cover_zoom}
                            iconPositionX={targetCollection.icon_position_x}
                            iconPositionY={targetCollection.icon_position_y}
                            coverGradient={targetCollection.cover_gradient}
                            fallbackSeed={targetCollection.name}
                            size="xs"
                            className="size-4 rounded"
                        />
                        {targetCollection.name}
                    </span>
                )}
            </Button>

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
