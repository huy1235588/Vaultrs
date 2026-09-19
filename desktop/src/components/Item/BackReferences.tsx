/**
 * BackReferences — Panel showing items from other collections that reference the current item.
 *
 * Displayed in the ItemDetailPage sidebar to reveal reverse relationships
 * (e.g., which Films reference a given Actor), complete with cover thumbnails
 * and direct click navigation.
 */
import { useEffect, useState } from "react";
import { ArrowUpRight, GitBranch, Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useItem } from "@/core/context/ItemContext";
import * as relationService from "@/core/api/relationService";
import * as assetService from "@/core/api/assetService";
import { resolveAssetUrlSync } from "@/core/utils/assetResolver";
import type { Asset, BackReference } from "@/core/types/common";
import { cn } from "@/lib/utils";

interface BackReferencesProps {
    /** Item ID to look up back-references for. */
    itemId: number;
    className?: string;
}

function getCoverUrl(asset: Asset | null): string | null {
    if (!asset || asset.state !== "READY") return null;
    if (asset.source_type === "REMOTE" && asset.source_url) {
        return asset.source_url;
    }
    const path = asset.thumbnail_path || asset.relative_path;
    return path ? resolveAssetUrlSync(path) : null;
}

export function BackReferences({ itemId, className }: BackReferencesProps) {
    const { selectItem } = useItem();
    const [backRefs, setBackRefs] = useState<BackReference[]>([]);
    const [covers, setCovers] = useState<Record<number, Asset | null>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setLoading(true);
        setError(null);

        relationService
            .getBackReferences(itemId)
            .then(async (refs) => {
                setBackRefs(refs);

                if (refs.length > 0) {
                    try {
                        const uniqueIds = Array.from(new Set(refs.map((r) => r.item_id)));
                        const batch = await assetService.getCoversBatch(uniqueIds);
                        setCovers(batch);
                    } catch (err) {
                        console.error("Failed to load back-reference covers:", err);
                    }
                }
            })
            .catch((err) => {
                console.error("Failed to load back-references:", err);
                setError("Failed to load references");
            })
            .finally(() => setLoading(false));
    }, [itemId]);

    // Group back-references by source collection
    const grouped = backRefs.reduce<
        Record<string, { name: string; icon: string | null; items: BackReference[] }>
    >((acc, ref_) => {
        const key = `${ref_.collection_id}`;
        if (!acc[key]) {
            acc[key] = {
                name: ref_.collection_name,
                icon: ref_.collection_icon,
                items: [],
            };
        }
        acc[key].items.push(ref_);
        return acc;
    }, {});

    const hasBackRefs = backRefs.length > 0;

    return (
        <div className={cn("space-y-3", className)}>
            <div className="flex items-center gap-2">
                <GitBranch className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Referenced By</h3>
                {hasBackRefs && (
                    <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">
                        {backRefs.length}
                    </span>
                )}
            </div>

            <Separator />

            {loading ? (
                <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" />
                    Loading references...
                </div>
            ) : error ? (
                <p className="py-2 text-xs text-destructive">{error}</p>
            ) : !hasBackRefs ? (
                <p className="py-2 text-xs italic text-muted-foreground">
                    No items reference this entry yet.
                </p>
            ) : (
                <div className="space-y-3">
                    {Object.entries(grouped).map(([collId, group]) => (
                        <div key={collId} className="space-y-1.5">
                            {/* Collection header */}
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                <span className="text-sm leading-none">
                                    {group.icon || "📁"}
                                </span>
                                {group.name}
                            </div>

                            {/* Items in this collection */}
                            <div className="space-y-1">
                                {group.items.map((ref_) => {
                                    const coverAsset = covers[ref_.item_id] ?? null;
                                    const coverUrl = getCoverUrl(coverAsset);

                                    return (
                                        <button
                                            key={`${ref_.item_id}-${ref_.attribute_name}`}
                                            type="button"
                                            onClick={() => selectItem(ref_.item_id, false, true)}
                                            className="group flex w-full items-center gap-2.5 rounded-lg border border-border/40 bg-card/40 p-1.5 text-left text-xs transition-all hover:border-primary/40 hover:bg-accent/50"
                                            title={`via "${ref_.attribute_name}" field`}
                                        >
                                            {/* Thumbnail 32x32 */}
                                            <div className="relative size-8 shrink-0 overflow-hidden rounded-md border border-border/50 bg-muted/40 flex items-center justify-center">
                                                {coverUrl ? (
                                                    <img
                                                        src={coverUrl}
                                                        alt=""
                                                        className="size-full object-cover"
                                                    />
                                                ) : (
                                                    <span className="text-sm select-none opacity-80">
                                                        {group.icon || "📁"}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Titles */}
                                            <div className="flex-1 min-w-0">
                                                <div className="truncate font-semibold text-foreground group-hover:text-primary transition-colors">
                                                    {ref_.item_title}
                                                </div>
                                                <div className="truncate text-[10px] text-muted-foreground">
                                                    via &ldquo;{ref_.attribute_name}&rdquo;
                                                </div>
                                            </div>

                                            <ArrowUpRight className="size-3.5 flex-shrink-0 text-muted-foreground/40 transition-all group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
