import { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertCircle,
    Check,
    ImagePlus,
    Link2,
    Loader2,
    Move,
    Palette,
    RotateCcw,
    Upload,
    X,
} from "lucide-react";
import { useResolvedAssetUrl } from "@/core/utils/assetResolver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
    COLLECTION_GRADIENTS,
    resolveCollectionGradient,
} from "../constants/collectionThemes";
import {
    extractImageFromDataTransfer,
    getCoverImageStyle,
    hasImageDragPayload,
    normalizeImageUrl,
    resolveMediaInputToSrc,
    stageImageFile,
} from "../utils/mediaDrop";
import { CollectionIcon } from "./CollectionIcon";

export interface InteractiveCoverCardProps {
    name: string;
    icon?: string | null;
    description?: string | null;
    coverPath: string | null;
    coverGradient: string | null;
    coverPositionX: number;
    coverPositionY: number;
    coverZoom: number;
    iconPositionX?: number | null;
    iconPositionY?: number | null;
    itemCount?: number;
    metaText?: string;
    onCoverPathChange: (nextPath: string | null) => void;
    onCoverGradientChange: (gradientId: string) => void;
    onCoverPositionXChange: (posX: number) => void;
    onCoverPositionYChange: (posY: number) => void;
    onCoverZoomChange: (zoom: number) => void;
    onClickIcon?: () => void;
    onClickTitle?: () => void;
    onClickDescription?: () => void;
    isImporting?: boolean;
    error?: string | null;
    onClearError?: () => void;
    onImportStarted?: () => void;
    onImportFinished?: () => void;
    onImportError?: (message: string) => void;
    className?: string;
}

/**
 * InteractiveCoverCard — Unified Home Card preview and direct Collection Cover editor.
 * Supports 2D pointer drag pan, mouse-wheel zoom, HTML5 drag & drop, and an always-visible
 * Footer Pill Bar (Paste URL · Upload · Themes) positioned cleanly below the card surface.
 */
export function InteractiveCoverCard({
    name,
    icon,
    description,
    coverPath,
    coverGradient,
    coverPositionX,
    coverPositionY,
    coverZoom,
    iconPositionX = 50,
    iconPositionY = 50,
    itemCount = 0,
    metaText,
    onCoverPathChange,
    onCoverGradientChange,
    onCoverPositionXChange,
    onCoverPositionYChange,
    onCoverZoomChange,
    onClickIcon,
    onClickTitle,
    onClickDescription,
    isImporting = false,
    error = null,
    onClearError,
    onImportStarted,
    onImportFinished,
    onImportError,
    className,
}: InteractiveCoverCardProps) {
    const resolvedCoverUrl = useResolvedAssetUrl(coverPath);
    const [localImporting, setLocalImporting] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [imageLoadError, setImageLoadError] = useState(false);

    const [urlBarOpen, setUrlBarOpen] = useState(false);
    const [urlValue, setUrlValue] = useState("");
    const [themeOpen, setThemeOpen] = useState(false);

    const [isDragOver, setIsDragOver] = useState(false);
    const dragDepthRef = useRef(0);

    const [isRepositioning, setIsRepositioning] = useState(false);
    const dragStartRef = useRef<{
        startX: number;
        startY: number;
        startPosX: number;
        startPosY: number;
        width: number;
        height: number;
    } | null>(null);

    const cardRef = useRef<HTMLDivElement | null>(null);
    const urlInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const busy = isImporting || localImporting;
    const displayError =
        error ??
        localError ??
        (imageLoadError
            ? "Couldn't load image from this URL. Check the link or try another image."
            : null);

    useEffect(() => {
        setImageLoadError(false);
    }, [coverPath]);

    useEffect(() => {
        if (urlBarOpen) {
            requestAnimationFrame(() => urlInputRef.current?.focus());
        }
    }, [urlBarOpen]);

    // Non-passive wheel listener for smooth 1.0x–2.0x zoom over the card
    useEffect(() => {
        const el = cardRef.current;
        if (!el || !resolvedCoverUrl || busy) return;

        function handleWheel(e: WheelEvent) {
            e.preventDefault();
            e.stopPropagation();
            const step = e.deltaY < 0 ? 10 : -10;
            const next = Math.max(100, Math.min(200, coverZoom + step));
            if (next !== coverZoom) {
                onCoverZoomChange(next);
            }
        }

        el.addEventListener("wheel", handleWheel, { passive: false });
        return () => el.removeEventListener("wheel", handleWheel);
    }, [busy, coverZoom, onCoverZoomChange, resolvedCoverUrl]);

    const clearErr = useCallback(() => {
        setLocalError(null);
        setImageLoadError(false);
        onClearError?.();
    }, [onClearError]);

    const reportErr = useCallback(
        (msg: string) => {
            setLocalError(msg);
            onImportError?.(msg);
        },
        [onImportError],
    );

    const applyCoverSource = useCallback(
        async (task: () => Promise<string>) => {
            setLocalImporting(true);
            clearErr();
            onImportStarted?.();
            try {
                const src = await task();
                onCoverPathChange(src);
                onCoverPositionXChange(50);
                onCoverPositionYChange(50);
                onCoverZoomChange(100);
                setUrlBarOpen(false);
                setUrlValue("");
            } catch (err) {
                const msg =
                    err instanceof Error
                        ? err.message
                        : "Failed to load cover image";
                reportErr(msg);
            } finally {
                setLocalImporting(false);
                onImportFinished?.();
            }
        },
        [
            clearErr,
            onCoverPathChange,
            onCoverPositionXChange,
            onCoverPositionYChange,
            onCoverZoomChange,
            onImportFinished,
            onImportStarted,
            reportErr,
        ],
    );

    const handleFileSelected = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            await applyCoverSource(async () => stageImageFile(file));
        },
        [applyCoverSource],
    );

    const handleSubmitUrl = useCallback(async () => {
        const normalized = normalizeImageUrl(urlValue);
        if (!normalized) {
            reportErr("Please enter a valid http:// or https:// image URL");
            return;
        }
        await applyCoverSource(async () => normalized);
    }, [applyCoverSource, reportErr, urlValue]);

    // HTML5 drag & drop (external URLs stored verbatim; local files staged in memory)
    const handleDragEnter = useCallback((e: React.DragEvent) => {
        if (!hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsDragOver(true);
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        if (!hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragOver(false);
        }
    }, []);

    const handleDrop = useCallback(
        async (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            dragDepthRef.current = 0;
            setIsDragOver(false);

            const extracted = extractImageFromDataTransfer(e.dataTransfer);
            if (!extracted) {
                reportErr(
                    "Couldn't detect an image URL or file in that drop. Try dragging the image directly or pasting its URL.",
                );
                return;
            }
            await applyCoverSource(() => resolveMediaInputToSrc(extracted));
        },
        [applyCoverSource, reportErr],
    );

    // Non-destructive 2D focal point pan (X & Y)
    const handlePointerDown = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!resolvedCoverUrl || busy) return;
            if (e.button !== 0) return;
            const target = e.target as HTMLElement;
            if (
                target.closest(
                    "button, input, [role='dialog'], [data-no-pan='true']",
                )
            ) {
                return;
            }

            const rect = cardRef.current?.getBoundingClientRect();
            if (!rect || rect.width <= 0 || rect.height <= 0) return;

            e.currentTarget.setPointerCapture(e.pointerId);
            dragStartRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                startPosX: coverPositionX,
                startPosY: coverPositionY,
                width: rect.width,
                height: rect.height,
            };
            setIsRepositioning(true);
        },
        [busy, coverPositionX, coverPositionY, resolvedCoverUrl],
    );

    const handlePointerMove = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!dragStartRef.current) return;
            const {
                startX,
                startY,
                startPosX,
                startPosY,
                width,
                height,
            } = dragStartRef.current;
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            const nextPosX = Math.round(
                Math.max(0, Math.min(100, startPosX - (deltaX / width) * 100)),
            );
            const nextPosY = Math.round(
                Math.max(0, Math.min(100, startPosY - (deltaY / height) * 100)),
            );
            onCoverPositionXChange(nextPosX);
            onCoverPositionYChange(nextPosY);
        },
        [onCoverPositionXChange, onCoverPositionYChange],
    );

    const handlePointerUp = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!dragStartRef.current) return;
            dragStartRef.current = null;
            setIsRepositioning(false);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        },
        [],
    );

    const handleResetFraming = useCallback(() => {
        onCoverPositionXChange(50);
        onCoverPositionYChange(50);
        onCoverZoomChange(100);
    }, [onCoverPositionXChange, onCoverPositionYChange, onCoverZoomChange]);

    const trimmedName = name.trim();
    const trimmedIcon = icon?.trim() ?? "";
    const trimmedDesc = description?.trim() ?? "";
    const hasDistinctExplicitIcon =
        trimmedIcon.length > 0 && trimmedIcon !== (coverPath?.trim() ?? "");
    const hasOwnCoverImage = Boolean(resolvedCoverUrl);
    const isFramingModified =
        coverPositionX !== 50 || coverPositionY !== 50 || coverZoom !== 100;
    const gradientCss = resolveCollectionGradient(
        coverGradient,
        trimmedName || "Untitled",
    );

    return (
        <div className={cn("space-y-2", className)}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileSelected(e)}
                className="hidden"
            />

            {/* ─── Interactive Home Card Surface (100% HomePage geometry) ─── */}
            <div
                ref={cardRef}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={cn(
                    "group relative flex h-52 w-full flex-col justify-end overflow-hidden rounded-2xl border border-border/60 bg-card/80 text-left shadow-lg shadow-black/25 select-none transition-all duration-200",
                    resolvedCoverUrl &&
                        !busy &&
                        "cursor-grab active:cursor-grabbing",
                    isDragOver &&
                        "border-2 border-dashed border-primary ring-4 ring-primary/20 shadow-[0_0_24px_oklch(0.646_0.222_41.116/0.35)]",
                )}
            >
                {/* Background Layer */}
                {hasOwnCoverImage && resolvedCoverUrl ? (
                    <div className="pointer-events-none absolute inset-0">
                        <img
                            src={resolvedCoverUrl}
                            alt="Collection cover"
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onLoad={() => setImageLoadError(false)}
                            onError={() => setImageLoadError(true)}
                            style={getCoverImageStyle(
                                coverPositionX,
                                coverPositionY,
                                coverZoom,
                            )}
                            className="h-full w-full object-cover transition-[transform] duration-75 ease-out"
                        />
                    </div>
                ) : (
                    <div
                        style={{ background: gradientCss }}
                        className="pointer-events-none absolute inset-0"
                    >
                        <div className="noise-overlay absolute inset-0" />
                        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent" />
                    </div>
                )}

                {/* Bottom-Up Dark Scrim Overlay */}
                <div
                    aria-hidden
                    className={cn(
                        "pointer-events-none absolute inset-0",
                        hasOwnCoverImage
                            ? "bg-gradient-to-t from-black/85 via-black/45 to-black/10"
                            : "bg-gradient-to-t from-black/70 via-black/25 to-transparent",
                    )}
                />

                {/* Top-Left Subtle Hint Pill */}
                {!busy && !isDragOver && (
                    <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/85 backdrop-blur-md">
                        {hasOwnCoverImage ? (
                            <>
                                <Move className="size-2.5 shrink-0" />
                                <span>
                                    {isRepositioning
                                        ? `${coverPositionX}% · ${coverPositionY}% · ${(coverZoom / 100).toFixed(1)}x`
                                        : "Drag to pan · Scroll to zoom"}
                                </span>
                            </>
                        ) : (
                            <>
                                <ImagePlus className="size-2.5 shrink-0" />
                                <span>Drop or Ctrl+V image</span>
                            </>
                        )}
                    </div>
                )}

                {/* Top-Right Compact Framing Pill (Zoom / Reset / Remove) */}
                {hasOwnCoverImage && !busy && !isRepositioning && !isDragOver && (
                    <div
                        data-no-pan="true"
                        className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1"
                    >
                        <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
                            <span className="font-mono tabular-nums">
                                {(coverZoom / 100).toFixed(1)}x
                            </span>
                            {isFramingModified && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            aria-label="Reset pan and zoom"
                                            onClick={handleResetFraming}
                                            className="cursor-pointer rounded-full p-0.5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                                        >
                                            <RotateCcw className="size-2.5" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom">
                                        Reset position &amp; zoom
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Remove cover image"
                                    onClick={() => {
                                        onCoverPathChange(null);
                                        clearErr();
                                    }}
                                    className="flex size-5.5 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/55 text-white/85 backdrop-blur-md transition-colors hover:bg-black/85 hover:text-white"
                                >
                                    <X className="size-3" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                                Remove cover image
                            </TooltipContent>
                        </Tooltip>
                    </div>
                )}

                {/* Foreground Card Content (identical layout to HomePage CollectionCard) */}
                <div className="relative z-10 flex flex-col gap-1 p-4">
                    <div className="flex items-center gap-2">
                        {hasDistinctExplicitIcon && (
                            <button
                                type="button"
                                data-no-pan="true"
                                disabled={!onClickIcon}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onClickIcon?.();
                                }}
                                title={onClickIcon ? "Click to change icon" : undefined}
                                className={cn(
                                    "flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-black/45 text-sm leading-none text-white backdrop-blur-md",
                                    onClickIcon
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

                        {onClickTitle ? (
                            <button
                                type="button"
                                data-no-pan="true"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onClickTitle();
                                }}
                                title="Click to edit name"
                                className={cn(
                                    "-mx-1 min-w-0 cursor-pointer truncate rounded px-1 text-left text-[15px] font-semibold tracking-tight drop-shadow-xs transition-colors hover:bg-white/10 hover:underline",
                                    trimmedName
                                        ? "text-white"
                                        : "italic text-white/60",
                                )}
                            >
                                {trimmedName || "Untitled collection"}
                            </button>
                        ) : (
                            <h3 className="min-w-0 truncate text-[15px] font-semibold tracking-tight text-white drop-shadow-xs">
                                {trimmedName || "Untitled collection"}
                            </h3>
                        )}
                    </div>

                    {trimmedDesc ? (
                        onClickDescription ? (
                            <button
                                type="button"
                                data-no-pan="true"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onClickDescription();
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
                    ) : onClickDescription ? (
                        <button
                            type="button"
                            data-no-pan="true"
                            onClick={(e) => {
                                e.stopPropagation();
                                onClickDescription();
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

                {/* Drag-Over Overlay */}
                {isDragOver && !busy && (
                    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 bg-black/65 backdrop-blur-xs">
                        <div className="flex size-10 items-center justify-center rounded-full bg-primary/20 text-primary ring-1 ring-primary/50">
                            <ImagePlus className="size-5" />
                        </div>
                        <span className="text-xs font-semibold tracking-wide text-white">
                            Drop image to set as cover
                        </span>
                    </div>
                )}

                {/* Processing Overlay */}
                {busy && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 bg-black/65 backdrop-blur-xs">
                        <Loader2 className="size-5 animate-spin text-primary" />
                        <span className="text-xs font-medium text-white/90">
                            Saving image...
                        </span>
                    </div>
                )}
            </div>

            {/* ─── Always-Visible Footer Pill Bar (Paste URL · Upload · Themes) ─── */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-card/75 px-2 py-1.5">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                            clearErr();
                            setUrlBarOpen((prev) => !prev);
                        }}
                        className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                            urlBarOpen
                                ? "bg-primary/15 text-foreground"
                                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                        )}
                    >
                        <Link2 className="size-3.5" />
                        Paste URL
                    </button>

                    <span className="h-3.5 w-px bg-border/60" />

                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                    >
                        <Upload className="size-3.5" />
                        Upload
                    </button>

                    <span className="h-3.5 w-px bg-border/60" />

                    <Popover open={themeOpen} onOpenChange={setThemeOpen}>
                        <PopoverTrigger asChild>
                            <button
                                type="button"
                                disabled={busy}
                                className={cn(
                                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                                    themeOpen
                                        ? "bg-primary/15 text-foreground"
                                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                )}
                            >
                                <Palette className="size-3.5" />
                                Themes
                            </button>
                        </PopoverTrigger>
                        <PopoverContent
                            align="end"
                            side="top"
                            sideOffset={8}
                            className="w-64 p-3"
                        >
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Gradient Themes
                                </span>
                                {resolvedCoverUrl && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onCoverPathChange(null);
                                        }}
                                        className="cursor-pointer text-[11px] text-primary hover:underline"
                                    >
                                        Use gradient
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                                {COLLECTION_GRADIENTS.map((preset) => {
                                    const isSelected =
                                        !resolvedCoverUrl &&
                                        coverGradient === preset.id;
                                    return (
                                        <Tooltip key={preset.id}>
                                            <TooltipTrigger asChild>
                                                <button
                                                    type="button"
                                                    aria-label={preset.label}
                                                    onClick={() => {
                                                        onCoverGradientChange(
                                                            preset.id,
                                                        );
                                                        if (resolvedCoverUrl) {
                                                            onCoverPathChange(
                                                                null,
                                                            );
                                                        }
                                                        setThemeOpen(false);
                                                    }}
                                                    style={{
                                                        background:
                                                            preset.swatchCss,
                                                    }}
                                                    className={cn(
                                                        "relative flex h-9 cursor-pointer items-center justify-center rounded-lg border transition-all hover:scale-105",
                                                        isSelected
                                                            ? "border-white ring-2 ring-primary"
                                                            : "border-white/15",
                                                    )}
                                                >
                                                    {isSelected && (
                                                        <Check className="size-3.5 text-white drop-shadow" />
                                                    )}
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent side="top">
                                                {preset.label}
                                            </TooltipContent>
                                        </Tooltip>
                                    );
                                })}
                            </div>
                        </PopoverContent>
                    </Popover>
                </div>

                <span className="px-1.5 text-[11px] text-muted-foreground/75">
                    {hasOwnCoverImage ? "Custom cover" : "Theme gradient"}
                </span>
            </div>

            {/* Inline URL Paste Input Bar */}
            {urlBarOpen && !busy && (
                <div className="animate-fade-in-up flex items-center gap-1.5 rounded-xl border border-border/70 bg-card/90 p-1.5 shadow-sm">
                    <Input
                        ref={urlInputRef}
                        type="url"
                        value={urlValue}
                        onChange={(e) => {
                            setUrlValue(e.target.value);
                            clearErr();
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                e.stopPropagation();
                                void handleSubmitUrl();
                            } else if (e.key === "Escape") {
                                e.preventDefault();
                                e.stopPropagation();
                                setUrlBarOpen(false);
                            }
                        }}
                        placeholder="https://example.com/cover.jpg"
                        className="h-8 flex-1 border-border/60 bg-background/80 text-xs"
                    />
                    <Button
                        type="button"
                        size="xs"
                        disabled={!urlValue.trim()}
                        onClick={() => void handleSubmitUrl()}
                        className="h-8 px-3 text-xs"
                    >
                        Apply
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Cancel URL input"
                        onClick={() => setUrlBarOpen(false)}
                        className="size-8 text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-3.5" />
                    </Button>
                </div>
            )}

            {/* Inline Dismissible Error */}
            {displayError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-red-400">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span className="flex-1 truncate">{displayError}</span>
                    <button
                        type="button"
                        aria-label="Dismiss cover error"
                        onClick={clearErr}
                        className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-white/10"
                    >
                        <X className="size-3" />
                    </button>
                </div>
            )}
        </div>
    );
}
