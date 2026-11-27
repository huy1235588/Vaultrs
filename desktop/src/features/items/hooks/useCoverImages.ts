/**
 * useCoverImages — Hook for batch-loading cover images for item lists.
 */
import { useCallback, useRef, useState } from "react";
import * as assetService from "../api/assetService";
import type { Asset } from "../types";

interface UseCoverImagesResult {
    getCover: (itemId: number) => Asset | null | undefined;
    loadCovers: (itemIds: number[]) => void;
    clearCovers: () => void;
}

export function useCoverImages(): UseCoverImagesResult {
    const [coverMap, setCoverMap] = useState<Map<number, Asset | null>>(
        new Map(),
    );
    const pendingRef = useRef<Set<number>>(new Set());

    const getCover = useCallback(
        (itemId: number): Asset | null | undefined => {
            return coverMap.get(itemId);
        },
        [coverMap],
    );

    const loadCovers = useCallback(
        (itemIds: number[]) => {
            const toLoad = itemIds.filter(
                (id) => !coverMap.has(id) && !pendingRef.current.has(id),
            );

            if (toLoad.length === 0) return;

            toLoad.forEach((id) => pendingRef.current.add(id));

            assetService
                .getCoversBatch(toLoad)
                .then((result) => {
                    setCoverMap((prev) => {
                        const next = new Map(prev);
                        for (const id of toLoad) {
                            next.set(id, result[id] ?? null);
                        }
                        return next;
                    });
                })
                .catch((err) => {
                    console.error("Failed to load covers:", err);
                    setCoverMap((prev) => {
                        const next = new Map(prev);
                        for (const id of toLoad) {
                            next.set(id, null);
                        }
                        return next;
                    });
                })
                .finally(() => {
                    toLoad.forEach((id) => pendingRef.current.delete(id));
                });
        },
        [coverMap],
    );

    const clearCovers = useCallback(() => {
        setCoverMap(new Map());
        pendingRef.current.clear();
    }, []);

    return { getCover, loadCovers, clearCovers };
}
