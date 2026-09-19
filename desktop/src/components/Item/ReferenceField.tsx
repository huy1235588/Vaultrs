/**
 * ReferenceField — Component for selecting and displaying cross-collection item references.
 *
 * Renders a list of referenced items as interactive badges (with collection icon + title),
 * an inline search picker to add new references, and remove buttons on each badge.
 *
 * UX notes:
 *  - Each selected ID renders its own chip independently: while it's resolving it shows a
 *    skeleton, and if resolution ever fails it falls back to a plain "Item #id" chip that can
 *    still be removed — previously an unresolved reference could render nothing at all, making
 *    a broken reference invisible and impossible to remove.
 *  - The search picker is a proper combobox: Arrow Up/Down moves the highlighted result,
 *    Enter adds it, Escape closes and returns focus to the "Add reference" button.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GitBranch, Loader2, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import * as relationService from "@/core/api/relationService";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import type { ReferencedItem } from "@/core/types/common";
import { cn } from "@/lib/utils";

interface ReferenceFieldProps {
    /** Attribute key (property key in item JSON). */
    attributeKey: string;
    /** Target collection ID to search within. */
    targetCollectionId: number;
    /** Current value — array of item IDs. */
    value: number[] | null;
    /** Callback when references change. */
    onChange: (value: number[]) => void;
    className?: string;
}

export function ReferenceField({
    attributeKey,
    targetCollectionId,
    value,
    onChange,
    className,
}: ReferenceFieldProps) {
    const { collections } = useCollections();
    const { selectedItem } = useItem();

    const [resolvedItems, setResolvedItems] = useState<ReferencedItem[]>([]);
    const [loading, setLoading] = useState(false);

    // Cache of resolved items by ID to prevent stale SQLite queries from overwriting optimistic local state
    const itemCacheRef = useRef<Map<number, ReferencedItem>>(new Map());
    const prevItemIdRef = useRef<number | null>(selectedItem?.id ?? null);

    // Search picker state
    const [pickerOpen, setPickerOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<ReferencedItem[]>([]);
    const [searching, setSearching] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const addButtonRef = useRef<HTMLButtonElement>(null);
    const pickerRef = useRef<HTMLDivElement>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const selectedIds = useMemo(() => (Array.isArray(value) ? value : []), [value]);
    const selectedIdsKey = useMemo(() => JSON.stringify(selectedIds), [selectedIds]);
    const targetCollection = collections.find((c) => c.id === targetCollectionId);

    // Reset item cache when selected item changes
    useEffect(() => {
        if (selectedItem?.id !== prevItemIdRef.current) {
            prevItemIdRef.current = selectedItem?.id ?? null;
            itemCacheRef.current.clear();
        }
    }, [selectedItem?.id]);

    // Resolve referenced items when value changes
    useEffect(() => {
        if (selectedIds.length === 0) {
            setResolvedItems([]);
            return;
        }

        // Check which IDs are missing from local cache
        const missingIds = selectedIds.filter((id) => !itemCacheRef.current.has(id));

        // If all IDs are already cached, sync immediately without querying SQLite
        if (missingIds.length === 0) {
            setResolvedItems(
                selectedIds
                    .map((id) => itemCacheRef.current.get(id))
                    .filter((item): item is ReferencedItem => Boolean(item)),
            );
            return;
        }

        // If some are already cached, display them immediately to prevent flicker
        const cachedAvailable = selectedIds
            .map((id) => itemCacheRef.current.get(id))
            .filter((item): item is ReferencedItem => Boolean(item));
        if (cachedAvailable.length > 0) {
            setResolvedItems(cachedAvailable);
        }

        const itemId = selectedItem?.id;
        if (!itemId) return;

        setLoading(true);
        relationService
            .resolveReferences(itemId, [attributeKey])
            .then((response) => {
                const items = response.references[attributeKey] ?? [];
                for (const it of items) {
                    itemCacheRef.current.set(it.id, it);
                }
                setResolvedItems(
                    selectedIds
                        .map((id) => itemCacheRef.current.get(id))
                        .filter((item): item is ReferencedItem => Boolean(item)),
                );
            })
            .catch((err) => {
                console.error("Failed to resolve references:", err);
                setResolvedItems(
                    selectedIds
                        .map((id) => itemCacheRef.current.get(id))
                        .filter((item): item is ReferencedItem => Boolean(item)),
                );
            })
            .finally(() => setLoading(false));
    }, [selectedItem?.id, attributeKey, selectedIds, selectedIdsKey]);

    // Debounced search
    useEffect(() => {
        if (!pickerOpen) return;

        if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current);
        }

        searchTimerRef.current = setTimeout(() => {
            setSearching(true);
            relationService
                .searchReferenceTargets(
                    targetCollectionId,
                    searchQuery || undefined,
                    selectedIds.length > 0 ? selectedIds : undefined,
                    20,
                )
                .then(setSearchResults)
                .catch((err) => {
                    console.error("Reference search failed:", err);
                    setSearchResults([]);
                })
                .finally(() => setSearching(false));
        }, 250);

        return () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        };
    }, [searchQuery, pickerOpen, targetCollectionId, selectedIds, selectedIdsKey]);

    // Keep the highlighted result in range whenever the result set changes
    useEffect(() => {
        setActiveIndex(searchResults.length > 0 ? 0 : -1);
    }, [searchResults]);

    // Scroll the highlighted result into view as it changes
    useEffect(() => {
        if (activeIndex < 0) return;
        const item = searchResults[activeIndex];
        if (!item) return;
        document.getElementById(`ref-option-${item.id}`)?.scrollIntoView({ block: "nearest" });
    }, [activeIndex, searchResults]);

    // Close picker on outside click (no refocus — the user's intent was to interact elsewhere)
    useEffect(() => {
        if (!pickerOpen) return;

        function handleClickOutside(e: MouseEvent) {
            if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
                setPickerOpen(false);
                setSearchQuery("");
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [pickerOpen]);

    // Focus search input when picker opens
    useEffect(() => {
        if (pickerOpen) {
            setTimeout(() => searchInputRef.current?.focus(), 50);
        }
    }, [pickerOpen]);

    // Deliberate close (Escape, "Close" button) — returns focus to the trigger for keyboard users
    const closePickerAndRefocus = useCallback(() => {
        setPickerOpen(false);
        setSearchQuery("");
        requestAnimationFrame(() => addButtonRef.current?.focus());
    }, []);

    const handleAddReference = useCallback(
        (item: ReferencedItem) => {
            if (selectedIds.includes(item.id)) return;
            itemCacheRef.current.set(item.id, item);
            const newIds = [...selectedIds, item.id];
            setResolvedItems((prev) => {
                if (prev.some((p) => p.id === item.id)) return prev;
                return [...prev, item];
            });
            onChange(newIds);

            // Remove from search results
            setSearchResults((prev) => prev.filter((r) => r.id !== item.id));
        },
        [selectedIds, onChange],
    );

    const handleRemoveReference = useCallback(
        (itemId: number) => {
            const newIds = selectedIds.filter((id) => id !== itemId);
            setResolvedItems((prev) => prev.filter((item) => item.id !== itemId));
            onChange(newIds);
        },
        [selectedIds, onChange],
    );

    // Arrow keys move the highlighted result, Enter adds it — the input keeps focus throughout
    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => (searchResults.length === 0 ? -1 : Math.min(i + 1, searchResults.length - 1)));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => (searchResults.length === 0 ? -1 : Math.max(i - 1, 0)));
        } else if (e.key === "Enter") {
            e.preventDefault();
            const chosen = searchResults[activeIndex];
            if (chosen) handleAddReference(chosen);
        }
    };

    const activeOptionId =
        activeIndex >= 0 && searchResults[activeIndex] ? `ref-option-${searchResults[activeIndex].id}` : undefined;

    return (
        <div className={cn("space-y-2", className)}>
            {/* Referenced items list — one chip per selected ID, independent of resolve state */}
            <div className="flex min-h-9 flex-wrap gap-1.5 rounded-md border bg-background/30 p-2">
                {selectedIds.length === 0 ? (
                    <span className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                        <GitBranch className="size-3" />
                        No references yet
                        {targetCollection && (
                            <span>
                                — add items from <strong className="font-medium text-foreground">{targetCollection.name}</strong>
                            </span>
                        )}
                    </span>
                ) : (
                    selectedIds.map((id) => {
                        const item = resolvedItems.find((r) => r.id === id);

                        // Still resolving (or resolution failed): show a lightweight, still-removable chip
                        if (!item) {
                            return loading ? (
                                <span
                                    key={id}
                                    className="h-6 w-20 animate-pulse rounded-full bg-muted/60"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Badge
                                    key={id}
                                    variant="secondary"
                                    className="gap-1 pr-1 text-xs text-muted-foreground"
                                >
                                    <GitBranch className="size-3" />
                                    Item #{id}
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveReference(id);
                                        }}
                                        aria-label={`Remove reference to item ${id}`}
                                        className="ml-0.5 rounded-full p-0.5 opacity-50 transition-all hover:bg-destructive/20 hover:text-destructive hover:opacity-100"
                                    >
                                        <X className="size-2.5" />
                                    </button>
                                </Badge>
                            );
                        }

                        return (
                            <Tooltip key={id}>
                                <TooltipTrigger asChild>
                                    <Badge
                                        variant="secondary"
                                        className="group/badge cursor-default gap-1 pr-1 text-xs transition-colors"
                                    >
                                        <span className="text-sm leading-none">
                                            {item.collection_icon || "📁"}
                                        </span>
                                        <span className="max-w-[140px] truncate font-medium">
                                            {item.title}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleRemoveReference(item.id);
                                            }}
                                            aria-label={`Remove reference to ${item.title}`}
                                            className="ml-0.5 rounded-full p-0.5 opacity-50 transition-all hover:bg-destructive/20 hover:text-destructive hover:opacity-100"
                                        >
                                            <X className="size-2.5" />
                                        </button>
                                    </Badge>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">
                                    <span className="text-xs">
                                        {item.collection_name} → {item.title}
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                        );
                    })
                )}
            </div>

            {/* Add reference picker */}
            <div className="relative" ref={pickerRef}>
                <Button
                    ref={addButtonRef}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    aria-haspopup="listbox"
                    aria-expanded={pickerOpen}
                    onClick={() => {
                        if (pickerOpen) {
                            closePickerAndRefocus();
                        } else {
                            setSearchQuery("");
                            setPickerOpen(true);
                        }
                    }}
                >
                    {pickerOpen ? <X className="size-3" /> : <Search className="size-3" />}
                    {pickerOpen ? "Close" : "Add reference"}
                    {targetCollection && !pickerOpen && (
                        <span className="text-muted-foreground">
                            from {targetCollection.icon || "📁"} {targetCollection.name}
                        </span>
                    )}
                </Button>

                {pickerOpen && (
                    <div
                        className="absolute top-full left-0 z-50 mt-1 w-80 overflow-hidden rounded-lg border bg-popover shadow-lg animate-in fade-in-0 zoom-in-95 duration-150"
                        onKeyDown={(e) => {
                            if (e.key === "Escape") {
                                e.preventDefault();
                                closePickerAndRefocus();
                            }
                        }}
                    >
                        {/* Search input */}
                        <div className="border-b p-2">
                            <div className="relative">
                                {searching ? (
                                    <Loader2 className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
                                ) : (
                                    <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                )}
                                <Input
                                    ref={searchInputRef}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={handleSearchKeyDown}
                                    placeholder={`Search in ${targetCollection?.name ?? "collection"}...`}
                                    className="h-8 pl-8 text-sm"
                                    role="combobox"
                                    aria-expanded={pickerOpen}
                                    aria-controls="reference-search-listbox"
                                    aria-activedescendant={activeOptionId}
                                    autoComplete="off"
                                />
                            </div>
                        </div>

                        {/* Results */}
                        <div className="max-h-52 overflow-y-auto" role="listbox" id="reference-search-listbox">
                            {searching ? (
                                <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
                                    <Loader2 className="size-3 animate-spin" />
                                    Searching...
                                </div>
                            ) : searchResults.length === 0 ? (
                                <div className="p-4 text-center text-xs text-muted-foreground">
                                    {searchQuery
                                        ? `No items match "${searchQuery}"`
                                        : `No available items in ${targetCollection?.name ?? "this collection"} to reference`}
                                </div>
                            ) : (
                                searchResults.map((item, idx) => (
                                    <button
                                        key={item.id}
                                        id={`ref-option-${item.id}`}
                                        role="option"
                                        aria-selected={idx === activeIndex}
                                        type="button"
                                        onClick={() => handleAddReference(item)}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        className={cn(
                                            "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors",
                                            idx === activeIndex ? "bg-accent" : "hover:bg-accent",
                                        )}
                                    >
                                        <span className="text-base leading-none">
                                            {item.collection_icon || "📁"}
                                        </span>
                                        <span className="flex-1 truncate font-medium">
                                            {item.title}
                                        </span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}