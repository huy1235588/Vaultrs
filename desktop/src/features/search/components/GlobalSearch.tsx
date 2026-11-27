/**
 * GlobalSearch — Header quick-search bar (Ctrl+K / Cmd+K) with realtime FTS5 results.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Search, X } from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { useDebounce } from "@/core/hooks/useDebounce";
import { CollectionIcon } from "@/features/collections";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import * as searchService from "../api/searchService";
import type { SearchResult } from "../types";

const isMac =
    typeof navigator !== "undefined" &&
    navigator.platform.toUpperCase().includes("MAC");

/** Format a unix timestamp (seconds) to a short date string. */
function formatDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });
}

export function GlobalSearch() {
    const { selectedCollection, collections } = useCollections();
    const { selectItem } = useItem();

    const [searchFocused, setSearchFocused] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [activeResultIndex, setActiveResultIndex] = useState(-1);

    const searchRef = useRef<HTMLInputElement>(null);
    const resultsRef = useRef<HTMLDivElement>(null);
    const debouncedQuery = useDebounce(searchQuery, 250);

    // ⌘K / Ctrl+K jumps to search, matching the shortcut most desktop apps use.
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                searchRef.current?.focus();
            }
            if (e.key === "Escape" && showResults) {
                setShowResults(false);
                setActiveResultIndex(-1);
                searchRef.current?.blur();
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [showResults]);

    // Perform search when debounced query changes
    useEffect(() => {
        if (!debouncedQuery.trim()) {
            setSearchResults([]);
            setSearchLoading(false);
            return;
        }

        let cancelled = false;
        setSearchLoading(true);

        searchService
            .quickSearch(debouncedQuery, selectedCollection?.id, 10)
            .then((results) => {
                if (!cancelled) {
                    setSearchResults(results);
                    setSearchLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    console.error("Search failed:", err);
                    setSearchResults([]);
                    setSearchLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [debouncedQuery, selectedCollection?.id]);

    // Close results on outside click
    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (
                resultsRef.current &&
                !resultsRef.current.contains(e.target as Node) &&
                searchRef.current &&
                !searchRef.current.contains(e.target as Node)
            ) {
                setShowResults(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleResultClick = useCallback(
        (result: SearchResult) => {
            selectItem(result.id);
            setShowResults(false);
            setSearchQuery("");
            setActiveResultIndex(-1);
            searchRef.current?.blur();
        },
        [selectItem],
    );

    const handleSearchKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (!showResults || searchResults.length === 0) return;

            if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveResultIndex((prev) =>
                    prev < searchResults.length - 1 ? prev + 1 : 0,
                );
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveResultIndex((prev) =>
                    prev > 0 ? prev - 1 : searchResults.length - 1,
                );
            } else if (e.key === "Enter" && activeResultIndex >= 0) {
                e.preventDefault();
                handleResultClick(searchResults[activeResultIndex]);
            }
        },
        [showResults, searchResults, activeResultIndex, handleResultClick],
    );

    const handleClearSearch = useCallback(() => {
        setSearchQuery("");
        setSearchResults([]);
        setShowResults(false);
        setActiveResultIndex(-1);
        searchRef.current?.focus();
    }, []);

    const highlightMatch = useCallback(
        (text: string) => {
            if (!searchQuery.trim()) return text;
            const regex = new RegExp(
                `(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
                "gi",
            );
            const parts = text.split(regex);
            return parts.map((part, i) =>
                regex.test(part) ? (
                    <mark key={i} className="bg-primary/20 text-primary rounded-sm px-0.5">
                        {part}
                    </mark>
                ) : (
                    part
                ),
            );
        },
        [searchQuery],
    );

    const getCollection = useCallback(
        (collectionId: number) =>
            collections.find((c) => c.id === collectionId),
        [collections],
    );

    const getCollectionName = useCallback(
        (collectionId: number): string => {
            const col = getCollection(collectionId);
            return col ? col.name : "Unknown";
        },
        [getCollection],
    );

    return (
        <div className="relative hidden sm:block">
            <Search
                className={cn(
                    "pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 transition-colors duration-200",
                    searchFocused ? "text-primary" : "text-muted-foreground",
                )}
            />
            <Input
                ref={searchRef}
                type="text"
                placeholder={
                    selectedCollection
                        ? `Search in ${selectedCollection.name}...`
                        : "Search all items..."
                }
                value={searchQuery}
                onFocus={() => {
                    setSearchFocused(true);
                    if (searchQuery.trim()) setShowResults(true);
                }}
                onBlur={() => setSearchFocused(false)}
                onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowResults(true);
                    setActiveResultIndex(-1);
                }}
                onKeyDown={handleSearchKeyDown}
                className={cn(
                    "h-8 w-56 bg-background/60 pr-14 pl-8 text-xs transition-all duration-300",
                    searchFocused && "w-72 bg-background shadow-sm ring-1 ring-primary/20",
                )}
            />
            {/* Keyboard shortcut hint or clear button */}
            {searchQuery ? (
                <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                    <X className="size-3.5" />
                </button>
            ) : (
                !searchFocused && (
                    <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 select-none rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {isMac ? "⌘K" : "Ctrl+K"}
                    </kbd>
                )
            )}

            {/* Search Results Dropdown */}
            {showResults && searchQuery.trim() && (
                <div
                    ref={resultsRef}
                    className="animate-fade-in-down absolute top-full right-0 z-50 mt-1.5 w-80 overflow-hidden rounded-xl border border-border/60 bg-card/95 shadow-2xl shadow-black/30 backdrop-blur-md"
                >
                    {searchLoading ? (
                        <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin text-primary" />
                            Searching...
                        </div>
                    ) : searchResults.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                            <div className="flex size-10 items-center justify-center rounded-full bg-muted/40">
                                <Search className="size-4 text-muted-foreground/50" />
                            </div>
                            <p className="text-sm text-muted-foreground">
                                No results for &ldquo;{searchQuery}&rdquo;
                            </p>
                        </div>
                    ) : (
                        <div className="max-h-80 overflow-y-auto">
                            <div className="sticky top-0 z-10 border-b border-border/40 bg-card/90 px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
                                {searchResults.length} result{searchResults.length !== 1 ? "s" : ""}
                                {selectedCollection && (
                                    <span> in {selectedCollection.name}</span>
                                )}
                            </div>
                            <div className="py-1">
                                {searchResults.map((result, index) => {
                                    const col = getCollection(
                                        result.collection_id,
                                    );
                                    return (
                                    <button
                                        key={result.id}
                                        type="button"
                                        className={cn(
                                            "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-all duration-150",
                                            index === activeResultIndex
                                                ? "bg-primary/10 text-primary"
                                                : "hover:bg-accent/50",
                                        )}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleResultClick(result);
                                        }}
                                        onMouseEnter={() => setActiveResultIndex(index)}
                                    >
                                        <span
                                            className={cn(
                                                "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm transition-colors",
                                                index === activeResultIndex
                                                    ? "bg-primary/15"
                                                    : "bg-muted/50",
                                            )}
                                        >
                                            <CollectionIcon
                                                icon={col?.icon}
                                                coverPath={col?.cover_path}
                                                coverPositionX={
                                                    col?.cover_position_x
                                                }
                                                coverPositionY={
                                                    col?.cover_position_y
                                                }
                                                coverZoom={col?.cover_zoom}
                                                iconPositionX={
                                                    col?.icon_position_x
                                                }
                                                iconPositionY={
                                                    col?.icon_position_y
                                                }
                                                coverGradient={
                                                    col?.cover_gradient
                                                }
                                                fallbackSeed={col?.name}
                                                size="md"
                                                className="size-full rounded-lg"
                                            />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium text-foreground">
                                                {highlightMatch(result.title)}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {!selectedCollection && (
                                                    <span>
                                                        {getCollectionName(result.collection_id)} ·{" "}
                                                    </span>
                                                )}
                                                {formatDate(result.updated_at)}
                                            </p>
                                        </div>
                                        <FileText className="size-3.5 shrink-0 text-muted-foreground/30" />
                                    </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
