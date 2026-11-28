/**
 * ItemCard — Minimalist media-library card component for Grid view.
 */
import { useEffect, useMemo, useState } from "react";
import { ImageIcon, ImageOff, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    getDefaultVisibleAttributeKeys,
    isCardDisplayableAttribute,
} from "@/features/collections/constants/viewOptionsConfig";
import type { Attribute } from "@/features/collections/types";
import { isAnimatedImageAsset } from "@/core/utils/assetResolver";
import { isImageUrlValue } from "@/features/collections/utils/mediaDrop";
import type { Asset } from "../types";

interface ItemCardProps {
    id?: number;
    title: string;
    createdAt?: number;
    updatedAt: number;
    properties?: string | Record<string, unknown>;
    attributes?: Attribute[];
    collectionIcon?: string;
    cover?: Asset | null;
    resolveAssetUrl?: (relativePath: string) => string;
    showCover?: boolean;
    showTitle?: boolean;
    showProperties?: boolean;
    showDate?: boolean;
    visibleAttributeKeys?: string[];
    cardHeight?: number;
    cardSize?: "SMALL" | "MEDIUM" | "LARGE";
    onClick: () => void;
    onDelete: () => void;
}

function formatShortDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });
}

function formatFullDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

function getCoverUrl(
    cover: Asset,
    resolveUrl?: (path: string) => string,
): string | null {
    if (cover.source_type === "REMOTE" && cover.source_url) {
        return cover.source_url;
    }
    if (!resolveUrl) return null;
    if (isAnimatedImageAsset(cover) && cover.relative_path) {
        return resolveUrl(cover.relative_path);
    }
    if (cover.thumbnail_path) return resolveUrl(cover.thumbnail_path);
    if (cover.relative_path) return resolveUrl(cover.relative_path);
    return null;
}

interface FormattedAttr {
    key: string;
    name: string;
    value: string;
    isRating?: boolean;
}

export function ItemCard({
    title,
    updatedAt,
    properties,
    attributes = [],
    collectionIcon,
    cover,
    resolveAssetUrl,
    showCover = true,
    showTitle = true,
    showProperties = false,
    showDate = true,
    visibleAttributeKeys,
    cardHeight,
    cardSize = "MEDIUM",
    onClick,
    onDelete,
}: ItemCardProps) {
    const hasCover = cover && cover.state === "READY";
    const coverUrl = hasCover ? getCoverUrl(cover, resolveAssetUrl) : null;
    const [imageLoaded, setImageLoaded] = useState(false);
    const [imageError, setImageError] = useState(false);

    useEffect(() => {
        setImageLoaded(false);
        setImageError(false);
    }, [coverUrl]);

    const safeEmoji =
        collectionIcon && !isImageUrlValue(collectionIcon)
            ? collectionIcon
            : null;

    const parsedProps = useMemo<Record<string, unknown>>(() => {
        if (!properties) return {};
        if (typeof properties === "object") return properties;
        try {
            return JSON.parse(properties) as Record<string, unknown>;
        } catch {
            return {};
        }
    }, [properties]);

    const allowedKeySet = useMemo(() => {
        if (!showProperties) return new Set<string>();
        const keys =
            visibleAttributeKeys !== undefined
                ? visibleAttributeKeys
                : getDefaultVisibleAttributeKeys(attributes, 2);
        return new Set(keys);
    }, [showProperties, visibleAttributeKeys, attributes]);

    const displayAttrs = useMemo<FormattedAttr[]>(() => {
        if (!showProperties || !attributes.length || allowedKeySet.size === 0) {
            return [];
        }
        const result: FormattedAttr[] = [];

        for (const attr of attributes) {
            if (!isCardDisplayableAttribute(attr)) continue;
            if (!allowedKeySet.has(attr.key)) continue;

            const raw = parsedProps[attr.key];
            if (raw === undefined || raw === null || raw === "") continue;

            const keyLower = attr.key.toLowerCase();
            const nameLower = attr.name.toLowerCase();
            const isRating =
                keyLower.includes("rating") ||
                nameLower.includes("rating") ||
                keyLower.includes("score");

            let strVal = "";
            if (Array.isArray(raw)) {
                strVal = raw.join(", ");
            } else if (typeof raw === "boolean") {
                strVal = raw ? attr.name : "";
            } else {
                strVal = String(raw);
            }

            if (!strVal.trim()) continue;

            result.push({
                key: attr.key,
                name: attr.name,
                value: strVal,
                isRating,
            });
        }

        return result;
    }, [parsedProps, attributes, showProperties, allowedKeySet]);

    const ratingAttr = useMemo(
        () => displayAttrs.find((a) => a.isRating),
        [displayAttrs],
    );

    const nonRatingAttrs = useMemo(
        () => displayAttrs.filter((a) => !a.isRating),
        [displayAttrs],
    );

    const effectiveShowTitle = showCover ? showTitle : true;
    const hasFooter =
        effectiveShowTitle ||
        (showProperties && nonRatingAttrs.length > 0) ||
        showDate;

    return (
        <div
            className="group relative flex h-full cursor-pointer select-none flex-col overflow-hidden rounded-xl border border-border/70 bg-card transition-colors duration-150 hover:border-primary/50"
            onClick={onClick}
        >
            {/* ═══ Cover Area ═══ */}
            {showCover && (
                <div
                    className={cn(
                        "relative flex w-full shrink-0 items-center justify-center overflow-hidden bg-panel",
                        !cardHeight && cardSize === "SMALL" && "aspect-[16/10]",
                        !cardHeight && cardSize === "LARGE" && "aspect-[4/3]",
                        !cardHeight && cardSize === "MEDIUM" && "aspect-[16/10]",
                    )}
                    style={{
                        height: cardHeight ? `${cardHeight}px` : undefined,
                    }}
                >
                    {coverUrl ? (
                        imageError ? (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-panel px-3 text-center">
                                <ImageOff className="size-5 text-muted-foreground" />
                                <span className="text-[11px] font-medium text-muted-foreground">
                                    Cover unavailable
                                </span>
                            </div>
                        ) : (
                            <>
                                {!imageLoaded && (
                                    <div className="animate-shimmer absolute inset-0 bg-input-surface/50" />
                                )}
                                <img
                                    src={coverUrl}
                                    alt={title}
                                    referrerPolicy="no-referrer"
                                    className={cn(
                                        "h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]",
                                        imageLoaded ? "opacity-100" : "opacity-0",
                                    )}
                                    draggable={false}
                                    loading="lazy"
                                    onLoad={() => setImageLoaded(true)}
                                    onError={() => setImageError(true)}
                                />
                            </>
                        )
                    ) : (
                        <div className="flex size-12 items-center justify-center rounded-xl border border-border/60 bg-input-surface text-muted-foreground">
                            {safeEmoji ? (
                                <span
                                    className={cn(
                                        "leading-none",
                                        cardSize === "SMALL"
                                            ? "text-xl"
                                            : "text-2xl",
                                    )}
                                >
                                    {safeEmoji}
                                </span>
                            ) : (
                                <ImageIcon className="size-5 text-muted-foreground/70" />
                            )}
                        </div>
                    )}

                    {showProperties && ratingAttr && (
                        <div className="absolute top-2 left-2 z-10">
                            <span className="flex items-center gap-1 rounded-md border border-white/10 bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                <Star className="size-3 fill-amber-300 text-amber-300" />
                                {ratingAttr.value}
                            </span>
                        </div>
                    )}

                    {/* Hover Action */}
                    <div
                        className="absolute top-2 right-2 z-10 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={`Delete ${title}`}
                                    className="border border-white/10 bg-black/75 text-foreground/90 transition-colors hover:border-transparent hover:bg-destructive hover:text-white"
                                    onClick={onDelete}
                                >
                                    <Trash2 className="size-3.5" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Delete item</TooltipContent>
                        </Tooltip>
                    </div>
                </div>
            )}

            {/* ═══ Card Information Footer ═══ */}
            {hasFooter && (
                <div className="flex flex-1 flex-col justify-between gap-1.5 p-3">
                    <div className="min-w-0 space-y-1.5">
                        {effectiveShowTitle && (
                            <div className="flex items-start justify-between gap-2">
                                <h3
                                    title={title}
                                    className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-snug text-foreground transition-colors duration-150 group-hover:text-primary"
                                >
                                    {title}
                                </h3>

                                {!showCover && (
                                    <div
                                        className="flex shrink-0 items-center gap-1"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {showProperties && ratingAttr && (
                                            <span className="flex items-center gap-1 rounded-md border border-border/70 bg-input-surface px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                                <Star className="size-2.5 fill-amber-400 text-amber-400" />
                                                {ratingAttr.value}
                                            </span>
                                        )}
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-xs"
                                                    aria-label={`Delete ${title}`}
                                                    className="size-6 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                                                    onClick={onDelete}
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Delete item
                                            </TooltipContent>
                                        </Tooltip>
                                    </div>
                                )}
                            </div>
                        )}

                        {showProperties && nonRatingAttrs.length > 0 && (
                            <div className="flex max-h-[24px] flex-wrap items-center gap-1 overflow-hidden">
                                {nonRatingAttrs.map((attr) => (
                                    <Badge
                                        key={attr.key}
                                        variant="secondary"
                                        className="max-w-[130px] truncate border border-border/70 bg-input-surface px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
                                        title={`${attr.name}: ${attr.value}`}
                                    >
                                        {attr.value}
                                    </Badge>
                                ))}
                            </div>
                        )}
                    </div>

                    {showDate && (
                        <p
                            title={`Updated ${formatFullDate(updatedAt)}`}
                            className="mt-auto text-[11px] tabular-nums text-muted-foreground"
                        >
                            {formatShortDate(updatedAt)}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

export default ItemCard;
