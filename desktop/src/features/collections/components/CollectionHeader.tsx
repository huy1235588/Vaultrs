import { useEffect, useState } from "react";
import {
    Maximize2,
    MoreHorizontal,
    Settings2,
    SlidersHorizontal,
    Trash2,
} from "lucide-react";
import { useResolvedAssetUrl } from "@/core/utils/assetResolver";
import { ImageLightbox } from "@/components/ImageLightbox";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Collection } from "../types";
import { CollectionIcon } from "./CollectionIcon";

interface CollectionHeaderProps {
    collection: Collection;
    itemCount: number;
    attributeCount: number;
    onOpenSettings: () => void;
    onManageFields: () => void;
    onDeleteCollection: () => void;
}

/**
 * CollectionHeader — Edge-to-edge top band sitting flush between Top Header
 * and CollectionToolbar, supporting Compact Header and dimmed Cover Header
 * with hover expand button and full-size Lightbox preview.
 */
export function CollectionHeader({
    collection,
    itemCount,
    attributeCount,
    onOpenSettings,
    onManageFields,
    onDeleteCollection,
}: CollectionHeaderProps) {
    const resolvedCoverUrl = useResolvedAssetUrl(collection.cover_path ?? null);
    const [coverError, setCoverError] = useState(false);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    useEffect(() => {
        setCoverError(false);
        setLightboxOpen(false);
    }, [resolvedCoverUrl]);

    const showCoverBanner = Boolean(resolvedCoverUrl) && !coverError;

    const actionsMenu = (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Collection actions"
                    className={cn(
                        "shrink-0 rounded-lg",
                        showCoverBanner
                            ? "border border-white/15 bg-black/55 text-foreground hover:bg-black/80 hover:text-foreground"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                >
                    <MoreHorizontal className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={onOpenSettings}>
                    <Settings2 className="size-4" />
                    <span>Collection settings</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onManageFields}>
                    <SlidersHorizontal className="size-4" />
                    <span>Manage fields</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    variant="destructive"
                    onClick={onDeleteCollection}
                >
                    <Trash2 className="size-4" />
                    <span>Delete collection</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    const identityBlock = (
        <div
            className={cn(
                "flex min-w-0 flex-1 gap-3.5",
                showCoverBanner ? "items-end" : "items-center",
            )}
        >
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        onClick={onOpenSettings}
                        aria-label="Edit collection appearance"
                        className="pointer-events-auto shrink-0 cursor-pointer rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                    >
                        <CollectionIcon
                            icon={collection.icon}
                            coverPath={collection.cover_path}
                            coverPositionX={collection.cover_position_x}
                            coverPositionY={collection.cover_position_y}
                            coverZoom={collection.cover_zoom}
                            iconPositionX={collection.icon_position_x}
                            iconPositionY={collection.icon_position_y}
                            coverGradient={collection.cover_gradient}
                            fallbackSeed={collection.name}
                            size="xl"
                            className={
                                showCoverBanner
                                    ? "border border-white/15 bg-black/50"
                                    : "border border-border/70 bg-card"
                            }
                        />
                    </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                    Edit collection appearance
                </TooltipContent>
            </Tooltip>

            <div className="min-w-0 flex-1">
                <h1
                    className={cn(
                        "truncate font-semibold tracking-tight text-foreground",
                        showCoverBanner
                            ? "text-xl sm:text-2xl"
                            : "text-lg sm:text-xl",
                    )}
                >
                    {collection.name}
                </h1>
                {collection.description && (
                    <p
                        className={cn(
                            "mt-0.5 line-clamp-2 max-w-2xl text-xs sm:text-sm",
                            showCoverBanner
                                ? "text-foreground/85"
                                : "text-muted-foreground",
                        )}
                    >
                        {collection.description}
                    </p>
                )}
                <div
                    className={cn(
                        "mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums",
                        showCoverBanner
                            ? "text-foreground/80"
                            : "text-muted-foreground",
                    )}
                >
                    <span>
                        {itemCount.toLocaleString()}{" "}
                        {itemCount === 1 ? "Item" : "Items"}
                    </span>
                    <span
                        aria-hidden
                        className={
                            showCoverBanner
                                ? "text-foreground/45"
                                : "text-disabled-foreground"
                        }
                    >
                        ·
                    </span>
                    <span>
                        {attributeCount.toLocaleString()}{" "}
                        {attributeCount === 1 ? "Attribute" : "Attributes"}
                    </span>
                </div>
            </div>
        </div>
    );

    if (showCoverBanner && resolvedCoverUrl) {
        return (
            <>
                <section
                    aria-label="Collection header"
                    className="group/cover relative -mx-6 -mt-6 h-[320px] overflow-hidden border-b border-border/70 bg-panel sm:h-[380px] lg:-mx-8 lg:-mt-8 lg:h-[500px]"
                >
                    {/* Layer 1: Full-bleed dimmed & blurred ambient backdrop */}
                    <img
                        src={resolvedCoverUrl}
                        alt=""
                        aria-hidden
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl saturate-110"
                    />

                    {/* Layer 2: Full uncropped cover artwork with soft horizontal edge feathering & dimmed opacity */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <img
                            src={resolvedCoverUrl}
                            alt={`${collection.name} cover`}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={() => setCoverError(true)}
                            style={{
                                maskImage:
                                    "linear-gradient(to right, transparent 0%, black 16%, black 84%, transparent 100%)",
                                WebkitMaskImage:
                                    "linear-gradient(to right, transparent 0%, black 16%, black 84%, transparent 100%)",
                            }}
                            className="h-full w-auto max-w-full object-contain opacity-65"
                        />
                    </div>

                    {/* Layer 3: Overall dim wash & bottom readability scrim */}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-[#0B0B0B]/40"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-background/95 via-background/55 to-transparent"
                    />

                    {/* Clickable banner hit target to open full-size Lightbox */}
                    <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label="View full-size cover image"
                        className="absolute inset-0 z-[5] cursor-zoom-in focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset focus-visible:outline-none"
                    />

                    {/* Top-right actions menu */}
                    <div className="absolute top-4 right-6 z-10 lg:right-8">
                        {actionsMenu}
                    </div>

                    {/* Bottom-right subtle circular expand button (fades in on hover) */}
                    <div className="absolute right-6 bottom-5 z-10 lg:right-8">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    onClick={() => setLightboxOpen(true)}
                                    aria-label="Expand cover image"
                                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/55 text-foreground/90 opacity-0 backdrop-blur-xs transition-all duration-200 group-hover/cover:opacity-100 hover:bg-black/80 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                                >
                                    <Maximize2 className="size-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                                View full image
                            </TooltipContent>
                        </Tooltip>
                    </div>

                    {/* Bottom-left collection identity overlay */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end px-6 py-5 pr-20 lg:px-8 lg:pr-24">
                        {identityBlock}
                    </div>
                </section>

                <ImageLightbox
                    open={lightboxOpen}
                    onOpenChange={setLightboxOpen}
                    src={resolvedCoverUrl}
                    alt={`${collection.name} cover`}
                />
            </>
        );
    }

    return (
        <section
            aria-label="Collection header"
            className="-mx-6 -mt-6 border-b border-border/70 bg-panel/60 px-6 py-5 lg:-mx-8 lg:-mt-8 lg:px-8"
        >
            <div className="flex items-start justify-between gap-4">
                {identityBlock}
                {actionsMenu}
            </div>
        </section>
    );
}
