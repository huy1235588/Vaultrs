/**
 * CollectionSettingsView — Unified workspace for configuring collection identity,
 * cover & sidebar appearance, default view/sorting rules, item cover settings,
 * and destructive collection actions.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AlertCircle,
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ArrowUpDown,
    Check,
    Image,
    Info,
    LayoutGrid,
    Loader2,
    Lock,
    Save,
    Settings,
    SlidersHorizontal,
    Table2,
    Trash2,
    Undo2,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useLocalStorage } from "@/core/hooks/useLocalStorage";
import type { SortField, SortOrder } from "@/core/types/common";
import { UnsavedChangesDialog } from "@/components/UnsavedChangesDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
    ASPECT_RATIO_OPTIONS,
    SORT_FIELD_OPTIONS,
} from "../constants/viewOptionsConfig";
import { useCollectionSettings } from "../hooks/useCollectionSettings";
import { syncCollectionDefaultPrefs } from "../hooks/useCollectionViewPrefs";
import { CollectionIcon } from "./CollectionIcon";
import { DeleteCollectionDialog } from "./DeleteCollectionDialog";
import { IconPickerPopover } from "./IconPickerPopover";
import { InteractiveCoverCard } from "./InteractiveCoverCard";
import {
    commitMediaValue,
    extractImageFromDataTransfer,
    isLikelySingleUrl,
    releaseStagedMedia,
    resolveMediaInputToSrc,
    type ExtractedMediaInput,
} from "../utils/mediaDrop";
import type {
    AppearanceSettings,
    BehaviorSettings,
    CardAspectPreset,
    MediaSettings,
} from "../types";

const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/.test(navigator.platform);
const saveShortcutLabel = isMac ? "⌘S" : "Ctrl+S";

const PRESET_ASPECT_OPTIONS = ASPECT_RATIO_OPTIONS.filter(
    (opt) => opt.value !== "custom",
);

const CARD_SIZE_OPTIONS: {
    value: AppearanceSettings["card_size"];
    label: string;
}[] = [
        { value: "SMALL", label: "Small" },
        { value: "MEDIUM", label: "Medium" },
        { value: "LARGE", label: "Large" },
    ];

function resolveValidAspect(raw: string | undefined): CardAspectPreset {
    const found = PRESET_ASPECT_OPTIONS.find((o) => o.value === raw);
    return found ? found.value : "poster";
}

function resolveValidSortField(raw: string | undefined): SortField {
    if (raw === "title" || raw === "created_at" || raw === "updated_at") {
        return raw;
    }
    return "created_at";
}

export function CollectionSettingsView() {
    const {
        selectedCollection,
        attributes,
        editCollection,
        setActiveSubView,
        setNavigationGuard,
    } = useCollections();
    const {
        settings,
        isLoading: settingsLoading,
        error: settingsLoadError,
        updateSettings,
    } = useCollectionSettings(selectedCollection?.id);

    const [sidebarCollapsed] = useLocalStorage(
        "vaultrs:sidebar-collapsed",
        false,
    );

    // ─── Identity & Cover State ───
    const [name, setName] = useState(selectedCollection?.name ?? "");
    const [icon, setIcon] = useState(selectedCollection?.icon ?? "");
    const [description, setDescription] = useState(
        selectedCollection?.description ?? "",
    );
    const [descriptionFocused, setDescriptionFocused] = useState(false);
    const [coverPath, setCoverPath] = useState<string | null>(
        selectedCollection?.cover_path ?? null,
    );
    const [coverGradient, setCoverGradient] = useState<string>(
        selectedCollection?.cover_gradient ?? "ember",
    );
    const [coverPositionX, setCoverPositionX] = useState<number>(
        selectedCollection?.cover_position_x ?? 50,
    );
    const [coverPositionY, setCoverPositionY] = useState<number>(
        selectedCollection?.cover_position_y ?? 50,
    );
    const [coverZoom, setCoverZoom] = useState<number>(
        selectedCollection?.cover_zoom ?? 100,
    );
    const [iconPositionX, setIconPositionX] = useState<number>(
        selectedCollection?.icon_position_x ?? 50,
    );
    const [iconPositionY, setIconPositionY] = useState<number>(
        selectedCollection?.icon_position_y ?? 50,
    );
    const [iconPopoverOpen, setIconPopoverOpen] = useState(false);
    const [importingCover, setImportingCover] = useState(false);
    const [coverError, setCoverError] = useState<string | null>(null);

    // ─── Appearance, Behavior & Item Covers State ───
    const [defaultViewMode, setDefaultViewMode] = useState<"GRID" | "TABLE">(
        "TABLE",
    );
    const [cardAspectRatio, setCardAspectRatio] =
        useState<CardAspectPreset>("poster");
    const [cardSize, setCardSize] =
        useState<AppearanceSettings["card_size"]>("MEDIUM");
    const [showTitleOnCard, setShowTitleOnCard] = useState(true);
    const [defaultSortField, setDefaultSortField] =
        useState<SortField>("created_at");
    const [defaultSortOrder, setDefaultSortOrder] =
        useState<SortOrder>("DESC");
    const [itemCoversEnabled, setItemCoversEnabled] = useState(true);

    // ─── Save & Navigation Guard State ───
    const [saving, setSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [unsavedOpen, setUnsavedOpen] = useState(false);

    const nameInputRef = useRef<HTMLInputElement>(null);
    const descInputRef = useRef<HTMLTextAreaElement>(null);
    const stagedCoverRef = useRef<string | null>(null);
    const stagedIconRef = useRef<string>("");
    const savedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
    );
    const pendingNavigationRef = useRef<(() => void) | null>(null);
    const bypassGuardRef = useRef(false);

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

    // Sync identity fields when selectedCollection changes
    useEffect(() => {
        if (!selectedCollection) return;
        releaseStagedMedia(stagedCoverRef.current);
        releaseStagedMedia(stagedIconRef.current);
        stagedCoverRef.current = selectedCollection.cover_path ?? null;
        stagedIconRef.current = selectedCollection.icon ?? "";
        setName(selectedCollection.name);
        setIcon(selectedCollection.icon ?? "");
        setDescription(selectedCollection.description ?? "");
        setCoverPath(selectedCollection.cover_path ?? null);
        setCoverGradient(selectedCollection.cover_gradient ?? "ember");
        setCoverPositionX(selectedCollection.cover_position_x ?? 50);
        setCoverPositionY(selectedCollection.cover_position_y ?? 50);
        setCoverZoom(selectedCollection.cover_zoom ?? 100);
        setIconPositionX(selectedCollection.icon_position_x ?? 50);
        setIconPositionY(selectedCollection.icon_position_y ?? 50);
        setSaveError(null);
        setCoverError(null);
    }, [selectedCollection]);

    // Sync collection settings fields when settings load/update
    useEffect(() => {
        if (
            !settings ||
            !selectedCollection ||
            settings.collection_id !== selectedCollection.id
        ) {
            return;
        }
        setDefaultViewMode(
            settings.appearance.default_view_mode === "GRID" ? "GRID" : "TABLE",
        );
        setCardAspectRatio(
            resolveValidAspect(settings.appearance.card_aspect_ratio),
        );
        setCardSize(settings.appearance.card_size ?? "MEDIUM");
        setShowTitleOnCard(settings.appearance.show_title_on_card ?? true);
        setDefaultSortField(
            resolveValidSortField(settings.behavior.default_sort_field),
        );
        setDefaultSortOrder(
            settings.behavior.default_sort_order === "ASC" ? "ASC" : "DESC",
        );
        setItemCoversEnabled(
            Boolean(settings.media.media_enabled && settings.media.cover_enabled),
        );
    }, [settings, selectedCollection]);

    // Auto-grow description textarea up to 140px
    useEffect(() => {
        const el = descInputRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    }, [description]);

    // Cleanup timers & staged blob URLs on unmount
    useEffect(() => {
        return () => {
            if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
            releaseStagedMedia(stagedCoverRef.current);
            releaseStagedMedia(stagedIconRef.current);
        };
    }, []);

    // Prevent WebView2 from navigating away if user drops an image slightly outside the card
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

    // Global Ctrl+V / Cmd+V paste anywhere on the page (URL-first, binary fallback)
    useEffect(() => {
        function handlePaste(e: ClipboardEvent) {
            const dt = e.clipboardData;
            if (!dt) return;

            const activeEl = document.activeElement as HTMLElement | null;
            if (
                activeEl?.closest("[data-slot='popover-content']") ||
                activeEl?.closest("[role='dialog']")
            ) {
                return;
            }

            const isTextInput =
                activeEl &&
                (activeEl.tagName === "INPUT" ||
                    activeEl.tagName === "TEXTAREA" ||
                    activeEl.isContentEditable);

            if (!isTextInput) {
                const plain = dt.getData("text/plain")?.trim() ?? "";
                if (plain && isLikelySingleUrl(plain)) {
                    e.preventDefault();
                    void importCoverFromMedia({ kind: "url", url: plain });
                    return;
                }
            }

            const extracted = extractImageFromDataTransfer(dt);
            if (extracted && (extracted.kind === "file" || !isTextInput)) {
                e.preventDefault();
                void importCoverFromMedia(extracted);
            }
        }

        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
    }, [importCoverFromMedia]);

    const trimmedName = name.trim();
    const isNameValid = trimmedName.length > 0;
    const settingsReady = Boolean(
        settings &&
        selectedCollection &&
        settings.collection_id === selectedCollection.id,
    );

    const isGeneralDirty = useMemo(() => {
        if (!selectedCollection) return false;
        return (
            trimmedName !== selectedCollection.name ||
            icon.trim() !== (selectedCollection.icon ?? "") ||
            description.trim() !== (selectedCollection.description ?? "") ||
            (coverPath ?? null) !== (selectedCollection.cover_path ?? null) ||
            coverGradient !== (selectedCollection.cover_gradient ?? "ember") ||
            Math.round(coverPositionX) !==
            (selectedCollection.cover_position_x ?? 50) ||
            Math.round(coverPositionY) !==
            (selectedCollection.cover_position_y ?? 50) ||
            Math.round(coverZoom) !== (selectedCollection.cover_zoom ?? 100) ||
            Math.round(iconPositionX) !==
            (selectedCollection.icon_position_x ?? 50) ||
            Math.round(iconPositionY) !==
            (selectedCollection.icon_position_y ?? 50)
        );
    }, [
        selectedCollection,
        trimmedName,
        icon,
        description,
        coverPath,
        coverGradient,
        coverPositionX,
        coverPositionY,
        coverZoom,
        iconPositionX,
        iconPositionY,
    ]);

    const isSettingsDirty = useMemo(() => {
        if (!settingsReady || !settings) return false;
        const savedViewMode =
            settings.appearance.default_view_mode === "GRID" ? "GRID" : "TABLE";
        const savedAspect = resolveValidAspect(
            settings.appearance.card_aspect_ratio,
        );
        const savedSize = settings.appearance.card_size ?? "MEDIUM";
        const savedShowTitle = settings.appearance.show_title_on_card ?? true;
        const savedSortField = resolveValidSortField(
            settings.behavior.default_sort_field,
        );
        const savedSortOrder =
            settings.behavior.default_sort_order === "ASC" ? "ASC" : "DESC";
        const savedCoversEnabled = Boolean(
            settings.media.media_enabled && settings.media.cover_enabled,
        );

        return (
            defaultViewMode !== savedViewMode ||
            cardAspectRatio !== savedAspect ||
            cardSize !== savedSize ||
            showTitleOnCard !== savedShowTitle ||
            defaultSortField !== savedSortField ||
            defaultSortOrder !== savedSortOrder ||
            itemCoversEnabled !== savedCoversEnabled
        );
    }, [
        settingsReady,
        settings,
        defaultViewMode,
        cardAspectRatio,
        cardSize,
        showTitleOnCard,
        defaultSortField,
        defaultSortOrder,
        itemCoversEnabled,
    ]);

    const isDirty = isGeneralDirty || isSettingsDirty;

    const handleDiscard = useCallback(() => {
        if (!selectedCollection) return;
        const origCover = selectedCollection.cover_path ?? null;
        const origIcon = selectedCollection.icon ?? "";
        if (stagedCoverRef.current && stagedCoverRef.current !== origCover) {
            releaseStagedMedia(stagedCoverRef.current);
        }
        if (stagedIconRef.current && stagedIconRef.current !== origIcon) {
            releaseStagedMedia(stagedIconRef.current);
        }
        stagedCoverRef.current = origCover;
        stagedIconRef.current = origIcon;

        setName(selectedCollection.name);
        setIcon(origIcon);
        setDescription(selectedCollection.description ?? "");
        setCoverPath(origCover);
        setCoverGradient(selectedCollection.cover_gradient ?? "ember");
        setCoverPositionX(selectedCollection.cover_position_x ?? 50);
        setCoverPositionY(selectedCollection.cover_position_y ?? 50);
        setCoverZoom(selectedCollection.cover_zoom ?? 100);
        setIconPositionX(selectedCollection.icon_position_x ?? 50);
        setIconPositionY(selectedCollection.icon_position_y ?? 50);
        setCoverError(null);
        setSaveError(null);

        if (settings && settings.collection_id === selectedCollection.id) {
            setDefaultViewMode(
                settings.appearance.default_view_mode === "GRID"
                    ? "GRID"
                    : "TABLE",
            );
            setCardAspectRatio(
                resolveValidAspect(settings.appearance.card_aspect_ratio),
            );
            setCardSize(settings.appearance.card_size ?? "MEDIUM");
            setShowTitleOnCard(settings.appearance.show_title_on_card ?? true);
            setDefaultSortField(
                resolveValidSortField(settings.behavior.default_sort_field),
            );
            setDefaultSortOrder(
                settings.behavior.default_sort_order === "ASC" ? "ASC" : "DESC",
            );
            setItemCoversEnabled(
                Boolean(
                    settings.media.media_enabled &&
                    settings.media.cover_enabled,
                ),
            );
        }
    }, [selectedCollection, settings]);

    const performSave = useCallback(async (): Promise<boolean> => {
        if (
            !selectedCollection ||
            !isNameValid ||
            !isDirty ||
            saving ||
            importingCover
        ) {
            return false;
        }

        setSaving(true);
        setSaveError(null);

        try {
            if (isGeneralDirty) {
                const committedCoverPath = await commitMediaValue(coverPath);
                if (committedCoverPath !== coverPath) {
                    handleCoverPathChange(committedCoverPath);
                }

                const trimmedIcon = icon.trim();
                const committedIcon = await commitMediaValue(trimmedIcon);
                if ((committedIcon ?? "") !== trimmedIcon) {
                    handleIconChange(committedIcon ?? "");
                }

                await editCollection(selectedCollection.id, {
                    name: trimmedName,
                    icon: committedIcon ?? "",
                    description: description.trim(),
                    cover_path: committedCoverPath ?? "",
                    cover_gradient: coverGradient,
                    cover_position_x: Math.round(coverPositionX),
                    cover_position_y: Math.round(coverPositionY),
                    cover_zoom: Math.round(coverZoom),
                    icon_position_x: Math.round(iconPositionX),
                    icon_position_y: Math.round(iconPositionY),
                });
            }

            if (isSettingsDirty && settings) {
                const nextAppearance: AppearanceSettings = {
                    ...settings.appearance,
                    default_view_mode: defaultViewMode,
                    card_aspect_ratio: cardAspectRatio,
                    card_size: cardSize,
                    show_title_on_card: itemCoversEnabled
                        ? showTitleOnCard
                        : true,
                };
                const nextBehavior: BehaviorSettings = {
                    ...settings.behavior,
                    default_sort_field: defaultSortField,
                    default_sort_order: defaultSortOrder,
                };
                const nextMedia: MediaSettings = {
                    ...settings.media,
                    media_enabled: itemCoversEnabled,
                    cover_enabled: itemCoversEnabled,
                };

                await updateSettings({
                    appearance: nextAppearance,
                    behavior: nextBehavior,
                    media: nextMedia,
                });

                syncCollectionDefaultPrefs(
                    selectedCollection.id,
                    nextAppearance,
                    nextBehavior,
                );
            }

            setJustSaved(true);
            if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
            savedTimerRef.current = setTimeout(() => setJustSaved(false), 2500);
            return true;
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to save collection settings";
            setSaveError(msg);
            return false;
        } finally {
            setSaving(false);
        }
    }, [
        selectedCollection,
        isNameValid,
        isDirty,
        saving,
        importingCover,
        isGeneralDirty,
        isSettingsDirty,
        settings,
        coverPath,
        handleCoverPathChange,
        icon,
        handleIconChange,
        editCollection,
        trimmedName,
        description,
        coverGradient,
        coverPositionX,
        coverPositionY,
        coverZoom,
        iconPositionX,
        iconPositionY,
        defaultViewMode,
        cardAspectRatio,
        cardSize,
        itemCoversEnabled,
        showTitleOnCard,
        defaultSortField,
        defaultSortOrder,
        updateSettings,
    ]);

    // Register navigation guard so Back, Manage Fields, Breadcrumbs & Sidebar warn on unsaved edits
    useEffect(() => {
        if (!isDirty) {
            setNavigationGuard(null);
            return;
        }
        setNavigationGuard((proceed) => {
            if (bypassGuardRef.current) return false;
            pendingNavigationRef.current = proceed;
            setUnsavedOpen(true);
            return true;
        });
        return () => setNavigationGuard(null);
    }, [isDirty, setNavigationGuard]);

    const handleConfirmDiscardAndExit = useCallback(() => {
        handleDiscard();
        setUnsavedOpen(false);
        const next = pendingNavigationRef.current;
        pendingNavigationRef.current = null;
        if (next) {
            bypassGuardRef.current = true;
            next();
            bypassGuardRef.current = false;
        }
    }, [handleDiscard]);

    const handleConfirmSaveAndExit = useCallback(async () => {
        const ok = await performSave();
        if (!ok) return;
        setUnsavedOpen(false);
        const next = pendingNavigationRef.current;
        pendingNavigationRef.current = null;
        if (next) {
            bypassGuardRef.current = true;
            next();
            bypassGuardRef.current = false;
        }
    }, [performSave]);

    // Global keyboard shortcuts: Ctrl+S / Cmd+S to save, Escape to return to items
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (unsavedOpen || deleteOpen || iconPopoverOpen) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                if (isDirty && isNameValid && !saving && !importingCover) {
                    void performSave();
                }
            } else if (e.key === "Escape") {
                const activeEl = document.activeElement as HTMLElement | null;
                if (
                    activeEl?.closest("[data-slot='popover-content']") ||
                    activeEl?.closest("[data-slot='select-content']")
                ) {
                    return;
                }
                e.preventDefault();
                setActiveSubView("items");
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        unsavedOpen,
        deleteOpen,
        iconPopoverOpen,
        isDirty,
        isNameValid,
        saving,
        importingCover,
        performSave,
        setActiveSubView,
    ]);

    if (!selectedCollection) return null;

    const showDescCounter = descriptionFocused || description.length > 180;
    const activeAspectMeta = PRESET_ASPECT_OPTIONS.find(
        (o) => o.value === cardAspectRatio,
    );
    const previewMetaText =
        defaultViewMode === "GRID"
            ? `Grid · ${activeAspectMeta?.ratioLabel ?? "2:3"}`
            : "Table";
    const displayError = saveError ?? settingsLoadError;

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col animate-slide-in-right">
            {/* ═══ Page Header ═══ */}
            <div className="mb-6 flex flex-col justify-between gap-4 border-b border-border/50 pb-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => setActiveSubView("items")}
                                aria-label="Back to items"
                                className="mt-1 shrink-0"
                            >
                                <ArrowLeft className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                            Back to items (Esc)
                        </TooltipContent>
                    </Tooltip>

                    <div>
                        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground">
                            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-base text-primary">
                                <Settings className="size-4" />
                            </span>
                            Collection Settings
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Configure visual identity, default view layout, and item cover settings for{" "}
                            <span className="font-medium text-foreground">
                                &ldquo;{selectedCollection.name}&rdquo;
                            </span>
                            .
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5 self-end sm:self-center">
                    {justSaved && !isDirty && (
                        <Badge
                            variant="secondary"
                            className="gap-1 border-emerald-500/20 bg-emerald-500/10 text-xs font-medium text-emerald-600 animate-scale-in dark:text-emerald-400"
                        >
                            <Check className="size-3" />
                            Saved
                        </Badge>
                    )}

                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveSubView("fields")}
                        className="gap-1.5 text-xs"
                    >
                        <SlidersHorizontal className="size-3.5" />
                        <span>Manage Fields</span>
                        <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] font-semibold tabular-nums text-muted-foreground">
                            {attributes.length}
                        </span>
                    </Button>
                </div>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void performSave();
                }}
                className="space-y-6"
            >
                {/* ═══ SECTION 1: IDENTITY & APPEARANCE ═══ */}
                <Card className="border-border/80 bg-card/60 shadow-xs">
                    <CardHeader className="pb-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                <Info className="size-3.5" />
                            </div>
                            <div>
                                <CardTitle className="text-base">
                                    Identity &amp; Appearance
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Customize the name, icon, description, and collection cover shown across your vault.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent>
                        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
                            {/* Left Column: Name, Slug, Icon & Description */}
                            <div className="space-y-5 lg:col-span-7">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label
                                            htmlFor="collection-name"
                                            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                                        >
                                            Name &amp; Icon{" "}
                                            <span className="text-destructive">
                                                *
                                            </span>
                                        </Label>

                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span className="inline-flex cursor-default items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                                                    <Lock className="size-2.5 opacity-70" />
                                                    /{selectedCollection.slug}
                                                </span>
                                            </TooltipTrigger>
                                            <TooltipContent side="top">
                                                Collection slug identifier (kept stable when renaming)
                                            </TooltipContent>
                                        </Tooltip>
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
                                            id="collection-name"
                                            value={name}
                                            onChange={(e) =>
                                                setName(e.target.value)
                                            }
                                            maxLength={80}
                                            aria-invalid={!isNameValid}
                                            placeholder="Collection name..."
                                            className="h-11 flex-1"
                                        />
                                    </div>

                                    {!isNameValid && (
                                        <p className="flex items-center gap-1.5 text-xs text-destructive">
                                            <AlertCircle className="size-3.5 shrink-0" />
                                            Collection name is required.
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label
                                            htmlFor="collection-description"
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
                                        ref={descInputRef}
                                        id="collection-description"
                                        value={description}
                                        onChange={(e) =>
                                            setDescription(e.target.value)
                                        }
                                        onFocus={() =>
                                            setDescriptionFocused(true)
                                        }
                                        onBlur={() =>
                                            setDescriptionFocused(false)
                                        }
                                        maxLength={240}
                                        rows={2}
                                        placeholder="What kind of items belong in this collection?"
                                        className="min-h-[60px] w-full resize-none overflow-hidden rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-snug text-foreground placeholder:text-muted-foreground outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/20"
                                    />
                                </div>

                                {/* Real-time Sidebar Preview */}
                                <div className="space-y-2 pt-1">
                                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        <span>Sidebar Appearance</span>
                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium normal-case text-muted-foreground">
                                            {sidebarCollapsed
                                                ? "Collapsed"
                                                : "Expanded"}
                                        </span>
                                    </div>

                                    <div className="rounded-xl border border-border/60 bg-background/40 p-2.5">
                                        {sidebarCollapsed ? (
                                            <div className="flex items-center gap-3.5">
                                                <div className="relative flex w-[52px] shrink-0 flex-col items-center justify-center rounded-lg border border-border/50 bg-card py-2">
                                                    <span
                                                        aria-hidden
                                                        className="pointer-events-none absolute top-1/2 -left-0.5 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setIconPopoverOpen(
                                                                true,
                                                            )
                                                        }
                                                        aria-label="Edit collection icon"
                                                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/30 ring-inset transition-transform hover:scale-105"
                                                    >
                                                        <CollectionIcon
                                                            icon={icon}
                                                            coverPath={
                                                                coverPath
                                                            }
                                                            coverPositionX={
                                                                coverPositionX
                                                            }
                                                            coverPositionY={
                                                                coverPositionY
                                                            }
                                                            coverZoom={
                                                                coverZoom
                                                            }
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
                                                            className="size-6 rounded-md"
                                                        />
                                                    </button>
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
                                                                : "Pick an icon or add a collection cover."}
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="relative flex items-center">
                                                <span
                                                    aria-hidden
                                                    className="pointer-events-none absolute top-1/2 -left-1 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary"
                                                />
                                                <div className="flex h-9 w-full items-center gap-2.5 rounded-lg bg-gradient-to-r from-primary/[0.15] via-primary/[0.07] to-transparent pr-2.5 pl-2 ring-1 ring-primary/25 ring-inset">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setIconPopoverOpen(
                                                                true,
                                                            )
                                                        }
                                                        title="Click to change icon"
                                                        className="flex size-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md bg-background/80 ring-1 ring-primary/25 transition-transform hover:scale-105"
                                                    >
                                                        <CollectionIcon
                                                            icon={icon}
                                                            coverPath={
                                                                coverPath
                                                            }
                                                            coverPositionX={
                                                                coverPositionX
                                                            }
                                                            coverPositionY={
                                                                coverPositionY
                                                            }
                                                            coverZoom={
                                                                coverZoom
                                                            }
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
                                                            size="sm"
                                                            className="size-full rounded-md"
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            nameInputRef.current?.focus()
                                                        }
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
                                                        {selectedCollection.item_count ??
                                                            0}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Interactive Collection Cover Card */}
                            <div className="space-y-2 lg:col-span-5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Collection Cover &amp; Home Card
                                    </Label>
                                    {(!coverPath || !icon.trim()) && (
                                        <span className="text-[11px] text-muted-foreground/70">
                                            {coverPath
                                                ? "Synced to icon"
                                                : "Click text to edit"}
                                        </span>
                                    )}
                                </div>
                                <InteractiveCoverCard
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
                                    itemCount={
                                        selectedCollection.item_count ?? 0
                                    }
                                    metaText={previewMetaText}
                                    onCoverPathChange={handleCoverPathChange}
                                    onCoverGradientChange={setCoverGradient}
                                    onCoverPositionXChange={setCoverPositionX}
                                    onCoverPositionYChange={setCoverPositionY}
                                    onCoverZoomChange={setCoverZoom}
                                    onClickIcon={() => setIconPopoverOpen(true)}
                                    onClickTitle={() =>
                                        nameInputRef.current?.focus()
                                    }
                                    onClickDescription={() =>
                                        descInputRef.current?.focus()
                                    }
                                    isImporting={importingCover}
                                    error={coverError}
                                    onClearError={() => setCoverError(null)}
                                    onImportStarted={() =>
                                        setImportingCover(true)
                                    }
                                    onImportFinished={() =>
                                        setImportingCover(false)
                                    }
                                    onImportError={(msg) => setCoverError(msg)}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* ═══ SECTION 2: DEFAULT VIEW & SORTING ═══ */}
                <Card className="border-border/80 bg-card/60 shadow-xs">
                    <CardHeader className="pb-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                <LayoutGrid className="size-3.5" />
                            </div>
                            <div>
                                <CardTitle className="text-base">
                                    Default View &amp; Sorting
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Set the default presentation layout, card proportions, and item ordering for this collection.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-6">
                        {settingsLoading || !settingsReady ? (
                            <div className="space-y-3 py-2">
                                <div className="h-16 animate-pulse rounded-xl bg-muted/40" />
                                <div className="h-12 animate-pulse rounded-xl bg-muted/40" />
                            </div>
                        ) : (
                            <>
                                {/* Default Layout Mode */}
                                <div className="space-y-2.5">
                                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Default View Mode
                                    </Label>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDefaultViewMode("GRID")
                                            }
                                            aria-pressed={
                                                defaultViewMode === "GRID"
                                            }
                                            className={cn(
                                                "group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150",
                                                defaultViewMode === "GRID"
                                                    ? "border-primary/45 bg-primary/10 ring-1 ring-primary/25"
                                                    : "border-border/60 bg-background/30 hover:border-border hover:bg-muted/30",
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                                                    defaultViewMode === "GRID"
                                                        ? "bg-primary/20 text-primary"
                                                        : "bg-muted/60 text-muted-foreground group-hover:text-foreground",
                                                )}
                                            >
                                                <LayoutGrid className="size-4" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-semibold text-foreground">
                                                        Grid
                                                    </span>
                                                    {defaultViewMode ===
                                                        "GRID" && (
                                                            <Check className="size-3.5 text-primary" />
                                                        )}
                                                </div>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                                    Visual cards — ideal for films, books &amp; games.
                                                </p>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDefaultViewMode("TABLE")
                                            }
                                            aria-pressed={
                                                defaultViewMode === "TABLE"
                                            }
                                            className={cn(
                                                "group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150",
                                                defaultViewMode === "TABLE"
                                                    ? "border-primary/45 bg-primary/10 ring-1 ring-primary/25"
                                                    : "border-border/60 bg-background/30 hover:border-border hover:bg-muted/30",
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                                                    defaultViewMode === "TABLE"
                                                        ? "bg-primary/20 text-primary"
                                                        : "bg-muted/60 text-muted-foreground group-hover:text-foreground",
                                                )}
                                            >
                                                <Table2 className="size-4" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-semibold text-foreground">
                                                        Table
                                                    </span>
                                                    {defaultViewMode ===
                                                        "TABLE" && (
                                                            <Check className="size-3.5 text-primary" />
                                                        )}
                                                </div>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                                    Structured rows — ideal for notes, links &amp; records.
                                                </p>
                                            </div>
                                        </button>
                                    </div>
                                </div>

                                {/* Conditional Grid Appearance Defaults */}
                                {defaultViewMode === "GRID" && (
                                    <div className="space-y-4 rounded-xl border border-border/60 bg-background/35 p-4 animate-fade-in-down">
                                        {itemCoversEnabled && (
                                            <div className="space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                        Item Card Aspect Ratio
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground/70">
                                                        Default cover proportion
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                                                    {PRESET_ASPECT_OPTIONS.map(
                                                        (opt) => {
                                                            const selected =
                                                                cardAspectRatio ===
                                                                opt.value;
                                                            return (
                                                                <button
                                                                    key={
                                                                        opt.value
                                                                    }
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setCardAspectRatio(
                                                                            opt.value,
                                                                        )
                                                                    }
                                                                    aria-pressed={
                                                                        selected
                                                                    }
                                                                    className={cn(
                                                                        "flex cursor-pointer flex-col items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2.5 text-center transition-all duration-150",
                                                                        selected
                                                                            ? "border-primary/45 bg-primary/10 text-foreground ring-1 ring-primary/25"
                                                                            : "border-border/50 bg-card/50 text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground",
                                                                    )}
                                                                >
                                                                    <div className="flex h-6 items-center justify-center">
                                                                        <span
                                                                            aria-hidden
                                                                            className={cn(
                                                                                "rounded-[3px] border",
                                                                                opt.previewClassName,
                                                                                selected
                                                                                    ? "border-primary bg-primary/20"
                                                                                    : "border-muted-foreground/45 bg-muted/40",
                                                                            )}
                                                                        />
                                                                    </div>
                                                                    <div className="leading-tight">
                                                                        <div className="text-xs font-semibold">
                                                                            {
                                                                                opt.label
                                                                            }
                                                                        </div>
                                                                        <div className="text-[10px] text-muted-foreground">
                                                                            {
                                                                                opt.ratioLabel
                                                                            }
                                                                        </div>
                                                                    </div>
                                                                </button>
                                                            );
                                                        },
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        <div
                                            className={cn(
                                                "flex flex-col justify-between gap-3 sm:flex-row sm:items-center",
                                                itemCoversEnabled &&
                                                "border-t border-border/50 pt-3.5",
                                            )}
                                        >
                                            <div className="space-y-0.5">
                                                <span className="text-xs font-medium text-foreground">
                                                    Default Card Density
                                                </span>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Controls default column width in Grid View.
                                                </p>
                                            </div>
                                            <div className="inline-flex rounded-lg border border-border/60 bg-card/70 p-0.5">
                                                {CARD_SIZE_OPTIONS.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() =>
                                                            setCardSize(
                                                                opt.value,
                                                            )
                                                        }
                                                        className={cn(
                                                            "cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors",
                                                            cardSize ===
                                                                opt.value
                                                                ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                                                                : "text-muted-foreground hover:text-foreground",
                                                        )}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-4 border-t border-border/50 pt-3.5">
                                            <div className="space-y-0.5">
                                                <Label
                                                    htmlFor="default-show-title"
                                                    className="cursor-pointer text-xs font-medium text-foreground"
                                                >
                                                    Show Item Titles on Cards
                                                </Label>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {itemCoversEnabled
                                                        ? "Display the item title underneath each cover card by default."
                                                        : "Always enabled when item covers are turned off."}
                                                </p>
                                            </div>
                                            <Switch
                                                id="default-show-title"
                                                checked={
                                                    itemCoversEnabled
                                                        ? showTitleOnCard
                                                        : true
                                                }
                                                disabled={!itemCoversEnabled}
                                                onCheckedChange={
                                                    setShowTitleOnCard
                                                }
                                            />
                                        </div>
                                    </div>
                                )}

                                <Separator className="bg-border/60" />

                                {/* Default Sort Order */}
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                    <div className="space-y-0.5">
                                        <Label className="text-sm font-medium text-foreground">
                                            Default Item Ordering
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Initial sort field and direction used when browsing items.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Select
                                            value={defaultSortField}
                                            onValueChange={(v) =>
                                                setDefaultSortField(
                                                    v as SortField,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-9 w-40 gap-1.5 text-xs">
                                                <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" />
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {SORT_FIELD_OPTIONS.map(
                                                    (opt) => (
                                                        <SelectItem
                                                            key={opt.value}
                                                            value={opt.value}
                                                            className="text-xs"
                                                        >
                                                            {opt.label}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setDefaultSortOrder((prev) =>
                                                    prev === "ASC"
                                                        ? "DESC"
                                                        : "ASC",
                                                )
                                            }
                                            className="h-9 gap-1.5 px-3 text-xs"
                                        >
                                            {defaultSortOrder === "ASC" ? (
                                                <>
                                                    <ArrowUp className="size-3.5" />
                                                    Ascending
                                                </>
                                            ) : (
                                                <>
                                                    <ArrowDown className="size-3.5" />
                                                    Descending
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* ═══ SECTION 3: ITEM COVERS ═══ */}
                <Card className="border-border/80 bg-card/60 shadow-xs">
                    <CardHeader className="pb-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                <Image className="size-3.5" />
                            </div>
                            <div>
                                <CardTitle className="text-base">
                                    Item Covers
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Control whether individual items in this collection display cover artwork.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent>
                        {settingsLoading || !settingsReady ? (
                            <div className="h-12 animate-pulse rounded-lg bg-muted/40" />
                        ) : (
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-1">
                                    <Label
                                        htmlFor="toggle-item-covers"
                                        className="cursor-pointer text-sm font-medium text-foreground"
                                    >
                                        Enable Item Covers
                                    </Label>
                                    <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                                        Allow attaching a cover image (external URL or local file) to each item and showing covers across Grid cards, Table rows, and Item Detail pages. Turning this off hides item covers without deleting existing images.
                                    </p>
                                </div>
                                <Switch
                                    id="toggle-item-covers"
                                    checked={itemCoversEnabled}
                                    onCheckedChange={setItemCoversEnabled}
                                />
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* ═══ SECTION 4: DANGER ZONE ═══ */}
                <Card className="border-destructive/30 bg-destructive/5 shadow-xs">
                    <CardHeader className="pb-3">
                        <div className="flex items-center gap-2.5 text-destructive">
                            <AlertTriangle className="size-4" />
                            <CardTitle className="text-base text-destructive">
                                Danger Zone
                            </CardTitle>
                        </div>
                        <CardDescription className="text-xs text-muted-foreground">
                            Irreversible and destructive actions for this collection.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <div className="text-sm font-semibold text-foreground">
                                Delete this collection
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Once deleted, all items, fields, and files within &ldquo;{selectedCollection.name}&rdquo; will be permanently removed.
                            </p>
                        </div>

                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="shrink-0 gap-1.5"
                            onClick={() => setDeleteOpen(true)}
                        >
                            <Trash2 className="size-3.5" />
                            Delete Collection
                        </Button>
                    </CardContent>
                </Card>

                {/* ═══ STICKY UNSAVED CHANGES & ERROR BAR ═══ */}
                {(isDirty || displayError) && (
                    <div className="sticky bottom-4 z-30 animate-fade-in-up rounded-2xl border border-border/80 bg-panel/95 p-3.5 shadow-xl shadow-black/40 backdrop-blur-md">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="flex min-w-0 items-center gap-2.5">
                                {displayError ? (
                                    <>
                                        <AlertCircle className="size-4 shrink-0 text-destructive" />
                                        <span className="truncate text-xs font-medium text-destructive">
                                            {displayError}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <span className="size-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                                        <span className="text-xs font-medium text-foreground">
                                            You have unsaved changes
                                        </span>
                                    </>
                                )}
                            </div>

                            <div className="flex shrink-0 items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleDiscard}
                                    disabled={saving || !isDirty}
                                    className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <Undo2 className="size-3.5" />
                                    Discard
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={
                                        !isNameValid ||
                                        !isDirty ||
                                        saving ||
                                        importingCover
                                    }
                                    className="gap-2 shadow-sm"
                                >
                                    {saving ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <Save className="size-3.5" />
                                    )}
                                    <span>
                                        {saving ? "Saving..." : "Save Changes"}
                                    </span>
                                    {!saving && isNameValid && isDirty && (
                                        <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary-foreground/90">
                                            {saveShortcutLabel}
                                        </kbd>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </form>

            <DeleteCollectionDialog
                collection={selectedCollection}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />

            <UnsavedChangesDialog
                open={unsavedOpen}
                onOpenChange={setUnsavedOpen}
                onDiscard={handleConfirmDiscardAndExit}
                onSaveAndExit={() => void handleConfirmSaveAndExit()}
                saving={saving}
                saveDisabled={!isNameValid || importingCover}
                description={`You have unsaved settings for "${selectedCollection.name}". Save them before leaving?`}
            />
        </div>
    );
}
