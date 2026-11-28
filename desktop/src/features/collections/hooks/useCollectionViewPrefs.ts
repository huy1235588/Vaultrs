/**
 * useCollectionViewPrefs — Manages per-collection View Configuration in localStorage,
 * keeping Default Configuration and Current View Configuration separate and
 * preserving hidden mode/metadata values across toggles.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SortField, SortOrder } from "@/core/types/common";
import {
    CARD_HEIGHT_BOUNDS,
    CARD_WIDTH_BOUNDS,
    clampDimension,
    getDefaultVisibleAttributeKeys,
} from "../constants/viewOptionsConfig";
import type {
    AppearanceSettings,
    Attribute,
    BehaviorSettings,
    CardAspectPreset,
    CollectionSettings,
    CollectionViewPrefs,
    ViewMode,
} from "../types";

const STORAGE_KEY = "vaultrs-collection-view-prefs";

interface ResolvedViewPrefs {
    viewMode: ViewMode;
    sortField: SortField;
    sortOrder: SortOrder;
    cardSize: "SMALL" | "MEDIUM" | "LARGE";
    cardWidth: number;
    cardHeight: number;
    aspectPreset: CardAspectPreset;
    lockAspectRatio: boolean;
    showTitleOnCard: boolean;
    showPropertiesOnCard: boolean;
    showDateOnCard: boolean;
    visibleCardAttributeKeys?: string[];
}

/** Calculate clamped cover height from width and aspect ratio preset. */
export function calculateHeightFromAspect(
    width: number,
    preset: CardAspectPreset,
    currentHeight: number,
): number {
    const safeWidth = clampDimension(
        width,
        CARD_WIDTH_BOUNDS.min,
        CARD_WIDTH_BOUNDS.max,
    );

    let rawHeight: number;
    switch (preset) {
        case "poster": // 2:3
            rawHeight = safeWidth * 1.5;
            break;
        case "book": // 3:4
            rawHeight = safeWidth * (4 / 3);
            break;
        case "square": // 1:1
            rawHeight = safeWidth;
            break;
        case "landscape": // 16:10
            rawHeight = safeWidth * 0.625;
            break;
        case "video": // 16:9
            rawHeight = safeWidth * 0.5625;
            break;
        case "custom":
        default:
            rawHeight = currentHeight;
            break;
    }

    return clampDimension(
        rawHeight,
        CARD_HEIGHT_BOUNDS.min,
        CARD_HEIGHT_BOUNDS.max,
    );
}

function readAllPrefs(): Record<string, CollectionViewPrefs> {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, CollectionViewPrefs>) : {};
    } catch {
        return {};
    }
}

function writeAllPrefs(prefs: Record<string, CollectionViewPrefs>) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (error) {
        console.warn("Error saving collection view prefs:", error);
    }
}

function readPrefs(collectionId: number): CollectionViewPrefs | undefined {
    return readAllPrefs()[String(collectionId)];
}

function savePrefs(collectionId: number, prefs: CollectionViewPrefs) {
    const all = readAllPrefs();
    all[String(collectionId)] = prefs;
    writeAllPrefs(all);
}

/**
 * Synchronize saved localStorage view preferences when collection-level
 * default Appearance or Behavior settings are updated in Collection Settings.
 */
export function syncCollectionDefaultPrefs(
    collectionId: number,
    appearance: AppearanceSettings,
    behavior: BehaviorSettings,
) {
    const all = readAllPrefs();
    const existing = all[String(collectionId)];
    if (!existing) return;

    const viewMode: ViewMode =
        appearance.default_view_mode === "GRID" ? "grid" : "table";
    const cardSize =
        (appearance.card_size as "SMALL" | "MEDIUM" | "LARGE") ?? "MEDIUM";
    const cardWidth =
        cardSize === "SMALL" ? 160 : cardSize === "LARGE" ? 260 : 200;

    const validAspects: CardAspectPreset[] = [
        "poster",
        "book",
        "square",
        "landscape",
        "video",
        "custom",
    ];
    const configuredAspect = appearance.card_aspect_ratio;
    const aspectPreset: CardAspectPreset =
        configuredAspect && validAspects.includes(configuredAspect)
            ? configuredAspect
            : "poster";

    const defaultHeight =
        cardSize === "SMALL" ? 220 : cardSize === "LARGE" ? 360 : 280;
    const cardHeight = calculateHeightFromAspect(
        cardWidth,
        aspectPreset,
        defaultHeight,
    );

    const sortField: SortField = ["title", "created_at", "updated_at"].includes(
        behavior.default_sort_field,
    )
        ? (behavior.default_sort_field as SortField)
        : "created_at";
    const sortOrder: SortOrder =
        behavior.default_sort_order === "ASC" ? "ASC" : "DESC";

    all[String(collectionId)] = {
        ...existing,
        viewMode,
        sortField,
        sortOrder,
        cardSize,
        cardWidth,
        cardHeight,
        aspectPreset,
        lockAspectRatio: aspectPreset !== "custom",
        showTitleOnCard: appearance.show_title_on_card ?? true,
    };
    writeAllPrefs(all);
}

function normalizeViewMode(raw: unknown, fallback: ViewMode): ViewMode {
    if (raw === "grid") return "grid";
    if (raw === "table" || raw === "list") return "table";
    return fallback;
}

/** Derive Default Configuration from CollectionSettings. */
function defaultsFromSettings(
    settings: CollectionSettings | null,
): ResolvedViewPrefs {
    const viewMode: ViewMode =
        settings?.appearance.default_view_mode === "GRID" ? "grid" : "table";

    let sortField: SortField = "created_at";
    const field = settings?.behavior.default_sort_field as SortField | undefined;
    if (field && ["title", "created_at", "updated_at"].includes(field)) {
        sortField = field;
    }

    let sortOrder: SortOrder = "DESC";
    const order = settings?.behavior.default_sort_order as SortOrder | undefined;
    if (order === "ASC" || order === "DESC") {
        sortOrder = order;
    }

    const cardSize =
        (settings?.appearance.card_size as "SMALL" | "MEDIUM" | "LARGE") ??
        "MEDIUM";
    const cardWidth =
        cardSize === "SMALL" ? 160 : cardSize === "LARGE" ? 260 : 200;

    const validAspects: CardAspectPreset[] = [
        "poster",
        "book",
        "square",
        "landscape",
        "video",
        "custom",
    ];
    const configuredAspect = settings?.appearance.card_aspect_ratio;
    const aspectPreset: CardAspectPreset =
        configuredAspect && validAspects.includes(configuredAspect)
            ? configuredAspect
            : "poster";

    const defaultHeight =
        cardSize === "SMALL" ? 220 : cardSize === "LARGE" ? 360 : 280;
    const cardHeight = calculateHeightFromAspect(
        cardWidth,
        aspectPreset,
        defaultHeight,
    );

    return {
        viewMode,
        sortField,
        sortOrder,
        cardSize,
        cardWidth,
        cardHeight,
        aspectPreset,
        lockAspectRatio: aspectPreset !== "custom",
        showTitleOnCard: settings?.appearance.show_title_on_card ?? true,
        showPropertiesOnCard: false,
        showDateOnCard: true,
        visibleCardAttributeKeys: [],
    };
}

export interface UseCollectionViewPrefsResult {
    viewMode: ViewMode;
    sortField: SortField;
    sortOrder: SortOrder;
    cardSize: "SMALL" | "MEDIUM" | "LARGE";
    cardWidth: number;
    cardHeight: number;
    aspectPreset: CardAspectPreset;
    lockAspectRatio: boolean;
    showTitleOnCard: boolean;
    showPropertiesOnCard: boolean;
    showDateOnCard: boolean;
    visibleCardAttributeKeys: string[] | undefined;
    isAtDisplayDefaults: boolean;
    setViewMode: (mode: ViewMode) => void;
    setSortField: (field: SortField) => void;
    setSortOrder: (order: SortOrder) => void;
    setCardSize: (size: "SMALL" | "MEDIUM" | "LARGE") => void;
    setCardWidth: (width: number) => void;
    setCardHeight: (height: number) => void;
    setAspectPreset: (preset: CardAspectPreset) => void;
    setLockAspectRatio: (locked: boolean) => void;
    setShowTitleOnCard: (show: boolean) => void;
    setShowPropertiesOnCard: (
        show: boolean,
        fallbackAttributes?: Attribute[],
    ) => void;
    setShowDateOnCard: (show: boolean) => void;
    setVisibleCardAttributeKeys: (keys: string[]) => void;
    resetDefaults: () => void;
}

export function useCollectionViewPrefs(
    collectionId: number | undefined,
    settings: CollectionSettings | null,
): UseCollectionViewPrefsResult {
    const defaultConfig = useMemo(
        () => defaultsFromSettings(settings),
        [settings],
    );

    const resolvePrefs = useCallback(
        (id: number | undefined): ResolvedViewPrefs => {
            if (id === undefined) {
                return defaultConfig;
            }
            const saved = readPrefs(id);
            if (!saved) {
                return defaultConfig;
            }

            const cardWidth = clampDimension(
                saved.cardWidth ?? defaultConfig.cardWidth,
                CARD_WIDTH_BOUNDS.min,
                CARD_WIDTH_BOUNDS.max,
            );
            const aspectPreset = saved.aspectPreset ?? defaultConfig.aspectPreset;
            const rawHeight =
                saved.cardHeight ??
                calculateHeightFromAspect(
                    cardWidth,
                    aspectPreset,
                    defaultConfig.cardHeight,
                );
            const cardHeight = clampDimension(
                rawHeight,
                CARD_HEIGHT_BOUNDS.min,
                CARD_HEIGHT_BOUNDS.max,
            );
            const lockAspectRatio =
                saved.lockAspectRatio ?? aspectPreset !== "custom";

            return {
                viewMode: normalizeViewMode(
                    saved.viewMode,
                    defaultConfig.viewMode,
                ),
                sortField: saved.sortField ?? defaultConfig.sortField,
                sortOrder: saved.sortOrder ?? defaultConfig.sortOrder,
                cardSize: saved.cardSize ?? defaultConfig.cardSize,
                cardWidth,
                cardHeight,
                aspectPreset,
                lockAspectRatio,
                showTitleOnCard:
                    saved.showTitleOnCard ?? defaultConfig.showTitleOnCard,
                showPropertiesOnCard:
                    saved.showPropertiesOnCard ??
                    defaultConfig.showPropertiesOnCard,
                showDateOnCard:
                    saved.showDateOnCard ?? defaultConfig.showDateOnCard,
                visibleCardAttributeKeys: Array.isArray(
                    saved.visibleCardAttributeKeys,
                )
                    ? saved.visibleCardAttributeKeys
                    : undefined,
            };
        },
        [defaultConfig],
    );

    const [prefs, setPrefsState] = useState<ResolvedViewPrefs>(() =>
        resolvePrefs(collectionId),
    );

    const prevIdRef = useRef<number | undefined>(undefined);
    const appliedSettingsForIdRef = useRef<number | undefined>(undefined);

    useEffect(() => {
        if (collectionId === undefined) return;

        const isNewCollectionSwitch = prevIdRef.current !== collectionId;
        const settingsJustArrivedWithoutSavedOverride =
            settings !== null &&
            settings.collection_id === collectionId &&
            appliedSettingsForIdRef.current !== collectionId &&
            readPrefs(collectionId) === undefined;

        if (!isNewCollectionSwitch && !settingsJustArrivedWithoutSavedOverride) {
            return;
        }

        prevIdRef.current = collectionId;
        if (settings !== null && settings.collection_id === collectionId) {
            appliedSettingsForIdRef.current = collectionId;
        }

        setPrefsState(resolvePrefs(collectionId));
    }, [collectionId, settings, resolvePrefs]);

    const persist = useCallback(
        (updated: ResolvedViewPrefs) => {
            if (collectionId !== undefined) {
                savePrefs(collectionId, updated);
            }
        },
        [collectionId],
    );

    const setViewMode = useCallback(
        (mode: ViewMode) => {
            setPrefsState((prev) => {
                const next = { ...prev, viewMode: mode };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setSortField = useCallback(
        (field: SortField) => {
            setPrefsState((prev) => {
                const next = { ...prev, sortField: field };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setSortOrder = useCallback(
        (order: SortOrder) => {
            setPrefsState((prev) => {
                const next = { ...prev, sortOrder: order };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setCardSize = useCallback(
        (size: "SMALL" | "MEDIUM" | "LARGE") => {
            setPrefsState((prev) => {
                const width =
                    size === "SMALL" ? 160 : size === "LARGE" ? 260 : 200;
                const height =
                    size === "SMALL" ? 220 : size === "LARGE" ? 360 : 280;
                const next: ResolvedViewPrefs = {
                    ...prev,
                    cardSize: size,
                    cardWidth: width,
                    cardHeight: height,
                    aspectPreset: "poster",
                    lockAspectRatio: true,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setCardWidth = useCallback(
        (width: number) => {
            const safeWidth = clampDimension(
                width,
                CARD_WIDTH_BOUNDS.min,
                CARD_WIDTH_BOUNDS.max,
            );
            setPrefsState((prev) => {
                let nextHeight = prev.cardHeight;
                if (prev.aspectPreset !== "custom") {
                    nextHeight = calculateHeightFromAspect(
                        safeWidth,
                        prev.aspectPreset,
                        prev.cardHeight,
                    );
                } else if (prev.lockAspectRatio && prev.cardWidth > 0) {
                    const ratio = prev.cardHeight / prev.cardWidth;
                    nextHeight = clampDimension(
                        safeWidth * ratio,
                        CARD_HEIGHT_BOUNDS.min,
                        CARD_HEIGHT_BOUNDS.max,
                    );
                }

                const next: ResolvedViewPrefs = {
                    ...prev,
                    cardWidth: safeWidth,
                    cardHeight: nextHeight,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setCardHeight = useCallback(
        (height: number) => {
            const safeHeight = clampDimension(
                height,
                CARD_HEIGHT_BOUNDS.min,
                CARD_HEIGHT_BOUNDS.max,
            );
            setPrefsState((prev) => {
                if (prev.aspectPreset !== "custom") {
                    const next: ResolvedViewPrefs = {
                        ...prev,
                        cardHeight: safeHeight,
                        aspectPreset: "custom",
                        lockAspectRatio: false,
                    };
                    persist(next);
                    return next;
                }

                const nextWidth =
                    prev.lockAspectRatio && prev.cardHeight > 0
                        ? clampDimension(
                              safeHeight * (prev.cardWidth / prev.cardHeight),
                              CARD_WIDTH_BOUNDS.min,
                              CARD_WIDTH_BOUNDS.max,
                          )
                        : prev.cardWidth;

                const next: ResolvedViewPrefs = {
                    ...prev,
                    cardWidth: nextWidth,
                    cardHeight: safeHeight,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setAspectPreset = useCallback(
        (preset: CardAspectPreset) => {
            setPrefsState((prev) => {
                if (preset === "custom") {
                    const next: ResolvedViewPrefs = {
                        ...prev,
                        aspectPreset: "custom",
                        lockAspectRatio: false,
                    };
                    persist(next);
                    return next;
                }

                const height = calculateHeightFromAspect(
                    prev.cardWidth,
                    preset,
                    prev.cardHeight,
                );
                const next: ResolvedViewPrefs = {
                    ...prev,
                    aspectPreset: preset,
                    lockAspectRatio: true,
                    cardHeight: height,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setLockAspectRatio = useCallback(
        (locked: boolean) => {
            setPrefsState((prev) => {
                if (!locked && prev.aspectPreset !== "custom") {
                    const next: ResolvedViewPrefs = {
                        ...prev,
                        aspectPreset: "custom",
                        lockAspectRatio: false,
                    };
                    persist(next);
                    return next;
                }
                const next: ResolvedViewPrefs = {
                    ...prev,
                    lockAspectRatio: locked,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setShowTitleOnCard = useCallback(
        (show: boolean) => {
            setPrefsState((prev) => {
                const next = { ...prev, showTitleOnCard: show };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setShowPropertiesOnCard = useCallback(
        (show: boolean, fallbackAttributes?: Attribute[]) => {
            setPrefsState((prev) => {
                const shouldSeed =
                    show &&
                    (!prev.visibleCardAttributeKeys ||
                        prev.visibleCardAttributeKeys.length === 0) &&
                    fallbackAttributes &&
                    fallbackAttributes.length > 0;

                const next: ResolvedViewPrefs = {
                    ...prev,
                    showPropertiesOnCard: show,
                    visibleCardAttributeKeys: shouldSeed
                        ? getDefaultVisibleAttributeKeys(fallbackAttributes, 2)
                        : prev.visibleCardAttributeKeys,
                };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setShowDateOnCard = useCallback(
        (show: boolean) => {
            setPrefsState((prev) => {
                const next = { ...prev, showDateOnCard: show };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const setVisibleCardAttributeKeys = useCallback(
        (keys: string[]) => {
            const uniqueKeys = Array.from(new Set(keys));
            setPrefsState((prev) => {
                const next = { ...prev, visibleCardAttributeKeys: uniqueKeys };
                persist(next);
                return next;
            });
        },
        [persist],
    );

    const resetDefaults = useCallback(() => {
        setPrefsState((prev) => {
            const next: ResolvedViewPrefs = {
                ...defaultConfig,
                sortField: prev.sortField,
                sortOrder: prev.sortOrder,
            };
            persist(next);
            return next;
        });
    }, [defaultConfig, persist]);

    const isAtDisplayDefaults = useMemo(() => {
        return (
            prefs.viewMode === defaultConfig.viewMode &&
            prefs.cardWidth === defaultConfig.cardWidth &&
            prefs.cardHeight === defaultConfig.cardHeight &&
            prefs.aspectPreset === defaultConfig.aspectPreset &&
            prefs.lockAspectRatio === defaultConfig.lockAspectRatio &&
            prefs.showTitleOnCard === defaultConfig.showTitleOnCard &&
            prefs.showPropertiesOnCard === defaultConfig.showPropertiesOnCard &&
            prefs.showDateOnCard === defaultConfig.showDateOnCard &&
            (prefs.visibleCardAttributeKeys ?? []).length === 0
        );
    }, [prefs, defaultConfig]);

    return {
        viewMode: prefs.viewMode,
        sortField: prefs.sortField,
        sortOrder: prefs.sortOrder,
        cardSize: prefs.cardSize,
        cardWidth: prefs.cardWidth,
        cardHeight: prefs.cardHeight,
        aspectPreset: prefs.aspectPreset,
        lockAspectRatio: prefs.lockAspectRatio,
        showTitleOnCard: prefs.showTitleOnCard,
        showPropertiesOnCard: prefs.showPropertiesOnCard,
        showDateOnCard: prefs.showDateOnCard,
        visibleCardAttributeKeys: prefs.visibleCardAttributeKeys,
        isAtDisplayDefaults,
        setViewMode,
        setSortField,
        setSortOrder,
        setCardSize,
        setCardWidth,
        setCardHeight,
        setAspectPreset,
        setLockAspectRatio,
        setShowTitleOnCard,
        setShowPropertiesOnCard,
        setShowDateOnCard,
        setVisibleCardAttributeKeys,
        resetDefaults,
    };
}
