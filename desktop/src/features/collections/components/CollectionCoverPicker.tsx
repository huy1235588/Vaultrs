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
    ZoomIn,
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
    encodeImageFileToDataUrl,
    extractImageFromDataTransfer,
    getCoverImageStyle,
    hasImageDragPayload,
    normalizeImageUrl,
    resolveMediaInputToSrc,
} from "../utils/mediaDrop";

export interface CollectionCoverPickerProps {
    coverPath: string | null;
    coverGradient: string | null;
    coverPositionX: number;
    coverPositionY: number;
    coverZoom: number;
    fallbackSeed?: string;
    onCoverPathChange: (nextPath: string | null) => void;
    onCoverGradientChange: (gradientId: string) => void;
    onCoverPositionXChange: (posX: number) => void;
    onCoverPositionYChange: (posY: number) => void;
    onCoverZoomChange: (zoom: number) => void;
    /** Optional externally controlled loading/error state (e.g. from parent drop/paste). */
    isImporting?: boolean;
    error?: string | null;
    onClearError?: () => void;
    onImportStarted?: () => void;
    onImportFinished?: () => void;
    onImportError?: (message: string) => void;
    containerRef?: React.RefObject<HTMLDivElement | null>;
    className?: string;
}

export function CollectionCoverPicker({
    coverPath,
    coverGradient,
    coverPositionX,
    coverPositionY,
    coverZoom,
    fallbackSeed = "Untitled",
    onCoverPathChange,
    onCoverGradientChange,
    onCoverPositionXChange,
    onCoverPositionYChange,
    onCoverZoomChange,
    isImporting = false,
    error = null,
    onClearError,
    onImportStarted,
    onImportFinished,
    onImportError,
    containerRef,
    className,
}: CollectionCoverPickerProps) {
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
    const boxRef = useRef<HTMLDivElement | null>(null);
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

    const setMergedRef = useCallback(
        (node: HTMLDivElement | null) => {
            boxRef.current = node;
            if (containerRef) {
                containerRef.current = node;
            }
        },
        [containerRef],
    );

    useEffect(() => {
        if (urlBarOpen) {
            requestAnimationFrame(() => urlInputRef.current?.focus());
        }
    }, [urlBarOpen]);

    // Non-passive wheel listener for smooth 1.0x–2.0x zoom over cover
    useEffect(() => {
        const el = boxRef.current;
        if (!el || !resolvedCoverUrl || busy || urlBarOpen) return;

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
    }, [busy, coverZoom, onCoverZoomChange, resolvedCoverUrl, urlBarOpen]);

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
            await applyCoverSource(() => encodeImageFileToDataUrl(file, 1280));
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

    // HTML5 Browser & File Drag & Drop (URL-first, zero disk writes)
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
            await applyCoverSource(() =>
                resolveMediaInputToSrc(extracted, { maxDimension: 1280 }),
            );
        },
        [applyCoverSource, reportErr],
    );

    // Non-destructive 2D focal point pan (X & Y)
    const handlePointerDown = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!resolvedCoverUrl || busy || urlBarOpen) return;
            if (e.button !== 0) return;
            const target = e.target as HTMLElement;
            if (
                target.closest(
                    "button, input, [role='dialog'], [data-no-pan='true']",
                )
            ) {
                return;
            }

            const rect = boxRef.current?.getBoundingClientRect();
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
        [
            busy,
            coverPositionX,
            coverPositionY,
            resolvedCoverUrl,
            urlBarOpen,
        ],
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

    const isFramingModified =
        coverPositionX !== 50 || coverPositionY !== 50 || coverZoom !== 100;
    const gradientCss = resolveCollectionGradient(coverGradient, fallbackSeed);

    return (
        <div className={cn("space-y-2", className)}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileSelected(e)}
                className="hidden"
            />

            <div
                ref={setMergedRef}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={
                    !resolvedCoverUrl ? { background: gradientCss } : undefined
                }
                className={cn(
                    "group relative h-40 w-full overflow-hidden rounded-xl border transition-all duration-200 select-none sm:h-44",
                    resolvedCoverUrl
                        ? "border-border/70 bg-black/40"
                        : "border-border/60",
                    resolvedCoverUrl &&
                        !busy &&
                        !urlBarOpen &&
                        "cursor-grab active:cursor-grabbing",
                    isDragOver &&
                        "border-2 border-dashed border-primary ring-4 ring-primary/20 shadow-[0_0_24px_oklch(0.646_0.222_41.116/0.35)]",
                )}
            >
                {/* Cover Image or Gradient Texture */}
                {resolvedCoverUrl ? (
                    <>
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
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-black/20" />
                    </>
                ) : (
                    <>
                        <div className="noise-overlay pointer-events-none absolute inset-0" />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/[0.03]" />
                    </>
                )}

                {/* Empty state hint (when no image cover is set) */}
                {!resolvedCoverUrl && !busy && !isDragOver && !urlBarOpen && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 pb-6 text-center">
                        <div className="mb-1.5 flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/25 text-white/80 backdrop-blur-sm">
                            <ImagePlus className="size-4" />
                        </div>
                        <p className="text-xs font-medium text-white/90">
                            Drag image from browser or paste{" "}
                            <kbd className="rounded border border-white/20 bg-black/35 px-1.5 py-0.5 font-mono text-[10px]">
                                Ctrl+V
                            </kbd>
                        </p>
                        <p className="mt-0.5 text-[11px] text-white/60">
                            Uses image URL directly · or pick a local file or theme
                        </p>
                    </div>
                )}

                {/* 2D Pan + Zoom Hint / Live Indicator */}
                {resolvedCoverUrl && !busy && !isDragOver && (
                    <div
                        className={cn(
                            "pointer-events-none absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md transition-opacity duration-150",
                            isRepositioning
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100",
                        )}
                    >
                        <Move className="size-3" />
                        {isRepositioning
                            ? `${coverPositionX}% · ${coverPositionY}% · ${(coverZoom / 100).toFixed(1)}x`
                            : "Drag to pan · Scroll to zoom"}
                    </div>
                )}

                {/* Top-right Zoom Slider + Quick Remove Image */}
                {resolvedCoverUrl && !busy && !isRepositioning && !isDragOver && (
                    <div
                        data-no-pan="true"
                        className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100"
                    >
                        <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] text-white/90 backdrop-blur-md">
                            <ZoomIn className="size-3 text-white/75" />
                            <input
                                type="range"
                                min={100}
                                max={200}
                                step={5}
                                value={coverZoom}
                                aria-label="Zoom cover image"
                                onChange={(e) =>
                                    onCoverZoomChange(Number(e.target.value))
                                }
                                className="h-1 w-16 cursor-pointer accent-primary"
                            />
                            <span className="w-7 text-right font-mono text-[10px] tabular-nums">
                                {(coverZoom / 100).toFixed(1)}x
                            </span>
                            {isFramingModified && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            aria-label="Reset pan and zoom"
                                            onClick={handleResetFraming}
                                            className="ml-0.5 cursor-pointer rounded-full p-0.5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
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
                                    className="flex size-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-white/85 backdrop-blur-md transition-colors hover:bg-black/85 hover:text-white"
                                >
                                    <X className="size-3.5" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                                Remove cover image
                            </TooltipContent>
                        </Tooltip>
                    </div>
                )}

                {/* 3 Quick Action Pills (URL-first: Paste URL / Upload / Themes) */}
                {!busy && !isRepositioning && !isDragOver && !urlBarOpen && (
                    <div
                        data-no-pan="true"
                        className={cn(
                            "absolute inset-x-0 bottom-2.5 z-20 flex items-center justify-center px-3 transition-opacity duration-150",
                            resolvedCoverUrl
                                ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                                : "opacity-95",
                        )}
                    >
                        <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 p-1 shadow-lg backdrop-blur-md">
                            <button
                                type="button"
                                onClick={() => {
                                    clearErr();
                                    setUrlBarOpen(true);
                                }}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-white/95 transition-colors hover:bg-white/15 hover:text-white"
                            >
                                <Link2 className="size-3" />
                                Paste URL
                            </button>

                            <span className="h-3.5 w-px bg-white/15" />

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white"
                            >
                                <Upload className="size-3" />
                                Upload
                            </button>

                            <span className="h-3.5 w-px bg-white/15" />

                            <Popover
                                open={themeOpen}
                                onOpenChange={setThemeOpen}
                            >
                                <PopoverTrigger asChild>
                                    <button
                                        type="button"
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white"
                                    >
                                        <Palette className="size-3" />
                                        Themes
                                    </button>
                                </PopoverTrigger>
                                <PopoverContent
                                    align="center"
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
                                                            aria-label={
                                                                preset.label
                                                            }
                                                            onClick={() => {
                                                                onCoverGradientChange(
                                                                    preset.id,
                                                                );
                                                                if (
                                                                    resolvedCoverUrl
                                                                ) {
                                                                    onCoverPathChange(
                                                                        null,
                                                                    );
                                                                }
                                                                setThemeOpen(
                                                                    false,
                                                                );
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
                    </div>
                )}

                {/* Inline URL Paste Input Bar */}
                {urlBarOpen && !busy && (
                    <div
                        data-no-pan="true"
                        className="animate-fade-in-up absolute inset-x-2.5 bottom-2.5 z-30 flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/80 p-1.5 shadow-xl backdrop-blur-md"
                    >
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
                            className="h-8 flex-1 border-white/15 bg-white/5 text-xs text-white placeholder:text-white/45"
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
                            className="size-8 text-white/70 hover:bg-white/10 hover:text-white"
                        >
                            <X className="size-3.5" />
                        </Button>
                    </div>
                )}

                {/* Glowing Drag & Drop Overlay */}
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

                {/* Processing Overlay (only for in-memory local file encoding) */}
                {busy && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 bg-black/65 backdrop-blur-xs">
                        <Loader2 className="size-5 animate-spin text-primary" />
                        <span className="text-xs font-medium text-white/90">
                            Preparing image...
                        </span>
                    </div>
                )}
            </div>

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
