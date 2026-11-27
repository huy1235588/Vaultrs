/**
 * useInfiniteItems — Hook for cursor-based infinite scrolling of items.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { SortField, SortOrder } from "@/core/types/common";
import * as itemService from "../api/itemService";
import type { Item } from "../types";

const BATCH_SIZE = 50;

interface UseInfiniteItemsOptions {
    collectionId: number;
    batchSize?: number;
    refreshKey?: number;
    sortField?: SortField;
    sortOrder?: SortOrder;
    filterTitle?: string;
}

interface UseInfiniteItemsResult {
    items: Item[];
    hasMore: boolean;
    total: number;
    isLoading: boolean;
    isFetchingMore: boolean;
    error: string | null;
    loadMore: () => void;
    reset: () => void;
}

function getSortValue(item: Item, sortField: SortField): string {
    switch (sortField) {
        case "title":
            return item.title;
        case "created_at":
            return String(item.created_at);
        case "updated_at":
            return String(item.updated_at);
        default:
            return String(item.created_at);
    }
}

export function useInfiniteItems({
    collectionId,
    batchSize = BATCH_SIZE,
    refreshKey = 0,
    sortField = "created_at",
    sortOrder = "DESC",
    filterTitle,
}: UseInfiniteItemsOptions): UseInfiniteItemsResult {
    const [items, setItems] = useState<Item[]>([]);
    const [hasMore, setHasMore] = useState(true);
    const [total, setTotal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchingRef = useRef(false);
    const paramsRef = useRef({ collectionId, sortField, sortOrder, filterTitle });

    paramsRef.current = { collectionId, sortField, sortOrder, filterTitle };

    const fetchBatch = useCallback(
        async (
            afterId?: number,
            afterSortValue?: string,
            isInitial = false,
        ) => {
            if (fetchingRef.current) return;
            fetchingRef.current = true;

            if (isInitial) {
                setIsLoading(true);
            } else {
                setIsFetchingMore(true);
            }
            setError(null);

            const snapshot = { ...paramsRef.current };

            try {
                const response = await itemService.getItemsCursor(
                    collectionId,
                    {
                        after_id: afterId,
                        after_sort_value: afterSortValue,
                        limit: batchSize,
                        sort_field: sortField,
                        sort_order: sortOrder,
                        filter_title: filterTitle || undefined,
                    },
                );

                const current = paramsRef.current;
                if (
                    current.collectionId !== snapshot.collectionId ||
                    current.sortField !== snapshot.sortField ||
                    current.sortOrder !== snapshot.sortOrder ||
                    current.filterTitle !== snapshot.filterTitle
                ) {
                    return;
                }

                if (isInitial) {
                    setItems(response.data);
                } else {
                    setItems((prev) => [...prev, ...response.data]);
                }
                setHasMore(response.has_more);
                setTotal(response.total);
            } catch (err) {
                const message =
                    err instanceof Error
                        ? err.message
                        : "Failed to load items";
                setError(message);
            } finally {
                setIsLoading(false);
                setIsFetchingMore(false);
                fetchingRef.current = false;
            }
        },
        [collectionId, batchSize, sortField, sortOrder, filterTitle],
    );

    const loadMore = useCallback(() => {
        if (!hasMore || fetchingRef.current) return;
        const lastItem = items[items.length - 1];
        if (lastItem) {
            const sortValue = getSortValue(lastItem, sortField);
            fetchBatch(lastItem.id, sortValue);
        }
    }, [items, hasMore, fetchBatch, sortField]);

    const reset = useCallback(() => {
        setItems([]);
        setHasMore(true);
        setTotal(0);
        setError(null);
        fetchingRef.current = false;
        fetchBatch(undefined, undefined, true);
    }, [fetchBatch]);

    useEffect(() => {
        setItems([]);
        setHasMore(true);
        setTotal(0);
        setError(null);
        fetchingRef.current = false;
        fetchBatch(undefined, undefined, true);
    }, [collectionId, refreshKey, sortField, sortOrder, filterTitle]); // eslint-disable-line react-hooks/exhaustive-deps

    return {
        items,
        hasMore,
        total,
        isLoading,
        isFetchingMore,
        error,
        loadMore,
        reset,
    };
}
