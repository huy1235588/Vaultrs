/**
 * ItemGrid — Virtualized grid display of collection items.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { FileText, Loader2, Search } from "lucide-react";
import { useItem } from "@/core/context/ItemContext";
import { useCollections } from "@/core/context/CollectionContext";
import { resolveAssetUrlSync } from "@/core/utils/assetResolver";
import type { SortField, SortOrder } from "@/core/types/common";
import {
    getDefaultVisibleAttributeKeys,
    isCardDisplayableAttribute,
} from "@/features/collections/constants/viewOptionsConfig";
import { useInfiniteItems } from "../hooks/useInfiniteItems";
import { useCoverImages } from "../hooks/useCoverImages";
import { CollectionEmptyState } from "./CollectionEmptyState";
import { ItemCard } from "./ItemCard";
import { DeleteItemDialog } from "./DeleteItemDialog";
import type { Item } from "../types";

interface ItemGridProps {
    collectionId: number;
    refreshKey?: number;
    sortField?: SortField;
    sortOrder?: SortOrder;
    filterTitle?: string;
    showItemCovers?: boolean;
    showTitleOnCard?: boolean;
    showPropertiesOnCard?: boolean;
    showDateOnCard?: boolean;
    visibleCardAttributeKeys?: string[];
    cardWidth?: number;
    cardHeight?: number;
    cardSize?: "SMALL" | "MEDIUM" | "LARGE";
    onTotalChange?: (total: number) => void;
    onAddItem?: () => void;
    onManageFields?: () => void;
}

export function ItemGrid({
    collectionId,
    refreshKey = 0,
    sortField = "created_at",
    sortOrder = "DESC",
    filterTitle,
    showItemCovers = true,
    showTitleOnCard = true,
    showPropertiesOnCard = false,
    showDateOnCard = true,
    visibleCardAttributeKeys,
    cardWidth,
    cardHeight,
    cardSize = "MEDIUM",
    onTotalChange,
    onAddItem,
    onManageFields,
}: ItemGridProps) {
    const { selectItem } = useItem();
    const { selectedCollection, attributes } = useCollections();

    const effectiveCardWidth =
        cardWidth ?? (cardSize === "SMALL" ? 160 : cardSize === "LARGE" ? 260 : 200);
    const effectiveCardHeight =
        cardHeight ?? (cardSize === "SMALL" ? 220 : cardSize === "LARGE" ? 360 : 280);

    const {
        items,
        hasMore,
        total,
        isLoading,
        isFetchingMore,
        error,
        loadMore,
        reset,
    } = useInfiniteItems({
        collectionId,
        batchSize: 60,
        refreshKey,
        sortField,
        sortOrder,
        filterTitle: filterTitle || undefined,
    });
    const { getCover, loadCovers, clearCovers } = useCoverImages();
    const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
    const [columnCount, setColumnCount] = useState(4);
    const [scrollMargin, setScrollMargin] = useState(0);

    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        onTotalChange?.(total);
    }, [total, onTotalChange]);

    useEffect(() => {
        clearCovers();
    }, [collectionId, sortField, sortOrder, filterTitle]); // eslint-disable-line react-hooks/exhaustive-deps

    useLayoutEffect(() => {
        const listEl = listRef.current;
        const mainEl = document.getElementById("main-content");
        if (!listEl || !mainEl) return;

        const updateMetrics = () => {
            const width = listEl.clientWidth;
            const gap = 16;
            const cols = Math.max(
                1,
                Math.min(10, Math.floor((width + gap) / (effectiveCardWidth + gap))),
            );
            setColumnCount(cols);

            const nextMargin =
                listEl.getBoundingClientRect().top -
                mainEl.getBoundingClientRect().top +
                mainEl.scrollTop;
            setScrollMargin((prev) =>
                Math.abs(prev - nextMargin) > 1 ? nextMargin : prev,
            );
        };

        updateMetrics();

        const observer = new ResizeObserver(updateMetrics);
        observer.observe(listEl);
        observer.observe(mainEl);
        return () => observer.disconnect();
    }, [effectiveCardWidth, items.length]);

    const rowCount = Math.ceil(items.length / columnCount);

    const supportedAttributes = attributes.filter(isCardDisplayableAttribute);
    const activeAttrKeys =
        visibleCardAttributeKeys !== undefined
            ? visibleCardAttributeKeys
            : getDefaultVisibleAttributeKeys(attributes, 2);
    const effectiveNonRatingAttrCount = showPropertiesOnCard
        ? supportedAttributes.filter((attr) => {
              if (!activeAttrKeys.includes(attr.key)) return false;
              const k = attr.key.toLowerCase();
              const n = attr.name.toLowerCase();
              return !(
                  k.includes("rating") ||
                  n.includes("rating") ||
                  k.includes("score")
              );
          }).length
        : 0;

    const effectiveShowTitle = showItemCovers ? showTitleOnCard : true;
    const hasAttrsRow = effectiveNonRatingAttrCount > 0;
    const activeBlocks =
        (effectiveShowTitle ? 1 : 0) +
        (hasAttrsRow ? 1 : 0) +
        (showDateOnCard ? 1 : 0);
    const extraInfoHeight =
        activeBlocks === 0
            ? 0
            : 24 +
              (effectiveShowTitle ? 20 : 0) +
              (hasAttrsRow ? 28 : 0) +
              (showDateOnCard ? 18 : 0) +
              Math.max(0, activeBlocks - 1) * 6;
    const estimatedRowHeight =
        (showItemCovers
            ? effectiveCardHeight + extraInfoHeight
            : extraInfoHeight + 12) + 16;

    const rowVirtualizer = useVirtualizer({
        count: rowCount,
        getScrollElement: () => document.getElementById("main-content"),
        estimateSize: () => estimatedRowHeight,
        scrollMargin,
        overscan: 3,
    });

    useEffect(() => {
        rowVirtualizer.measure();
    }, [rowVirtualizer, estimatedRowHeight, columnCount]);

    useEffect(() => {
        reset();
    }, [collectionId, sortField, sortOrder, filterTitle, reset]);

    useEffect(() => {
        const virtualItems = rowVirtualizer.getVirtualItems();
        if (virtualItems.length === 0) return;

        const lastVirtRow = virtualItems[virtualItems.length - 1];
        if (!lastVirtRow) return;

        if (lastVirtRow.index >= rowCount - 3 && hasMore && !isFetchingMore) {
            loadMore();
        }
    }, [rowVirtualizer, rowCount, hasMore, isFetchingMore, loadMore]);

    useEffect(() => {
        if (!showItemCovers) return;
        const virtualItems = rowVirtualizer.getVirtualItems();
        if (virtualItems.length === 0) return;

        const visibleIds: number[] = [];
        for (const vRow of virtualItems) {
            const startIndex = vRow.index * columnCount;
            const rowItems = items.slice(startIndex, startIndex + columnCount);
            for (const item of rowItems) {
                visibleIds.push(item.id);
            }
        }

        if (visibleIds.length > 0) {
            loadCovers(visibleIds);
        }
    }, [showItemCovers, rowVirtualizer, items, columnCount, loadCovers]);

    const collectionIcon = selectedCollection?.icon ?? undefined;

    if (error && items.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <FileText className="size-6" />
                </div>
                <div className="space-y-1">
                    <p className="text-sm font-medium text-destructive">
                        Failed to load items
                    </p>
                    <p className="text-xs text-muted-foreground">{error}</p>
                </div>
            </div>
        );
    }

    if (isLoading && items.length === 0) {
        return (
            <div className="flex items-center justify-center py-16">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    Loading items...
                </div>
            </div>
        );
    }

    if (items.length === 0 && filterTitle && filterTitle.trim().length > 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                    <Search className="size-6 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                        No matching items
                    </p>
                    <p className="text-xs text-muted-foreground">
                        No items match &ldquo;{filterTitle}&rdquo;. Try a different search term.
                    </p>
                </div>
            </div>
        );
    }

    if (!isLoading && items.length === 0) {
        return (
            <CollectionEmptyState
                attributes={attributes}
                onAddItem={onAddItem}
                onManageFields={onManageFields}
            />
        );
    }

    const activeScrollMargin = rowVirtualizer.options.scrollMargin ?? 0;

    return (
        <div className="flex flex-col gap-3 pb-8">
            <div ref={listRef}>
                <div
                    style={{
                        height: `${rowVirtualizer.getTotalSize()}px`,
                        width: "100%",
                        position: "relative",
                    }}
                >
                    {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                        const startIndex = virtualRow.index * columnCount;
                        const rowItems = items.slice(
                            startIndex,
                            startIndex + columnCount,
                        );

                        return (
                            <div
                                key={virtualRow.index}
                                className="absolute left-0 w-full"
                                style={{
                                    height: `${virtualRow.size}px`,
                                    transform: `translateY(${virtualRow.start - activeScrollMargin}px)`,
                                    padding: "0 0 16px 0",
                                }}
                            >
                                <div
                                    className="grid h-full gap-4"
                                    style={{
                                        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                                    }}
                                >
                                    {rowItems.map((item) => (
                                        <ItemCard
                                            key={item.id}
                                            id={item.id}
                                            title={item.title}
                                            createdAt={item.created_at}
                                            updatedAt={item.updated_at}
                                            properties={item.properties}
                                            attributes={attributes}
                                            collectionIcon={collectionIcon}
                                            cover={showItemCovers ? getCover(item.id) : null}
                                            resolveAssetUrl={resolveAssetUrlSync}
                                            showCover={showItemCovers}
                                            showTitle={effectiveShowTitle}
                                            showProperties={showPropertiesOnCard}
                                            showDate={showDateOnCard}
                                            visibleAttributeKeys={visibleCardAttributeKeys}
                                            cardHeight={effectiveCardHeight}
                                            cardSize={cardSize}
                                            onClick={() => selectItem(item.id)}
                                            onDelete={() => setDeleteTarget(item)}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {isFetchingMore && (
                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                        Loading more items...
                    </div>
                )}
            </div>

            {deleteTarget && (
                <DeleteItemDialog
                    itemId={deleteTarget.id}
                    itemTitle={deleteTarget.title}
                    open={!!deleteTarget}
                    onOpenChange={(v) => !v && setDeleteTarget(null)}
                    onDeleted={() => {
                        setDeleteTarget(null);
                        reset();
                    }}
                />
            )}
        </div>
    );
}

export default ItemGrid;
