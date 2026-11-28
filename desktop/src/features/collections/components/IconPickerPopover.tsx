import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AlertCircle,
    Image as ImageIcon,
    Link2,
    Move,
    RotateCcw,
    Search,
    Smile,
    Upload,
    X,
} from "lucide-react";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useResolvedAssetUrl } from "@/core/utils/assetResolver";
import { cn } from "@/lib/utils";
import {
    EMOJI_CATEGORIES,
    EMOJI_ITEMS,
    type EmojiCategoryId,
} from "../constants/collectionThemes";
import {
    extractImageFromDataTransfer,
    hasImageDragPayload,
    isExternalImageUrl,
    isImageUrlValue,
    normalizeImageUrl,
    resolveMediaInputToSrc,
    stageImageFile,
} from "../utils/mediaDrop";
import { CollectionIcon } from "./CollectionIcon";

const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/.test(navigator.platform);
const emojiShortcutHint = isMac ? "⌃⌘Space" : "Win + .";

export interface IconPickerPopoverProps {
    icon: string;
    onIconChange: (icon: string) => void;
    coverPath?: string | null;
    coverUrlOverride?: string | null;
    coverPositionX?: number | null;
    coverPositionY?: number | null;
    coverZoom?: number | null;
    coverGradient?: string | null;
    iconPositionX?: number;
    iconPositionY?: number;
    onIconPositionChange?: (x: number, y: number) => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    triggerClassName?: string;
    align?: "start" | "center" | "end";
    side?: "top" | "right" | "bottom" | "left";
}

type IconTab = "emoji" | "image";

export function IconPickerPopover({
    icon,
    onIconChange,
    coverPath,
    coverUrlOverride,
    coverPositionX = 50,
    coverPositionY = 50,
    coverZoom = 100,
    coverGradient,
    iconPositionX = 50,
    iconPositionY = 50,
    onIconPositionChange,
    open: controlledOpen,
    onOpenChange: controlledOnOpenChange,
    triggerClassName,
    align = "start",
    side = "bottom",
}: IconPickerPopoverProps) {
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const isControlled = controlledOpen !== undefined;
    const open = isControlled ? controlledOpen : uncontrolledOpen;
    const setOpen = useCallback(
        (next: boolean) => {
            if (!isControlled) setUncontrolledOpen(next);
            controlledOnOpenChange?.(next);
        },
        [isControlled, controlledOnOpenChange],
    );

    const hasCustomIcon = icon.trim().length > 0;
    const hasImageIcon = isImageUrlValue(icon);
    const resolvedIconUrl = useResolvedAssetUrl(hasImageIcon ? icon : null);
    const hasCoverFallback = Boolean(coverPath || coverUrlOverride);
    const isSyncedWithCover = !hasCustomIcon && hasCoverFallback;

    const [activeTab, setActiveTab] = useState<IconTab>(() =>
        hasImageIcon || isSyncedWithCover ? "image" : "emoji",
    );
    const [searchQuery, setSearchQuery] = useState("");
    const [activeCategory, setActiveCategory] =
        useState<EmojiCategoryId>("popular");

    const [imageUrlInput, setImageUrlInput] = useState(() =>
        isExternalImageUrl(icon) ? icon : "",
    );
    const [imageError, setImageError] = useState<string | null>(null);
    const [isDragOver, setIsDragOver] = useState(false);
    const dragDepthRef = useRef(0);
    const [isAdjustingCenter, setIsAdjustingCenter] = useState(false);
    const dragStartRef = useRef<{
        startX: number;
        startY: number;
        startPosX: number;
        startPosY: number;
        size: number;
    } | null>(null);

    const wasOpenRef = useRef(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const imageUrlInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const previewBoxRef = useRef<HTMLDivElement>(null);

    // Initialize tab & inputs ONLY when popover transitions from closed -> open
    useEffect(() => {
        if (open && !wasOpenRef.current) {
            setSearchQuery("");
            setImageError(null);
            const nextTab: IconTab =
                isImageUrlValue(icon) || (!icon.trim() && hasCoverFallback)
                    ? "image"
                    : "emoji";
            setActiveTab(nextTab);
            setImageUrlInput(isExternalImageUrl(icon) ? icon : "");
        }
        wasOpenRef.current = open;
    }, [open, icon, hasCoverFallback]);

    // Focus the appropriate input when open or switching tabs without trapping the tab
    useEffect(() => {
        if (!open) return;
        const id = requestAnimationFrame(() => {
            if (activeTab === "image") {
                imageUrlInputRef.current?.focus();
            } else {
                searchInputRef.current?.focus();
            }
        });
        return () => cancelAnimationFrame(id);
    }, [open, activeTab]);

    const filteredEmojis = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return EMOJI_ITEMS.filter(
                (item) => item.category === activeCategory,
            );
        }
        return EMOJI_ITEMS.filter(
            (item) =>
                item.name.toLowerCase().includes(q) ||
                item.keywords.some((kw) => kw.toLowerCase().includes(q)) ||
                item.emoji.includes(q),
        );
    }, [searchQuery, activeCategory]);

    const applyCustomImageIcon = useCallback(
        (src: string) => {
            setImageError(null);
            onIconChange(src);
            onIconPositionChange?.(50, 50);
            setImageUrlInput(isExternalImageUrl(src) ? src : "");
        },
        [onIconChange, onIconPositionChange],
    );

    const handleApplyImageUrl = useCallback(() => {
        const normalized = normalizeImageUrl(imageUrlInput);
        if (!normalized) {
            setImageError("Please enter a valid http:// or https:// image URL");
            return;
        }
        applyCustomImageIcon(normalized);
    }, [applyCustomImageIcon, imageUrlInput]);

    const handleFileSelected = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            try {
                const stagedUrl = stageImageFile(file);
                applyCustomImageIcon(stagedUrl);
            } catch (err) {
                setImageError(
                    err instanceof Error
                        ? err.message
                        : "Failed to load image file",
                );
            }
        },
        [applyCustomImageIcon],
    );

    const handleSyncWithCover = useCallback(() => {
        setImageError(null);
        setImageUrlInput("");
        onIconChange("");
        onIconPositionChange?.(50, 50);
    }, [onIconChange, onIconPositionChange]);

    // Turn off image / cover-sync and switch cleanly to the Emoji tab
    const handleClearImageAndSwitchToEmoji = useCallback(() => {
        setImageError(null);
        setImageUrlInput("");
        // When a collection cover exists, setting "📁" overrides the cover fallback;
        // when no cover exists, clearing to "" restores the default glyph.
        onIconChange(hasCoverFallback ? "📁" : "");
        onIconPositionChange?.(50, 50);
        setActiveTab("emoji");
    }, [hasCoverFallback, onIconChange, onIconPositionChange]);

    // Drag & Drop inside Image tab
    const handleDragEnter = (e: React.DragEvent) => {
        if (!hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsDragOver(true);
    };

    const handleDragOver = (e: React.DragEvent) => {
        if (!hasImageDragPayload(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragOver(false);
        }
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsDragOver(false);

        const extracted = extractImageFromDataTransfer(e.dataTransfer);
        if (!extracted) {
            setImageError("Couldn't detect an image URL or file in that drop.");
            return;
        }
        try {
            const src = await resolveMediaInputToSrc(extracted);
            applyCustomImageIcon(src);
        } catch (err) {
            setImageError(
                err instanceof Error ? err.message : "Failed to load icon image",
            );
        }
    };

    // Gentle 2D center adjust inside the square icon preview
    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!hasImageIcon || e.button !== 0) return;
        const target = e.target as HTMLElement;
        if (target.closest("button")) return;
        const rect = previewBoxRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStartRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            startPosX: iconPositionX,
            startPosY: iconPositionY,
            size: rect.width,
        };
        setIsAdjustingCenter(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragStartRef.current) return;
        const { startX, startY, startPosX, startPosY, size } =
            dragStartRef.current;
        const nextX = Math.round(
            Math.max(
                0,
                Math.min(100, startPosX - ((e.clientX - startX) / size) * 100),
            ),
        );
        const nextY = Math.round(
            Math.max(
                0,
                Math.min(100, startPosY - ((e.clientY - startY) / size) * 100),
            ),
        );
        onIconPositionChange?.(nextX, nextY);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragStartRef.current) return;
        dragStartRef.current = null;
        setIsAdjustingCenter(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <PopoverTrigger asChild>
                        <button
                            type="button"
                            aria-label="Choose collection icon"
                            aria-expanded={open}
                            className={cn(
                                "group relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border/90 bg-background text-lg shadow-inner transition-all duration-150 hover:border-primary/60 hover:bg-accent/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none",
                                open && "border-primary ring-2 ring-primary/25",
                                triggerClassName,
                            )}
                        >
                            {hasCustomIcon || hasCoverFallback ? (
                                <CollectionIcon
                                    icon={icon}
                                    coverPath={coverPath}
                                    coverUrlOverride={coverUrlOverride}
                                    coverPositionX={coverPositionX}
                                    coverPositionY={coverPositionY}
                                    coverZoom={coverZoom}
                                    iconPositionX={iconPositionX}
                                    iconPositionY={iconPositionY}
                                    coverGradient={coverGradient}
                                    size="lg"
                                    className="size-full rounded-[10px]"
                                />
                            ) : (
                                <Smile className="size-4.5 text-muted-foreground transition-colors group-hover:text-foreground" />
                            )}
                        </button>
                    </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={6}>
                    {hasCustomIcon
                        ? "Change icon"
                        : hasCoverFallback
                            ? "Synced with cover · Click to customize"
                            : "Choose icon (optional)"}
                </TooltipContent>
            </Tooltip>

            <PopoverContent
                align={align}
                side={side}
                sideOffset={8}
                className="w-80 p-3"
                onKeyDown={(e) => {
                    if (e.key === "Escape") {
                        e.stopPropagation();
                        setOpen(false);
                    }
                }}
            >
                {/* Top Mode Switcher (Emoji | Image) + Context Action */}
                <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div
                        role="tablist"
                        aria-label="Icon type"
                        className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "emoji"}
                            onClick={() => setActiveTab("emoji")}
                            className={cn(
                                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                                activeTab === "emoji"
                                    ? "bg-background text-foreground shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground",
                            )}
                        >
                            <Smile className="size-3" />
                            Emoji
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "image"}
                            onClick={() => setActiveTab("image")}
                            className={cn(
                                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                                activeTab === "image"
                                    ? "bg-background text-foreground shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground",
                            )}
                        >
                            <ImageIcon className="size-3" />
                            Image
                        </button>
                    </div>

                    {hasImageIcon || isSyncedWithCover ? (
                        <button
                            type="button"
                            onClick={handleClearImageAndSwitchToEmoji}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                        >
                            <Smile className="size-3" />
                            Use emoji
                        </button>
                    ) : hasCustomIcon ? (
                        <button
                            type="button"
                            onClick={() => {
                                handleSyncWithCover();
                                if (hasCoverFallback) {
                                    setActiveTab("image");
                                }
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                        >
                            <RotateCcw className="size-3" />
                            {hasCoverFallback ? "Sync cover" : "Reset"}
                        </button>
                    ) : null}
                </div>

                {activeTab === "emoji" ? (
                    <>
                        {/* Search */}
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search icons (film, book, code...)"
                                className="h-8 bg-background/80 pl-8 text-xs"
                            />
                        </div>

                        {/* Category Tabs when not searching */}
                        {!searchQuery.trim() && (
                            <div className="mt-2.5 flex items-center gap-1 border-b border-border/50 pb-2">
                                {EMOJI_CATEGORIES.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setActiveCategory(cat.id)}
                                        className={cn(
                                            "cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                                            activeCategory === cat.id
                                                ? "bg-accent text-foreground"
                                                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                                        )}
                                    >
                                        {cat.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Emoji Grid */}
                        <div className="mt-2.5 max-h-48 overflow-y-auto pr-0.5">
                            {filteredEmojis.length === 0 ? (
                                <p className="py-6 text-center text-xs text-muted-foreground">
                                    No matching icons. Paste any emoji below.
                                </p>
                            ) : (
                                <div className="grid grid-cols-7 gap-1">
                                    {filteredEmojis.map((entry) => {
                                        const isSelected =
                                            !hasImageIcon &&
                                            icon.trim() === entry.emoji;
                                        return (
                                            <button
                                                key={`${entry.category}-${entry.emoji}`}
                                                type="button"
                                                title={entry.name}
                                                aria-label={`Select ${entry.name} ${entry.emoji}`}
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    onIconChange(entry.emoji);
                                                    setOpen(false);
                                                }}
                                                className={cn(
                                                    "flex h-8 cursor-pointer items-center justify-center rounded-lg text-base transition-all duration-100",
                                                    isSelected
                                                        ? "bg-primary/20 ring-1 ring-primary"
                                                        : "hover:bg-muted/70 active:scale-95",
                                                )}
                                            >
                                                {entry.emoji}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Custom Emoji Input + OS Shortcut */}
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/50 pt-2.5">
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={hasImageIcon ? "" : icon}
                                    onClick={(e) => e.currentTarget.select()}
                                    onChange={(e) =>
                                        onIconChange(e.target.value)
                                    }
                                    placeholder="😀"
                                    maxLength={4}
                                    aria-label="Custom emoji"
                                    className="size-7 rounded-md border border-border/80 bg-background text-center text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                                />
                                <span className="text-[11px] text-muted-foreground">
                                    Custom emoji
                                </span>
                            </div>
                            <kbd className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                {emojiShortcutHint}
                            </kbd>
                        </div>
                    </>
                ) : (
                    /* ─── Image Tab (URL-first, Spacious Full-Width Dropzone & Clear-to-Emoji) ─── */
                    <div
                        className="space-y-3"
                        onPaste={(e) => {
                            const extracted = extractImageFromDataTransfer(
                                e.clipboardData,
                            );
                            if (extracted) {
                                e.preventDefault();
                                e.stopPropagation();
                                void resolveMediaInputToSrc(extracted)
                                    .then(applyCustomImageIcon)
                                    .catch((err) =>
                                        setImageError(
                                            err instanceof Error
                                                ? err.message
                                                : "Failed to paste icon image",
                                        ),
                                    );
                            }
                        }}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleFileSelected(e)}
                            className="hidden"
                        />

                        {/* Active Cover-Sync Status Banner (when icon comes from collection cover) */}
                        {isSyncedWithCover && (
                            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-2.5">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <CollectionIcon
                                        icon=""
                                        coverPath={coverPath}
                                        coverUrlOverride={coverUrlOverride}
                                        coverPositionX={coverPositionX}
                                        coverPositionY={coverPositionY}
                                        coverZoom={coverZoom}
                                        coverGradient={coverGradient}
                                        size="md"
                                        className="size-9 shrink-0 rounded-lg"
                                    />
                                    <div className="min-w-0 leading-tight">
                                        <p className="text-xs font-medium text-foreground">
                                            Synced with cover
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                            Upload a custom icon below or switch to emoji.
                                        </p>
                                    </div>
                                </div>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            aria-label="Turn off cover icon and use emoji"
                                            onClick={
                                                handleClearImageAndSwitchToEmoji
                                            }
                                            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/60 bg-background/70 text-muted-foreground transition-colors hover:border-border hover:bg-accent hover:text-foreground"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top">
                                        Turn off cover icon &amp; choose emoji
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        )}

                        {/* URL Input (Primary) */}
                        <div className="flex items-center gap-1.5">
                            <div className="relative flex-1">
                                <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    ref={imageUrlInputRef}
                                    type="url"
                                    value={imageUrlInput}
                                    onChange={(e) => {
                                        setImageUrlInput(e.target.value);
                                        setImageError(null);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleApplyImageUrl();
                                        }
                                    }}
                                    placeholder="Paste image URL..."
                                    className="h-8 bg-background/80 pl-8 text-xs"
                                />
                            </div>
                            <Button
                                type="button"
                                size="xs"
                                disabled={!imageUrlInput.trim()}
                                onClick={handleApplyImageUrl}
                                className="h-8 px-2.5 text-xs"
                            >
                                Apply
                            </Button>
                        </div>

                        {/* Spacious Full-Width Dropzone OR Custom Image Crop Preview */}
                        {hasImageIcon && resolvedIconUrl ? (
                            <div
                                onDragEnter={handleDragEnter}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => void handleDrop(e)}
                                className={cn(
                                    "flex flex-col items-center gap-3 rounded-xl border border-border/70 bg-muted/20 p-3 transition-all",
                                    isDragOver &&
                                        "border-2 border-dashed border-primary bg-primary/5 ring-2 ring-primary/20",
                                )}
                            >
                                <div
                                    ref={previewBoxRef}
                                    onPointerDown={handlePointerDown}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                    onPointerCancel={handlePointerUp}
                                    className="relative flex size-32 cursor-grab items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-muted/40 select-none active:cursor-grabbing"
                                >
                                    <img
                                        src={resolvedIconUrl}
                                        alt="Custom icon preview"
                                        draggable={false}
                                        referrerPolicy="no-referrer"
                                        onError={() =>
                                            setImageError(
                                                "Couldn't load image from this URL.",
                                            )
                                        }
                                        style={{
                                            objectPosition: `${iconPositionX}% ${iconPositionY}%`,
                                        }}
                                        className="h-full w-full object-cover"
                                    />

                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button
                                                type="button"
                                                aria-label="Remove custom icon and use emoji"
                                                onClick={
                                                    handleClearImageAndSwitchToEmoji
                                                }
                                                className="absolute top-1.5 right-1.5 z-10 flex size-6 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 backdrop-blur-xs transition-colors hover:bg-black/90 hover:text-white"
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent side="left">
                                            Remove image &amp; switch to emoji
                                        </TooltipContent>
                                    </Tooltip>

                                    <div
                                        className={cn(
                                            "pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-xs transition-opacity",
                                            isAdjustingCenter
                                                ? "opacity-100"
                                                : "opacity-85",
                                        )}
                                    >
                                        <Move className="size-2.5" />
                                        <span>
                                            {isAdjustingCenter
                                                ? `${iconPositionX}% · ${iconPositionY}%`
                                                : "Drag to adjust"}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex w-full items-center justify-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                        className="gap-1.5 text-xs"
                                    >
                                        <Upload className="size-3" />
                                        Replace file
                                    </Button>

                                    {hasCoverFallback && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            onClick={handleSyncWithCover}
                                            className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <RotateCcw className="size-3" />
                                            Sync cover
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                role="button"
                                tabIndex={0}
                                aria-label="Drop, paste, or click to upload icon image"
                                onClick={() => fileInputRef.current?.click()}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        fileInputRef.current?.click();
                                    }
                                }}
                                onDragEnter={handleDragEnter}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => void handleDrop(e)}
                                className={cn(
                                    "group flex min-h-[144px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center select-none transition-all",
                                    isDragOver
                                        ? "border-primary bg-primary/10 ring-4 ring-primary/15"
                                        : "border-border/70 bg-muted/20 hover:border-primary/45 hover:bg-muted/35",
                                )}
                            >
                                <div
                                    className={cn(
                                        "flex size-10 items-center justify-center rounded-full transition-colors",
                                        isDragOver
                                            ? "bg-primary/20 text-primary"
                                            : "bg-muted/60 text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary",
                                    )}
                                >
                                    <Upload className="size-4.5" />
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-xs font-medium text-foreground">
                                        {isDragOver
                                            ? "Drop image to set icon"
                                            : "Drop image here or click to upload"}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">
                                        Supports Ctrl+V paste · PNG, JPG, WebP, GIF
                                    </p>
                                </div>
                            </div>
                        )}

                        {imageError && (
                            <p className="flex items-center gap-1.5 text-[11px] text-red-400">
                                <AlertCircle className="size-3.5 shrink-0" />
                                <span>{imageError}</span>
                            </p>
                        )}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
