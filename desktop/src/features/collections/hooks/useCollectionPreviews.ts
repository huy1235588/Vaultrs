/**
 * useCollectionPreviews — Batch-loads up to 4 recent items and cover thumbnails
 * for each populated collection to render rich visual previews on the Collections Overview.
 */
import { useEffect, useState } from "react";
import {
    initAssetResolver,
    isAnimatedImageAsset,
    resolveAssetUrlSync,
} from "@/core/utils/assetResolver";
import * as assetService from "@/features/items/api/assetService";
import * as itemService from "@/features/items/api/itemService";
import type { Asset } from "@/features/items/types";
import type { Collection } from "../types";

export interface CollectionPreviewData {
    coverUrls: string[];
    itemTitles: string[];
}

function resolveCoverUrl(cover: Asset | null | undefined): string | null {
    if (!cover || (cover.state !== "READY" && cover.state !== "CACHED")) {
        return null;
    }
    if (isAnimatedImageAsset(cover)) {
        if (cover.source_type === "REMOTE" && cover.source_url) {
            return cover.source_url;
        }
        if (cover.relative_path) {
            const url = resolveAssetUrlSync(cover.relative_path);
            if (url) return url;
        }
        if (cover.local_cache_path) {
            const url = resolveAssetUrlSync(cover.local_cache_path);
            if (url) return url;
        }
    }
    if (cover.thumbnail_path) {
        const url = resolveAssetUrlSync(cover.thumbnail_path);
        if (url) return url;
    }
    if (cover.local_cache_path) {
        const url = resolveAssetUrlSync(cover.local_cache_path);
        if (url) return url;
    }
    if (cover.relative_path) {
        const url = resolveAssetUrlSync(cover.relative_path);
        if (url) return url;
    }
    if (cover.source_type === "REMOTE" && cover.source_url) {
        return cover.source_url;
    }
    return null;
}

export function useCollectionPreviews(collections: Collection[]) {
    const [previews, setPreviews] = useState<
        Record<number, CollectionPreviewData>
    >({});

    useEffect(() => {
        const populated = collections.filter((c) => (c.item_count ?? 0) > 0);
        if (populated.length === 0) {
            setPreviews({});
            return;
        }

        let cancelled = false;

        async function load() {
            try {
                await initAssetResolver();

                const itemResponses = await Promise.all(
                    populated.map(async (col) => {
                        const res = await itemService.getItemsCursor(col.id, {
                            limit: 4,
                            sort_field: "updated_at",
                            sort_order: "DESC",
                        });
                        return { collectionId: col.id, items: res.data };
                    }),
                );

                if (cancelled) return;

                const allItemIds = itemResponses.flatMap((entry) =>
                    entry.items.map((item) => item.id),
                );

                const coverMap =
                    allItemIds.length > 0
                        ? await assetService.getCoversBatch(allItemIds)
                        : {};

                if (cancelled) return;

                const next: Record<number, CollectionPreviewData> = {};
                for (const entry of itemResponses) {
                    const coverUrls: string[] = [];
                    const itemTitles: string[] = [];

                    for (const item of entry.items) {
                        itemTitles.push(item.title);
                        const url = resolveCoverUrl(coverMap[item.id]);
                        if (url && coverUrls.length < 3) {
                            coverUrls.push(url);
                        }
                    }

                    next[entry.collectionId] = { coverUrls, itemTitles };
                }

                setPreviews(next);
            } catch (err) {
                console.warn("Failed to load collection previews:", err);
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [collections]);

    return previews;
}
