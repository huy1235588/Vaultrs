import { useResolvedAssetUrl } from "@/core/utils/assetResolver";
import { cn } from "@/lib/utils";
import { resolveCollectionGradient } from "../constants/collectionThemes";
import { getCoverImageStyle, isImageUrlValue } from "../utils/mediaDrop";

export interface CollectionIconProps {
    icon?: string | null;
    coverPath?: string | null;
    coverUrlOverride?: string | null;
    coverPositionX?: number | null;
    coverPositionY?: number | null;
    coverZoom?: number | null;
    iconPositionX?: number | null;
    iconPositionY?: number | null;
    coverGradient?: string | null;
    fallbackSeed?: string;
    size?: "xs" | "sm" | "md" | "lg" | "xl";
    className?: string;
    emojiClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<CollectionIconProps["size"]>, string> = {
    xs: "size-5 text-xs rounded",
    sm: "size-6 text-sm rounded-md",
    md: "size-8 text-base rounded-lg",
    lg: "size-9 text-base rounded-lg",
    xl: "size-12 text-2xl rounded-xl",
};

/**
 * CollectionIcon — Renders the collection's chosen Emoji or custom Image Icon,
 * or automatically falls back to a focal-point-aligned crop of its cover image.
 */
export function CollectionIcon({
    icon,
    coverPath,
    coverUrlOverride,
    coverPositionX = 50,
    coverPositionY = 50,
    coverZoom = 100,
    iconPositionX = 50,
    iconPositionY = 50,
    coverGradient,
    fallbackSeed = "Untitled",
    size = "sm",
    className,
    emojiClassName,
}: CollectionIconProps) {
    const resolvedFromPath = useResolvedAssetUrl(
        coverUrlOverride ? null : coverPath,
    );
    const coverUrl = coverUrlOverride ?? resolvedFromPath;
    const trimmedIcon = icon?.trim() ?? "";
    const isImageIcon = Boolean(trimmedIcon && isImageUrlValue(trimmedIcon));
    const resolvedIconUrl = useResolvedAssetUrl(
        isImageIcon ? trimmedIcon : null,
    );

    // 1. Explicit custom Image Icon (external URL or vault-relative path)
    if (isImageIcon && resolvedIconUrl) {
        const ix = Math.max(0, Math.min(100, iconPositionX ?? 50));
        const iy = Math.max(0, Math.min(100, iconPositionY ?? 50));
        return (
            <span
                className={cn(
                    "relative inline-flex shrink-0 overflow-hidden bg-muted/40 select-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-black/25",
                    SIZE_CLASSES[size],
                    className,
                )}
            >
                <img
                    src={resolvedIconUrl}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    style={{ objectPosition: `${ix}% ${iy}%` }}
                    className="h-full w-full object-cover brightness-95 contrast-[0.98]"
                />
            </span>
        );
    }

    // 2. Explicit Emoji Icon
    if (trimmedIcon) {
        return (
            <span
                className={cn(
                    "inline-flex shrink-0 items-center justify-center leading-none select-none",
                    SIZE_CLASSES[size],
                    className,
                )}
            >
                <span className={emojiClassName}>{trimmedIcon}</span>
            </span>
        );
    }

    // 3. Smart Fallback: auto-cropped from Cover image using the exact same focal point & zoom
    if (coverUrl) {
        return (
            <span
                className={cn(
                    "relative inline-flex shrink-0 overflow-hidden bg-muted/40 select-none",
                    SIZE_CLASSES[size],
                    className,
                )}
            >
                <img
                    src={coverUrl}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    style={getCoverImageStyle(
                        coverPositionX,
                        coverPositionY,
                        coverZoom,
                    )}
                    className="h-full w-full object-cover"
                />
            </span>
        );
    }

    // 4. Default folder glyph
    return (
        <span
            style={
                coverGradient
                    ? {
                          background: resolveCollectionGradient(
                              coverGradient,
                              fallbackSeed,
                          ),
                      }
                    : undefined
            }
            className={cn(
                "inline-flex shrink-0 items-center justify-center leading-none select-none",
                SIZE_CLASSES[size],
                className,
            )}
        >
            <span className={emojiClassName}>📁</span>
        </span>
    );
}
