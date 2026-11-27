/**
 * CreateCollectionView — Cover-first, zero-friction collection creation workspace
 * with inline Notion-style Emoji/Image icon popover, URL-first browser drag & drop
 * + Ctrl+V media input (external URLs stored directly without downloading; local
 * files & clipboard images saved to vault-storage), 2D pan + zoom, quick preset chips,
 * auto-grow description, grid aspect ratio selector, and interactive Live Preview.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    Check,
    FolderPlus,
    LayoutGrid,
    List,
    Loader2,
    Sparkles,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useLocalStorage } from "@/core/hooks/useLocalStorage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import * as collectionSettingsService from "../api/collectionSettingsService";
import {
    COLLECTION_QUICK_PRESETS,
    type CollectionQuickPreset,
} from "../constants/collectionThemes";
import type { CardAspectPreset } from "../types";
import {
    commitMediaValue,
    extractImageFromDataTransfer,
    isLikelySingleUrl,
    releaseStagedMedia,
    resolveMediaInputToSrc,
    type ExtractedMediaInput,
} from "../utils/mediaDrop";
import { CollectionCard } from "./CollectionCard";
import { CollectionCoverPicker } from "./CollectionCoverPicker";
import { CollectionIcon } from "./CollectionIcon";
import { IconPickerPopover } from "./IconPickerPopover";

const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/.test(navigator.platform);
const submitShortcutLabel = isMac ? "⌘↵" : "Ctrl+Enter";

const ASPECT_RATIO_OPTIONS: {
    value: Extract<CardAspectPreset, "poster" | "square" | "video">;
    ratio: string;
    label: string;
    hint: string;
    boxClass: string;
}[] = [
    {
        value: "poster",
        ratio: "2:3",
        label: "Poster",
        hint: "Films & books",
        boxClass: "h-4 w-3",
    },
    {
        value: "square",
        ratio: "1:1",
        label: "Square",
        hint: "Music & albums",
        boxClass: "h-3.5 w-3.5",
    },
    {
        value: "video",
        ratio: "16:9",
        label: "Wide",
        hint: "Games & videos",
        boxClass: "h-3 w-5",
    },
];

/** Generate a URL-safe slug from a string. */
function toSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
}

export function CreateCollectionView() {
    const {
        collections,
        createDraft,
        addCollection,
        closeCreateCollection,
    } = useCollections();

    const [sidebarCollapsed] = useLocalStorage(
        "vaultrs:sidebar-collapsed",
        false,
    );

    const [name, setName] = useState(createDraft?.initialName ?? "");
    const [icon, setIcon] = useState(createDraft?.initialIcon ?? "");
    const [iconPositionX, setIconPositionX] = useState(50);
    const [iconPositionY, setIconPositionY] = useState(50);
    const [iconPopoverOpen, setIconPopoverOpen] = useState(false);

    const [coverPath, setCoverPath] = useState<string | null>(null);
    const [coverGradient, setCoverGradient] = useState<string>(
        createDraft?.initialGradient ?? "ember",
    );
    const [coverPositionX, setCoverPositionX] = useState<number>(50);
    const [coverPositionY, setCoverPositionY] = useState<number>(50);
    const [coverZoom, setCoverZoom] = useState<number>(100);
    const [importingCover, setImportingCover] = useState(false);
    const [coverError, setCoverError] = useState<string | null>(null);

    const [description, setDescription] = useState("");
    const [descriptionFocused, setDescriptionFocused] = useState(false);

    const [defaultViewMode, setDefaultViewMode] = useState<"GRID" | "LIST">(
        createDraft?.initialViewMode ?? "GRID",
    );
    const [aspectPreset, setAspectPreset] = useState<
        Extract<CardAspectPreset, "poster" | "square" | "video">
    >(
        createDraft?.initialAspectPreset === "square" ||
            createDraft?.initialAspectPreset === "video"
            ? createDraft.initialAspectPreset
            : "poster",
    );

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const nameInputRef = useRef<HTMLInputElement>(null);
    const descriptionRef = useRef<HTMLTextAreaElement>(null);
    const coverZoneRef = useRef<HTMLDivElement | null>(null);
    const previewCardRef = useRef<HTMLDivElement | null>(null);
    const stagedCoverRef = useRef<string | null>(null);
    const stagedIconRef = useRef<string>("");

    const handleCoverPathChange = useCallback((nextPath: string | null) => {
        setCoverPath((prev) => {
            if (prev && prev !== nextPath) {
                releaseStagedMedia(prev);
            }
            stagedCoverRef.current = nextPath;
            return nextPath;
        });
    }, []);

    const handleIconChange = useCallback((nextIcon: string) => {
        setIcon((prev) => {
            if (prev && prev !== nextIcon) {
                releaseStagedMedia(prev);
            }
            stagedIconRef.current = nextIcon;
            return nextIcon;
        });
    }, []);

    // Release any staged in-memory blob previews if the user cancels/unmounts
    useEffect(() => {
        return () => {
            releaseStagedMedia(stagedCoverRef.current);
            releaseStagedMedia(stagedIconRef.current);
        };
    }, []);

    // Sync draft values when triggered from an onboarding preset
    useEffect(() => {
        setName(createDraft?.initialName ?? "");
        setIcon(createDraft?.initialIcon ?? "");
        setIconPositionX(50);
        setIconPositionY(50);
        setCoverGradient(createDraft?.initialGradient ?? "ember");
        setDescription("");
        setDefaultViewMode(createDraft?.initialViewMode ?? "GRID");
        setAspectPreset(
            createDraft?.initialAspectPreset === "square" ||
                createDraft?.initialAspectPreset === "video"
                ? createDraft.initialAspectPreset
                : "poster",
        );
        setError(null);
        setCoverError(null);
    }, [createDraft]);

    // Auto-grow description textarea from 1 line up to 140px
    useEffect(() => {
        const el = descriptionRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    }, [description]);

    // Prevent WebView2 from navigating away if user drops an image/URL slightly outside a dropzone
    useEffect(() => {
        function preventWindowDrop(e: DragEvent) {
            e.preventDefault();
        }
        window.addEventListener("dragover", preventWindowDrop);
        window.addEventListener("drop", preventWindowDrop);
        return () => {
            window.removeEventListener("dragover", preventWindowDrop);
            window.removeEventListener("drop", preventWindowDrop);
        };
    }, []);

    const importCoverFromMedia = useCallback(
        async (input: ExtractedMediaInput) => {
            setImportingCover(true);
            setCoverError(null);
            try {
                const src = await resolveMediaInputToSrc(input);
                handleCoverPathChange(src);
                setCoverPositionX(50);
                setCoverPositionY(50);
                setCoverZoom(100);
            } catch (err) {
                const msg =
                    err instanceof Error
                        ? err.message
                        : "Failed to load cover image";
                setCoverError(msg);
            } finally {
                setImportingCover(false);
            }
        },
        [handleCoverPathChange],
    );

    // Global Ctrl+V / Cmd+V paste anywhere in the form (URL-first, binary fallback)
    useEffect(() => {
        function handlePaste(e: ClipboardEvent) {
            const dt = e.clipboardData;
            if (!dt) return;

            const activeEl = document.activeElement as HTMLElement | null;
            if (activeEl?.closest("[data-slot='popover-content']")) {
                return;
            }

            const isNameInput = activeEl === nameInputRef.current;
            const isOtherTextInput =
                !isNameInput &&
                activeEl &&
                (activeEl.tagName === "INPUT" ||
                    activeEl.tagName === "TEXTAREA" ||
                    activeEl.isContentEditable);

            // 1. URL-first: check single copied image URL
            if (!isOtherTextInput) {
                const plain = dt.getData("text/plain")?.trim() ?? "";
                if (plain && isLikelySingleUrl(plain)) {
                    e.preventDefault();
                    void importCoverFromMedia({ kind: "url", url: plain });
                    return;
                }
            }

            // 2. Copied image binary (Copy Image in Chrome/Edge/Firefox)
            const extracted = extractImageFromDataTransfer(dt);
            if (extracted) {
                if (extracted.kind === "file" || !isOtherTextInput) {
                    e.preventDefault();
                    void importCoverFromMedia(extracted);
                }
            }
        }

        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
    }, [importCoverFromMedia]);

    const slug = useMemo(() => toSlug(name), [name]);

    const slugConflict = useMemo(() => {
        if (!slug) return false;
        return collections.some((c) => c.slug.toLowerCase() === slug);
    }, [collections, slug]);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    const isValid = trimmedName.length > 0 && !slugConflict;
    const showDescCounter = descriptionFocused || description.length > 180;

    const submitCollection = useCallback(async () => {
        if (!isValid || submitting || importingCover) return;

        setSubmitting(true);
        setError(null);

        try {
            // Commit any staged local/clipboard images to vault-storage only upon creation
            const committedCoverPath = await commitMediaValue(coverPath);
            if (committedCoverPath !== coverPath) {
                handleCoverPathChange(committedCoverPath);
            }

            const trimmedIcon = icon.trim();
            const committedIcon = await commitMediaValue(trimmedIcon);
            if ((committedIcon ?? "") !== trimmedIcon) {
                handleIconChange(committedIcon ?? "");
            }

            const created = await addCollection({
                name: trimmedName,
                slug: slug || undefined,
                icon: committedIcon || undefined,
                description: trimmedDesc || undefined,
                cover_path: committedCoverPath ?? undefined,
                cover_gradient: coverGradient,
                cover_position_x: Math.round(coverPositionX),
                cover_position_y: Math.round(coverPositionY),
                cover_zoom: Math.round(coverZoom),
                icon_position_x: Math.round(iconPositionX),
                icon_position_y: Math.round(iconPositionY),
            });

            try {
                await collectionSettingsService.updateSettings(created.id, {
                    appearance: {
                        default_view_mode: defaultViewMode,
                        card_aspect_ratio: aspectPreset,
                    },
                });
            } catch (settingsErr) {
                console.warn(
                    "Created collection, but failed to save initial appearance settings:",
                    settingsErr,
                );
            }
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Failed to create collection";
            setError(message);
            setSubmitting(false);
        }
    }, [
        addCollection,
        aspectPreset,
        coverGradient,
        coverPath,
        coverPositionX,
        coverPositionY,
        coverZoom,
        defaultViewMode,
        handleCoverPathChange,
        handleIconChange,
        icon,
        iconPositionX,
        iconPositionY,
        importingCover,
        isValid,
        slug,
        submitting,
        trimmedDesc,
        trimmedName,
    ]);

    // Escape closes (unless popover handles it) and Ctrl+Enter / Cmd+Enter submits
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape" && !submitting && !iconPopoverOpen) {
                e.preventDefault();
                closeCreateCollection();
            } else if (
                (e.ctrlKey || e.metaKey) &&
                e.key === "Enter" &&
                isValid &&
                !submitting &&
                !importingCover
            ) {
                e.preventDefault();
                void submitCollection();
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        closeCreateCollection,
        iconPopoverOpen,
        importingCover,
        isValid,
        submitCollection,
        submitting,
    ]);

    function handleApplyPreset(preset: CollectionQuickPreset) {
        setName(preset.label);
        setIcon(preset.icon);
        setCoverGradient(preset.gradientId);
        setDefaultViewMode(preset.viewMode);
        if (
            preset.aspectPreset === "poster" ||
            preset.aspectPreset === "square" ||
            preset.aspectPreset === "video"
        ) {
            setAspectPreset(preset.aspectPreset);
        }
        nameInputRef.current?.focus();
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        void submitCollection();
    }

    const previewMetaText =
        defaultViewMode === "GRID"
            ? `Grid · ${aspectPreset === "poster" ? "2:3" : aspectPreset === "square" ? "1:1" : "16:9"}`
            : "Table list";

    return (
        <div className="flex h-full w-full flex-col pb-12 animate-fade-in-up">
            {/* ═══ Flush-Left Page Header ═══ */}
            <div className="mb-5 flex items-start gap-3.5 border-b border-border/50 pb-4">
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={closeCreateCollection}
                            disabled={submitting}
                            aria-label="Go back"
                            className="mt-0.5 shrink-0"
                        >
                            <ArrowLeft className="size-4" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Back (Esc)</TooltipContent>
                </Tooltip>

                <div>
                    <h1 className="text-xl font-bold tracking-tight text-foreground">
                        Create Collection
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        Set a cover image or theme, name your vault, and choose a layout.
                    </p>
                </div>
            </div>

            {/* ═══ Two-Column Workspace ═══ */}
            <form
                onSubmit={handleSubmit}
                className="grid w-full max-w-5xl grid-cols-1 items-start gap-8 lg:grid-cols-12"
            >
                {/* ─── Left Column: Compact Cover-First Form ─── */}
                <div className="space-y-5 rounded-2xl border border-border/70 bg-card/60 p-5 shadow-xs sm:p-6 lg:col-span-7">
                    {/* 1. Cover Image / Gradient Theme */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Cover
                            </Label>
                            <span className="text-[11px] text-muted-foreground/70">
                                {coverPath
                                    ? icon.trim()
                                        ? "Custom cover"
                                        : "Auto-synced to sidebar icon"
                                    : "Gradient backdrop"}
                            </span>
                        </div>

                        <CollectionCoverPicker
                            containerRef={coverZoneRef}
                            coverPath={coverPath}
                            coverGradient={coverGradient}
                            coverPositionX={coverPositionX}
                            coverPositionY={coverPositionY}
                            coverZoom={coverZoom}
                            fallbackSeed={trimmedName || "Untitled"}
                            onCoverPathChange={handleCoverPathChange}
                            onCoverGradientChange={setCoverGradient}
                            onCoverPositionXChange={setCoverPositionX}
                            onCoverPositionYChange={setCoverPositionY}
                            onCoverZoomChange={setCoverZoom}
                            isImporting={importingCover}
                            error={coverError}
                            onClearError={() => setCoverError(null)}
                            onImportStarted={() => setImportingCover(true)}
                            onImportFinished={() => setImportingCover(false)}
                            onImportError={(msg) => setCoverError(msg)}
                        />
                    </div>

                    {/* 2. Name + Inline Icon Popover + Quick Preset Chips */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <Label
                                htmlFor="collection-name-input"
                                className="text-xs font-semibold uppercase tracking-wider text-foreground"
                            >
                                Name <span className="text-primary">*</span>
                            </Label>
                            {slug && (
                                <span
                                    className={cn(
                                        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px]",
                                        slugConflict
                                            ? "bg-destructive/15 text-red-400"
                                            : "bg-muted/70 text-muted-foreground",
                                    )}
                                >
                                    /{slug}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <IconPickerPopover
                                icon={icon}
                                onIconChange={handleIconChange}
                                coverPath={coverPath}
                                coverPositionX={coverPositionX}
                                coverPositionY={coverPositionY}
                                coverZoom={coverZoom}
                                coverGradient={coverGradient}
                                iconPositionX={iconPositionX}
                                iconPositionY={iconPositionY}
                                onIconPositionChange={(x, y) => {
                                    setIconPositionX(x);
                                    setIconPositionY(y);
                                }}
                                open={iconPopoverOpen}
                                onOpenChange={setIconPopoverOpen}
                            />

                            <Input
                                ref={nameInputRef}
                                id="collection-name-input"
                                placeholder="e.g. Films, Reading List, Game Library..."
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoFocus
                                maxLength={80}
                                aria-invalid={slugConflict}
                                className="h-11 flex-1 border-border/90 bg-background text-sm shadow-inner focus-visible:border-primary focus-visible:ring-primary/30"
                            />
                        </div>

                        {slugConflict && (
                            <p className="flex items-center gap-1.5 text-xs text-red-400">
                                <AlertCircle className="size-3.5 shrink-0" />
                                A collection with slug &ldquo;{slug}&rdquo; already exists.
                            </p>
                        )}

                        {/* Quick Preset Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="mr-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground/70">
                                <Sparkles className="size-3" />
                                Presets:
                            </span>
                            {COLLECTION_QUICK_PRESETS.map((preset) => {
                                const isActivePreset =
                                    trimmedName.toLowerCase() ===
                                        preset.label.toLowerCase() &&
                                    icon === preset.icon;
                                return (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() =>
                                            handleApplyPreset(preset)
                                        }
                                        className={cn(
                                            "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-150 active:scale-95",
                                            isActivePreset
                                                ? "border-primary/45 bg-primary/15 text-foreground"
                                                : "border-border/60 bg-background/50 text-muted-foreground hover:border-primary/35 hover:bg-accent/60 hover:text-foreground",
                                        )}
                                    >
                                        <span className="text-xs leading-none">
                                            {preset.icon}
                                        </span>
                                        <span>{preset.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 3. Auto-Grow Description (1 row default, counter on focus or > 180 chars) */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label
                                htmlFor="collection-description-input"
                                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                            >
                                Description{" "}
                                <span className="font-normal lowercase text-muted-foreground/70">
                                    (optional)
                                </span>
                            </Label>
                            {showDescCounter && (
                                <span
                                    className={cn(
                                        "tabular-nums text-[11px] transition-colors",
                                        description.length >= 220
                                            ? "text-amber-400"
                                            : "text-muted-foreground/65",
                                    )}
                                >
                                    {description.length}/240
                                </span>
                            )}
                        </div>
                        <textarea
                            ref={descriptionRef}
                            id="collection-description-input"
                            placeholder="What kind of items belong in this collection?"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            onFocus={() => setDescriptionFocused(true)}
                            onBlur={() => setDescriptionFocused(false)}
                            maxLength={240}
                            rows={1}
                            className="min-h-[38px] w-full resize-none overflow-hidden rounded-lg border border-input bg-background/40 px-3 py-2 text-sm leading-snug text-foreground placeholder:text-muted-foreground/65 outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                        />
                    </div>

                    {/* 4. Default Layout + Conditional Grid Aspect Ratio */}
                    <div className="space-y-3">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Default Layout
                        </Label>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => setDefaultViewMode("GRID")}
                                aria-pressed={defaultViewMode === "GRID"}
                                className={cn(
                                    "group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-all duration-150",
                                    defaultViewMode === "GRID"
                                        ? "border-foreground/30 bg-accent/60 ring-1 ring-foreground/15"
                                        : "border-border/50 bg-background/25 hover:border-border hover:bg-muted/30",
                                )}
                            >
                                <span
                                    className={cn(
                                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                                        defaultViewMode === "GRID"
                                            ? "bg-background text-foreground shadow-2xs"
                                            : "bg-muted/50 text-muted-foreground group-hover:text-foreground",
                                    )}
                                >
                                    <LayoutGrid className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-semibold text-foreground">
                                            Grid Cards
                                        </span>
                                        {defaultViewMode === "GRID" && (
                                            <Check className="size-3.5 text-foreground" />
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                        Cover cards — great for films, books &amp; games.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setDefaultViewMode("LIST")}
                                aria-pressed={defaultViewMode === "LIST"}
                                className={cn(
                                    "group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-all duration-150",
                                    defaultViewMode === "LIST"
                                        ? "border-foreground/30 bg-accent/60 ring-1 ring-foreground/15"
                                        : "border-border/50 bg-background/25 hover:border-border hover:bg-muted/30",
                                )}
                            >
                                <span
                                    className={cn(
                                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                                        defaultViewMode === "LIST"
                                            ? "bg-background text-foreground shadow-2xs"
                                            : "bg-muted/50 text-muted-foreground group-hover:text-foreground",
                                    )}
                                >
                                    <List className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-semibold text-foreground">
                                            Table List
                                        </span>
                                        {defaultViewMode === "LIST" && (
                                            <Check className="size-3.5 text-foreground" />
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                        Compact rows — great for notes, links &amp; records.
                                    </p>
                                </div>
                            </button>
                        </div>

                        {/* Item Card Aspect Ratio Row (only when Grid Cards is selected) */}
                        {defaultViewMode === "GRID" && (
                            <div className="animate-fade-in-down rounded-xl border border-border/50 bg-background/35 p-3">
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        Item Card Aspect Ratio
                                    </span>
                                    <span className="text-[11px] text-muted-foreground/70">
                                        For item covers inside
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    {ASPECT_RATIO_OPTIONS.map((opt) => {
                                        const isSelected =
                                            aspectPreset === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() =>
                                                    setAspectPreset(opt.value)
                                                }
                                                aria-pressed={isSelected}
                                                className={cn(
                                                    "flex cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-all duration-150",
                                                    isSelected
                                                        ? "border-primary/45 bg-primary/10 text-foreground ring-1 ring-primary/25"
                                                        : "border-border/50 bg-card/50 text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground",
                                                )}
                                            >
                                                <span
                                                    aria-hidden
                                                    className={cn(
                                                        "shrink-0 rounded-[3px] border",
                                                        opt.boxClass,
                                                        isSelected
                                                            ? "border-primary bg-primary/20"
                                                            : "border-muted-foreground/40 bg-muted/40",
                                                    )}
                                                />
                                                <div className="min-w-0 leading-tight">
                                                    <div className="flex items-center gap-1 text-xs font-semibold">
                                                        <span>{opt.ratio}</span>
                                                        <span className="font-normal text-muted-foreground">
                                                            {opt.label}
                                                        </span>
                                                    </div>
                                                    <div className="truncate text-[10px] text-muted-foreground/75">
                                                        {opt.hint}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-red-400">
                            <AlertCircle className="mt-0.5 size-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Form Actions */}
                    <div className="flex items-center justify-end gap-3 border-t border-border/50 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeCreateCollection}
                            disabled={submitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={!isValid || submitting || importingCover}
                            className={cn(
                                "min-w-[185px] gap-2 transition-all duration-200",
                                isValid && !submitting && !importingCover
                                    ? "bg-gradient-to-b from-primary to-primary/90 text-primary-foreground shadow-md shadow-primary/30 hover:brightness-110"
                                    : "border border-border/50 bg-muted/50 bg-none text-muted-foreground/50 shadow-none",
                            )}
                        >
                            {submitting ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <FolderPlus className="size-4" />
                            )}
                            <span>
                                {submitting
                                    ? "Creating..."
                                    : "Create collection"}
                            </span>
                            {isValid && !submitting && !importingCover && (
                                <kbd className="ml-0.5 rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary-foreground/90">
                                    {submitShortcutLabel}
                                </kbd>
                            )}
                        </Button>
                    </div>
                </div>

                {/* ─── Right Column: Interactive Live Preview (Home Card + Real-Time Sidebar) ─── */}
                <div className="space-y-5 lg:sticky lg:top-6 lg:col-span-5">
                    {/* 1. Home Card Preview */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground/75">
                            <span>Live Preview · Home Card</span>
                            <span className="font-normal normal-case text-muted-foreground/65">
                                Drop image or click to edit
                            </span>
                        </div>

                        <CollectionCard
                            containerRef={previewCardRef}
                            name={name}
                            icon={icon}
                            description={description}
                            coverPath={coverPath}
                            coverGradient={coverGradient}
                            coverPositionX={coverPositionX}
                            coverPositionY={coverPositionY}
                            coverZoom={coverZoom}
                            iconPositionX={iconPositionX}
                            iconPositionY={iconPositionY}
                            itemCount={0}
                            metaText={previewMetaText}
                            interactivePreview
                            onDropMedia={(input) =>
                                void importCoverFromMedia(input)
                            }
                            onDropMediaError={(msg) => setCoverError(msg)}
                            onClickIcon={() => setIconPopoverOpen(true)}
                            onClickTitle={() => nameInputRef.current?.focus()}
                            onClickDescription={() =>
                                descriptionRef.current?.focus()
                            }
                            onClickCover={() =>
                                coverZoneRef.current?.scrollIntoView({
                                    behavior: "smooth",
                                    block: "nearest",
                                })
                            }
                        />
                    </div>

                    {/* 2. Sidebar Preview (Synced with actual Sidebar collapsed/expanded state) */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground/75">
                            <span>Sidebar Appearance</span>
                            <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium normal-case text-muted-foreground">
                                {sidebarCollapsed ? "Collapsed" : "Expanded"}
                            </span>
                        </div>

                        <div className="rounded-2xl border border-border/60 bg-card/90 p-3 shadow-sm">
                            {sidebarCollapsed ? (
                                <div className="flex items-center gap-3.5">
                                    {/* Mini 60px collapsed sidebar rail matching Sidebar.tsx */}
                                    <div className="relative flex w-[56px] shrink-0 flex-col items-center justify-center rounded-xl border border-border/50 bg-background/50 py-2.5">
                                        <span
                                            aria-hidden
                                            className="pointer-events-none absolute top-1/2 -left-0.5 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_8px_oklch(0.646_0.222_41.116/0.5)]"
                                        />
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setIconPopoverOpen(true)
                                                    }
                                                    aria-label="Edit collection icon"
                                                    className="flex size-9 cursor-pointer items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/30 ring-inset shadow-2xs transition-transform hover:scale-105"
                                                >
                                                    <CollectionIcon
                                                        icon={icon}
                                                        coverPath={coverPath}
                                                        coverPositionX={
                                                            coverPositionX
                                                        }
                                                        coverPositionY={
                                                            coverPositionY
                                                        }
                                                        coverZoom={coverZoom}
                                                        iconPositionX={
                                                            iconPositionX
                                                        }
                                                        iconPositionY={
                                                            iconPositionY
                                                        }
                                                        coverGradient={
                                                            coverGradient
                                                        }
                                                        fallbackSeed={
                                                            trimmedName ||
                                                            "Untitled"
                                                        }
                                                        size="md"
                                                        className="size-7 rounded-md"
                                                    />
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent side="right">
                                                {trimmedName ||
                                                    "Untitled collection"}{" "}
                                                (0)
                                            </TooltipContent>
                                        </Tooltip>
                                    </div>

                                    <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                                        <p className="font-medium text-foreground">
                                            Compact rail icon
                                        </p>
                                        <p className="mt-0.5 leading-snug">
                                            {icon.trim()
                                                ? "Showing your custom icon."
                                                : coverPath
                                                  ? "Synced from cover focal point."
                                                  : "Pick an icon or add a cover."}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden
                                        className="pointer-events-none absolute top-1/2 -left-1 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_8px_oklch(0.646_0.222_41.116/0.5)]"
                                    />
                                    <div className="flex h-9 w-full items-center gap-2.5 rounded-lg bg-gradient-to-r from-primary/[0.15] via-primary/[0.07] to-transparent pr-2.5 pl-2 ring-1 ring-primary/25 ring-inset shadow-2xs">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setIconPopoverOpen(true)
                                            }
                                            title="Click to change icon"
                                            className="flex size-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md bg-background/80 ring-1 ring-primary/25 shadow-2xs transition-transform hover:scale-105"
                                        >
                                            <CollectionIcon
                                                icon={icon}
                                                coverPath={coverPath}
                                                coverPositionX={coverPositionX}
                                                coverPositionY={coverPositionY}
                                                coverZoom={coverZoom}
                                                iconPositionX={iconPositionX}
                                                iconPositionY={iconPositionY}
                                                coverGradient={coverGradient}
                                                fallbackSeed={
                                                    trimmedName || "Untitled"
                                                }
                                                size="sm"
                                                className="size-full rounded-md"
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                nameInputRef.current?.focus()
                                            }
                                            title="Click to edit name"
                                            className={cn(
                                                "min-w-0 flex-1 cursor-pointer truncate text-left text-[13.5px] font-medium hover:underline",
                                                trimmedName
                                                    ? "text-foreground"
                                                    : "italic text-muted-foreground/70",
                                            )}
                                        >
                                            {trimmedName ||
                                                "Untitled collection"}
                                        </button>

                                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-primary/90">
                                            0
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}

export default CreateCollectionView;
