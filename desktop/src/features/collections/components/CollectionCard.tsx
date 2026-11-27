import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { useResolvedAssetUrl } from "@/core/utils/assetResolver";
import { cn } from "@/lib/utils";
import { resolveCollectionGradient } from "../constants/collectionThemes";
import {
    extractImageFromDataTransfer,
    getCoverImageStyle,
    hasImageDragPayload,
    type ExtractedMediaInput,
} from "../utils/mediaDrop";
import { CollectionIcon } from "./CollectionIcon";

export interface CollectionCardProps {
    name: string;
    icon?: string | null;
    description?: string | null;
    coverPath?: string | null;
    coverUrlOverride?: string | null;
    coverGradient?: string | null;
    coverPositionX?: number | null;
    coverPositionY?: number | null;
    coverZoom?: number | null;
    iconPositionX?: number | null;
    iconPositionY?: number | null;
    /** Legacy item-cover fallback when collection itself has no explicit cover or gradient. */
    fallbackItemCoverUrls?: string[];
    itemCount?: number;
    metaText?: string;
    topRightSlot?: React.ReactNode;
    interactivePreview?: boolean;
    onDropMedia?: (input: ExtractedMediaInput) => void;
    onDropMediaError?: (message: string) => void;
    onClickCard?: () => void;
    onKeyDownCard?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
    onContextMenuCard?: (e: React.MouseEvent<HTMLDivElement>) => void;
    onClickIcon?: () => void;
    onClickTitle?: () => void;
    onClickDescription?: () => void;
    onClickCover?: () => void;
    containerRef?: React.RefObject<HTMLDivElement | null>;
    className?: string;
}

/**
 * CollectionCard — Shared full-bleed cover card used on HomePage and CreateCollectionView's
 * Live Preview, ensuring identical geometry, focal framing, gradient fallback, and bottom-up dark scrim contrast.
 */
export function CollectionCard({
    name,
    icon,
    description,
    coverPath,
    coverUrlOverride,
    coverGradient,
    coverPositionX = 50,
    coverPositionY = 50,
    coverZoom = 100,
    iconPositionX = 50,
    iconPositionY = 50,
    fallbackItemCoverUrls = [],
    itemCount = 0,
    metaText,
    topRightSlot,
    interactivePreview = false,
    onDropMedia,
    onDropMediaError,
    onClickCard,
    onKeyDownCard,
    onContextMenuCard,
    onClickIcon,
    onClickTitle,
    onClickDescription,
    onClickCover,
    containerRef,
    className,
}: CollectionCardProps) {
    const resolvedFromPath = useResolvedAssetUrl(
        coverUrlOverride ? null : coverPath,
    );
    const coverUrl = coverUrlOverride ?? resolvedFromPath;

    const [isDragOver, setIsDragOver] = useState(false);
    const dragDepthRef = useRef(0);

    const trimmedName = name.trim();
    const trimmedIcon = icon?.trim() ?? "";
    const trimmedDesc = description?.trim() ?? "";

    // Only show an icon badge next to the title when user explicitly chose an Emoji
    // or an Image Icon distinct from the Cover image (prevents visual duplication on Home Card).
    const hasDistinctExplicitIcon =
        trimmedIcon.length > 0 && trimmedIcon !== (coverPath?.trim() ?? "");

    const hasOwnCoverImage = Boolean(coverUrl);
    const useLegacyItemCovers =
        !hasOwnCoverImage &&
        !coverGradient &&
        fallbackItemCoverUrls.length > 0;
    const hasAnyImageBackground = hasOwnCoverImage || useLegacyItemCovers;

    const gradientCss = resolveCollectionGradient(
        coverGradient,
        trimmedName || "Untitled",
    );

    const canDrop = Boolean(onDropMedia);

    const handleDragEnter = (e: React.DragEvent) => {
        if (!canDrop || !hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsDragOver(true);
    };

    const handleDragOver = (e: React.DragEvent) => {
        if (!canDrop || !hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
    };

    const handleDragLeave = (e: React.DragEvent) => {
        if (!canDrop) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragOver(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        if (!canDrop) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsDragOver(false);

        const extracted = extractImageFromDataTransfer(e.dataTransfer);
        if (!extracted) {
            onDropMediaError?.(
                "Couldn't detect an image URL or file in that drop. Try dragging the image directly.",
            );
            return;
        }
        onDropMedia?.(extracted);
    };

    return (
        <div
            ref={containerRef}
            role={onClickCard ? "button" : undefined}
            tabIndex={onClickCard ? 0 : undefined}
            onClick={(e) => {
                if (onClickCard) {
                    onClickCard();
                } else if (
                    interactivePreview &&
                    onClickCover &&
                    !(e.target as HTMLElement).closest("button")
                ) {
                    onClickCover();
                }
            }}
            onKeyDown={onKeyDownCard}
            onContextMenu={onContextMenuCard}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
                "group relative flex h-52 w-full flex-col justify-end overflow-hidden rounded-2xl border border-border/60 bg-card/80 text-left transition-all duration-200",
                onClickCard &&
                    "cursor-pointer hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-xl hover:shadow-black/30 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                interactivePreview && "shadow-lg shadow-black/25",
                isDragOver &&
                    "border-2 border-dashed border-primary ring-4 ring-primary/20 shadow-[0_0_24px_oklch(0.646_0.222_41.116/0.35)]",
                className,
            )}
        >
            {/* ─── Background Layer (Full-Bleed Cover / Legacy Item Collage / Curated Gradient) ─── */}
            {hasOwnCoverImage && coverUrl ? (
                <div
                    className={cn(
                        "pointer-events-none absolute inset-0 transition-transform duration-500",
                        onClickCard && "group-hover:scale-[1.03]",
                    )}
                >
                    <img
                        src={coverUrl}
                        alt=""
                        loading="lazy"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={getCoverImageStyle(
                            coverPositionX,
                            coverPositionY,
                            coverZoom,
                        )}
                        className="h-full w-full object-cover"
                    />
                </div>
            ) : useLegacyItemCovers ? (
                fallbackItemCoverUrls.length >= 3 ? (
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-2 gap-0.5 bg-muted/40">
                        <img
                            src={fallbackItemCoverUrls[0]}
                            alt=""
                            loading="lazy"
                            draggable={false}
                            className="col-span-2 row-span-2 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <img
                            src={fallbackItemCoverUrls[1]}
                            alt=""
                            loading="lazy"
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <img
                            src={fallbackItemCoverUrls[2]}
                            alt=""
                            loading="lazy"
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                    </div>
                ) : fallbackItemCoverUrls.length === 2 ? (
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-2 gap-0.5 bg-muted/40">
                        <img
                            src={fallbackItemCoverUrls[0]}
                            alt=""
                            loading="lazy"
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <img
                            src={fallbackItemCoverUrls[1]}
                            alt=""
                            loading="lazy"
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                    </div>
                ) : (
                    <img
                        src={fallbackItemCoverUrls[0]}
                        alt=""
                        loading="lazy"
                        draggable={false}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                )
            ) : (
                <div
                    style={{ background: gradientCss }}
                    className="pointer-events-none absolute inset-0"
                >
                    <div className="noise-overlay absolute inset-0" />
                    <div className="absolute inset-0 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent" />
                </div>
            )}

            {/* ─── Automatic Bottom-Up Dark Scrim Overlay ─── */}
            <div
                aria-hidden
                className={cn(
                    "pointer-events-none absolute inset-0",
                    hasAnyImageBackground
                        ? "bg-gradient-to-t from-black/85 via-black/45 to-black/10"
                        : "bg-gradient-to-t from-black/70 via-black/25 to-transparent",
                )}
            />

            {/* Top-Right Slot (Context Menu on HomePage or Preview Badge) */}
            {topRightSlot && (
                <div className="absolute top-3 right-3 z-20">{topRightSlot}</div>
            )}

            {/* ─── Foreground Content ─── */}
            <div className="relative z-10 flex flex-col gap-1 p-4">
                <div className="flex items-center gap-2">
                    {hasDistinctExplicitIcon && (
                        <button
                            type="button"
                            disabled={!interactivePreview}
                            onClick={(e) => {
                                if (!interactivePreview) return;
                                e.stopPropagation();
                                onClickIcon?.();
                            }}
                            title={
                                interactivePreview
                                    ? "Click to change icon"
                                    : undefined
                            }
                            className={cn(
                                "flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-black/45 text-sm leading-none text-white backdrop-blur-md",
                                interactivePreview
                                    ? "cursor-pointer transition-all hover:scale-105 hover:border-primary/70 hover:ring-2 hover:ring-primary/30"
                                    : "pointer-events-none",
                            )}
                        >
                            <CollectionIcon
                                icon={trimmedIcon}
                                iconPositionX={iconPositionX}
                                iconPositionY={iconPositionY}
                                size="xs"
                                className="size-full rounded-[6px]"
                            />
                        </button>
                    )}

                    {interactivePreview ? (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onClickTitle?.();
                            }}
                            title="Click to edit name"
                            className={cn(
                                "min-w-0 cursor-pointer truncate rounded px-1 -mx-1 text-left text-[15px] font-semibold tracking-tight drop-shadow-xs transition-colors hover:bg-white/10 hover:underline",
                                trimmedName
                                    ? "text-white"
                                    : "italic text-white/60",
                            )}
                        >
                            {trimmedName || "Untitled collection"}
                        </button>
                    ) : (
                        <h3 className="min-w-0 truncate text-[15px] font-semibold tracking-tight text-white drop-shadow-xs transition-colors group-hover:text-primary">
                            {trimmedName || "Untitled collection"}
                        </h3>
                    )}
                </div>

                {trimmedDesc ? (
                    interactivePreview ? (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onClickDescription?.();
                            }}
                            title="Click to edit description"
                            className="-mx-1 line-clamp-2 cursor-pointer rounded px-1 text-left text-xs leading-relaxed text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                        >
                            {trimmedDesc}
                        </button>
                    ) : (
                        <p className="line-clamp-2 text-xs leading-relaxed text-white/75">
                            {trimmedDesc}
                        </p>
                    )
                ) : interactivePreview ? (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onClickDescription?.();
                        }}
                        className="-mx-1 w-fit cursor-pointer rounded px-1 text-left text-xs italic text-white/45 transition-colors hover:bg-white/10 hover:text-white/75"
                    >
                        Add a short description...
                    </button>
                ) : null}

                <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-white/70">
                    <span className="font-medium text-white/85">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                    {metaText && (
                        <>
                            <span aria-hidden>·</span>
                            <span>{metaText}</span>
                        </>
                    )}
                </div>
            </div>

            {/* Drag-Over Drop Overlay */}
            {isDragOver && (
                <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 bg-black/65 backdrop-blur-xs">
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/20 text-primary ring-1 ring-primary/50">
                        <ImagePlus className="size-5" />
                    </div>
                    <span className="text-xs font-semibold tracking-wide text-white">
                        Drop image to set as cover
                    </span>
                </div>
            )}
        </div>
    );
}
