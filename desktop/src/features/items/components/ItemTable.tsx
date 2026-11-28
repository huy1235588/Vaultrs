/**
 * ItemTable — Virtualized table displaying items with infinite scroll.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    ChevronRight,
    ImageIcon,
    Loader2,
    SearchX,
    Trash2,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    isAnimatedImageAsset,
    resolveAssetUrlSync,
} from "@/core/utils/assetResolver";
import { cn } from "@/lib/utils";
import type { SortField, SortOrder } from "@/core/types/common";
import { useInfiniteItems } from "../hooks/useInfiniteItems";
import { useCoverImages } from "../hooks/useCoverImages";
import { CollectionEmptyState } from "./CollectionEmptyState";
import { DeleteItemDialog } from "./DeleteItemDialog";
import type { Asset, Item } from "../types";

interface ItemTableProps {
    collectionId: number;
    refreshKey?: number;
    sortField?: SortField;
    sortOrder?: SortOrder;
    filterTitle?: string;
    showItemCovers?: boolean;
    onSortChange?: (field: SortField, order: SortOrder) => void;
    onTotalChange?: (total: number) => void;
    onAddItem?: () => void;
    onManageFields?: () => void;
}

const ROW_HEIGHT = 48;

function formatDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function getThumbnailUrl(cover: Asset | null | undefined): string | null {
    if (!cover || cover.state !== "READY") return null;
    if (cover.source_type === "REMOTE" && cover.source_url) return cover.source_url;
    if (isAnimatedImageAsset(cover) && cover.relative_path) {
        return resolveAssetUrlSync(cover.relative_path);
    }
    if (cover.thumbnail_path) return resolveAssetUrlSync(cover.thumbnail_path);
    if (cover.relative_path) return resolveAssetUrlSync(cover.relative_path);
    return null;
}

function SortableHeader({
    label,
    field,
    activeField,
    activeOrder,
    onSort,
    className,
}: {
    label: string;
    field: SortField;
    activeField: SortField;
    activeOrder: SortOrder;
    onSort: (field: SortField, order: SortOrder) => void;
    className?: string;
}) {
    const isActive = activeField === field;
    const SortIcon = isActive && activeOrder === "ASC" ? ArrowUp : ArrowDown;

    const handleClick = () => {
        if (isActive) {
            onSort(field, activeOrder === "ASC" ? "DESC" : "ASC");
        } else {
            const defaultOrder = field === "title" ? "ASC" : "DESC";
            onSort(field, defaultOrder);
        }
    };

    return (
        <button
            type="button"
            onClick={handleClick}
            className={cn(
                "group/sort flex items-center gap-1 text-xs font-medium transition-colors",
                isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                className,
            )}
        >
            {label}
            <SortIcon
                className={cn(
                    "size-3 transition-opacity",
                    isActive
                        ? "opacity-100"
                        : "opacity-0 group-hover/sort:opacity-50",
                )}
            />
        </button>
    );
}

export function ItemTable({
    collectionId,
    refreshKey = 0,
    sortField = "created_at",
    sortOrder = "DESC",
    filterTitle,
    showItemCovers = true,
    onSortChange,
    onTotalChange,
    onAddItem,
    onManageFields,
}: ItemTableProps) {
    const { attributes } = useCollections();
    const { selectItem } = useItem();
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
        refreshKey,
        sortField,
        sortOrder,
        filterTitle: filterTitle || undefined,
    });
    const { getCover, loadCovers, clearCovers } = useCoverImages();
    const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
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

        const updateMargin = () => {
            const nextMargin =
                listEl.getBoundingClientRect().top -
                mainEl.getBoundingClientRect().top +
                mainEl.scrollTop;
            setScrollMargin((prev) =>
                Math.abs(prev - nextMargin) > 1 ? nextMargin : prev,
            );
        };

        updateMargin();

        const observer = new ResizeObserver(updateMargin);
        observer.observe(listEl);
        observer.observe(mainEl);
        return () => observer.disconnect();
    }, [items.length]);

    const rowVirtualizer = useVirtualizer({
        count: items.length,
        getScrollElement: () => document.getElementById("main-content"),
        estimateSize: () => ROW_HEIGHT,
        scrollMargin,
        overscan: 10,
    });

    const virtualItems = rowVirtualizer.getVirtualItems();

    useEffect(() => {
        if (virtualItems.length === 0) return;

        const lastItem = virtualItems[virtualItems.length - 1];
        if (!lastItem) return;

        if (lastItem.index >= items.length - 10 && hasMore && !isFetchingMore) {
            loadMore();
        }
    }, [virtualItems, items.length, hasMore, isFetchingMore, loadMore]);

    useEffect(() => {
        if (!showItemCovers || virtualItems.length === 0) return;

        const visibleIds = virtualItems
            .map((vRow) => items[vRow.index]?.id)
            .filter((id): id is number => id !== undefined);

        if (visibleIds.length > 0) {
            loadCovers(visibleIds);
        }
    }, [showItemCovers, virtualItems, items, loadCovers]);

    const handleSort = (field: SortField, order: SortOrder) => {
        onSortChange?.(field, order);
    };

    const isFiltering = filterTitle && filterTitle.trim().length > 0;

    if (isLoading && items.length === 0) {
        return (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-panel">
                <div className="border-b border-border/70 bg-card/70 px-4 py-3">
                    <div className="h-3 w-24 rounded-md bg-input-surface animate-shimmer" />
                </div>
                <div className="divide-y divide-border/40">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="flex items-center gap-4 px-4 py-3.5" style={{ animationDelay: `${i * 60}ms` }}>
                            {showItemCovers && (
                                <div className="size-8 shrink-0 rounded-lg bg-input-surface animate-shimmer" />
                            )}
                            <div className="h-3.5 flex-1 rounded-md bg-input-surface animate-shimmer" />
                            <div className="hidden h-3.5 w-20 rounded-md bg-input-surface/70 animate-shimmer sm:block" />
                            <div className="hidden h-3.5 w-20 rounded-md bg-input-surface/70 animate-shimmer sm:block" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (error && items.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertCircle className="size-5" />
                </div>
                <p className="text-sm text-destructive">{error}</p>
                <Button variant="outline" size="sm" onClick={reset}>
                    Try again
                </Button>
            </div>
        );
    }

    if (!isLoading && items.length === 0 && isFiltering) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-muted">
                    <SearchX className="size-7 text-muted-foreground" />
                </div>
                <div>
                    <p className="text-sm font-medium text-foreground">
                        No matching items
                    </p>
                    <p className="text-xs text-muted-foreground">
                        No items match &ldquo;{filterTitle}&rdquo;. Try a
                        different search term.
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
            <div className="overflow-hidden rounded-xl border border-border/70 bg-panel">
                <div className="flex items-center border-b border-border/70 bg-card/70 px-4 py-2.5">
                    {showItemCovers && <span className="w-11 shrink-0" />}
                    <div className="flex-1">
                        <SortableHeader
                            label="Title"
                            field="title"
                            activeField={sortField}
                            activeOrder={sortOrder}
                            onSort={handleSort}
                        />
                    </div>
                    <div className="hidden w-32 sm:block">
                        <SortableHeader
                            label="Created"
                            field="created_at"
                            activeField={sortField}
                            activeOrder={sortOrder}
                            onSort={handleSort}
                        />
                    </div>
                    <div className="hidden w-32 sm:block">
                        <SortableHeader
                            label="Updated"
                            field="updated_at"
                            activeField={sortField}
                            activeOrder={sortOrder}
                            onSort={handleSort}
                        />
                    </div>
                    <span className="w-16" />
                </div>

                <div ref={listRef}>
                    <div
                        style={{
                            height: `${rowVirtualizer.getTotalSize()}px`,
                            width: "100%",
                            position: "relative",
                        }}
                    >
                        {virtualItems.map((virtualRow) => {
                            const item = items[virtualRow.index];
                            if (!item) return null;

                            const cover = showItemCovers
                                ? getCover(item.id)
                                : null;
                            const thumbUrl = showItemCovers
                                ? getThumbnailUrl(cover)
                                : null;

                            return (
                                <div
                                    key={item.id}
                                    className="group absolute left-0 flex w-full cursor-pointer items-center border-b border-border/40 px-4 transition-colors duration-150 hover:bg-card"
                                    style={{
                                        height: `${virtualRow.size}px`,
                                        transform: `translateY(${virtualRow.start - activeScrollMargin}px)`,
                                    }}
                                    onClick={() => selectItem(item.id)}
                                >
                                    {showItemCovers && (
                                        <div className="mr-3 flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-input-surface">
                                            {thumbUrl ? (
                                                <img
                                                    src={thumbUrl}
                                                    alt=""
                                                    className="size-8 rounded-lg object-cover"
                                                    draggable={false}
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <ImageIcon className="size-3.5 text-muted-foreground/50" />
                                            )}
                                        </div>
                                    )}

                                    <span className="flex-1 truncate text-sm font-semibold text-foreground group-hover:text-primary/90 transition-colors duration-200">
                                        {item.title}
                                    </span>

                                    <span className="hidden w-32 text-xs tabular-nums text-muted-foreground sm:block">
                                        {formatDate(item.created_at)}
                                    </span>

                                    <span className="hidden w-32 text-xs tabular-nums text-muted-foreground sm:block">
                                        {formatDate(item.updated_at)}
                                    </span>

                                    <div
                                        className="flex w-16 items-center justify-end gap-1"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-xs"
                                                    className="text-destructive opacity-0 transition-opacity hover:bg-destructive/10 group-hover:opacity-100"
                                                    onClick={() => setDeleteTarget(item)}
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent side="left">Delete item</TooltipContent>
                                        </Tooltip>
                                        <ChevronRight className="size-4 shrink-0 text-muted-foreground/40 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {isFetchingMore && (
                        <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                            <Loader2 className="size-3.5 animate-spin" />
                            Loading more items...
                        </div>
                    )}
                </div>
            </div>

            {deleteTarget && (
                <DeleteItemDialog
                    itemId={deleteTarget.id}
                    itemTitle={deleteTarget.title}
                    open={!!deleteTarget}
                    onOpenChange={(open) => !open && setDeleteTarget(null)}
                    onDeleted={() => {
                        setDeleteTarget(null);
                        reset();
                    }}
                />
            )}
        </div>
    );
}

export default ItemTable;
