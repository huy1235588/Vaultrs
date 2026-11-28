/**
 * SearchableSelect — Reusable searchable combobox/select primitive built on Radix Popover.
 *
 * Supports:
 * - Flat options or categorized groups (with sticky group headers)
 * - Pinned quick-search input with match highlighting & clear button
 * - Footer with keyboard hints and live result count
 * - Automatic list virtualization via @tanstack/react-virtual for large datasets
 * - Full keyboard navigation (↑ ↓, PageUp/PageDown, Ctrl/⌘+Home/End, Enter, Escape)
 * - ARIA combobox / listbox semantics (aria-activedescendant)
 * - Optional clear button on the trigger
 * - Safe wheel/touch scrolling inside modal Dialogs and Side Drawers (Sheets)
 */
import {
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Check, ChevronDown, Inbox, Search, SearchX, X } from "lucide-react";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption<T extends string | number = string> {
    value: T;
    label: string;
    description?: string;
    keywords?: string[];
    /** Visual element (icon, avatar, thumbnail) shown in dropdown rows. */
    icon?: ReactNode;
    /** Optional compact visual element for the trigger button; falls back to `icon`. */
    triggerIcon?: ReactNode;
    /** Optional trailing metadata badge in dropdown rows. */
    badge?: ReactNode;
    disabled?: boolean;
}

export interface SearchableSelectGroup<T extends string | number = string> {
    id: string;
    label: string;
    options: SearchableSelectOption<T>[];
}

export interface SearchableSelectProps<T extends string | number = string> {
    id?: string;
    value: T | null;
    onChange: (value: T) => void;
    /** Flat options list (provide either `options` or `groups`). */
    options?: SearchableSelectOption<T>[];
    /** Grouped options list (provide either `groups` or `options`). */
    groups?: SearchableSelectGroup<T>[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyMessage?: string;
    noResultsMessage?: (query: string) => string;
    disabled?: boolean;
    /** Keep search input visible at top of dropdown (default: true). */
    searchable?: boolean;
    /** Always show the result count in the footer (otherwise only for 8+ options or while searching). */
    showCount?: boolean;
    /** Show keyboard shortcut hints in the footer (default: true). */
    showShortcutHints?: boolean;
    /** Show an inline clear button on the trigger. Requires `onClear`. */
    clearable?: boolean;
    onClear?: () => void;
    /** Maximum height in px of the scrollable options area (default: 320). */
    maxListHeight?: number;
    /** Estimated item height in px when virtualizing large flat lists (default: 52). */
    estimatedItemHeight?: number;
    /** Threshold above which flat lists automatically virtualize (default: 35). */
    virtualizeThreshold?: number;
    triggerClassName?: string;
    popoverClassName?: string;
    itemClassName?: string;
    renderTriggerValue?: (option: SearchableSelectOption<T>) => ReactNode;
    renderOption?: (
        option: SearchableSelectOption<T>,
        state: { selected: boolean; highlighted: boolean },
    ) => ReactNode;
}

const PAGE_STEP = 8;

function matchesQuery<T extends string | number>(
    option: SearchableSelectOption<T>,
    normalizedQuery: string,
    groupLabel?: string,
): boolean {
    if (!normalizedQuery) return true;
    if (option.label.toLowerCase().includes(normalizedQuery)) return true;
    if (option.description?.toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (String(option.value).toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (groupLabel?.toLowerCase().includes(normalizedQuery)) return true;
    return Boolean(
        option.keywords?.some((kw) =>
            kw.toLowerCase().includes(normalizedQuery),
        ),
    );
}

/* ── Building blocks ──────────────────────────────────────────────── */

function Highlight({ text, query }: { text: string; query: string }) {
    if (!query) return <>{text}</>;
    const at = text.toLowerCase().indexOf(query);
    if (at < 0) return <>{text}</>;
    return (
        <>
            {text.slice(0, at)}
            <mark className="rounded-[3px] bg-primary/20 px-px text-inherit">
                {text.slice(at, at + query.length)}
            </mark>
            {text.slice(at + query.length)}
        </>
    );
}

function Kbd({ children }: { children: ReactNode }) {
    return (
        <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded border border-border/80 bg-background px-1 font-sans text-[10px] leading-none text-muted-foreground shadow-[0_1px_0_0_var(--color-border)]">
            {children}
        </kbd>
    );
}

interface OptionRowProps<T extends string | number> {
    option: SearchableSelectOption<T>;
    index: number;
    listId: string;
    selected: boolean;
    highlighted: boolean;
    query: string;
    itemClassName?: string;
    renderOption?: SearchableSelectProps<T>["renderOption"];
    style?: CSSProperties;
    dataIndex?: number;
    rowRef?: (el: HTMLButtonElement | null) => void;
    onSelect: (option: SearchableSelectOption<T>) => void;
    onHighlight: (index: number) => void;
}

function OptionRow<T extends string | number>({
    option,
    index,
    listId,
    selected,
    highlighted,
    query,
    itemClassName,
    renderOption,
    style,
    dataIndex,
    rowRef,
    onSelect,
    onHighlight,
}: OptionRowProps<T>) {
    return (
        <button
            ref={rowRef}
            id={`${listId}-opt-${index}`}
            data-index={dataIndex}
            data-highlighted={highlighted || undefined}
            role="option"
            type="button"
            tabIndex={-1}
            aria-selected={selected}
            aria-disabled={option.disabled || undefined}
            disabled={option.disabled}
            style={style}
            // Keep focus on the search input while clicking rows.
            onMouseDown={(e) => e.preventDefault()}
            // pointermove (not mouseenter) so scrolling under a still cursor
            // doesn't steal the keyboard highlight.
            onPointerMove={() => {
                if (!highlighted) onHighlight(index);
            }}
            onClick={() => onSelect(option)}
            className={cn(
                "flex w-full scroll-mt-8 scroll-mb-1.5 cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                highlighted
                    ? "bg-accent text-accent-foreground"
                    : selected
                        ? "bg-primary/10 text-foreground"
                        : "text-foreground",
                option.disabled && "cursor-not-allowed opacity-50",
                itemClassName,
            )}
        >
            {renderOption ? (
                renderOption(option, { selected, highlighted })
            ) : (
                <>
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        {option.icon && (
                            <div className="shrink-0">{option.icon}</div>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col">
                            <span
                                className={cn(
                                    "truncate text-sm",
                                    selected ? "font-semibold" : "font-medium",
                                )}
                            >
                                <Highlight text={option.label} query={query} />
                            </span>
                            {option.description && (
                                <span className="truncate text-xs text-muted-foreground">
                                    <Highlight
                                        text={option.description}
                                        query={query}
                                    />
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {option.badge}
                        {selected && (
                            <Check className="size-4 shrink-0 text-primary" />
                        )}
                    </div>
                </>
            )}
        </button>
    );
}

function EmptyState({
    icon,
    title,
}: {
    icon: ReactNode;
    title: string;
}) {
    return (
        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-muted-foreground">
            <div className="flex size-9 items-center justify-center rounded-full bg-muted/70">
                {icon}
            </div>
            <p className="max-w-60 text-xs leading-relaxed break-words">
                {title}
            </p>
        </div>
    );
}

/* ── Component ────────────────────────────────────────────────────── */

export function SearchableSelect<T extends string | number = string>({
    id,
    value,
    onChange,
    options,
    groups,
    placeholder = "Select an option...",
    searchPlaceholder = "Search...",
    emptyMessage = "No options available.",
    noResultsMessage = (q) => `No results match "${q}".`,
    disabled = false,
    searchable = true,
    showCount = false,
    showShortcutHints = true,
    clearable = false,
    onClear,
    maxListHeight = 320,
    estimatedItemHeight = 52,
    virtualizeThreshold = 35,
    triggerClassName,
    popoverClassName,
    itemClassName,
    renderTriggerValue,
    renderOption,
}: SearchableSelectProps<T>) {
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const searchInputRef = useRef<HTMLInputElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

    const normalizedQuery = query.trim().toLowerCase();
    const isGroupedMode = Boolean(groups && groups.length > 0);

    const allFlatOptions = useMemo(() => {
        if (groups && groups.length > 0) {
            return groups.flatMap((g) => g.options);
        }
        return options ?? [];
    }, [groups, options]);

    const selectedOption = useMemo(
        () => allFlatOptions.find((opt) => opt.value === value) ?? null,
        [allFlatOptions, value],
    );

    // Groups after filtering, annotated with the flat index of their first option.
    const filteredGroups = useMemo(() => {
        if (!groups) return [];
        const source = normalizedQuery
            ? groups.map((group) => ({
                ...group,
                options: group.options.filter((opt) =>
                    matchesQuery(opt, normalizedQuery, group.label),
                ),
            }))
            : groups;

        let cursor = 0;
        return source
            .filter((g) => g.options.length > 0)
            .map((g) => {
                const startIndex = cursor;
                cursor += g.options.length;
                return { ...g, startIndex };
            });
    }, [groups, normalizedQuery]);

    const filteredFlatOptions = useMemo(() => {
        if (isGroupedMode) return filteredGroups.flatMap((g) => g.options);
        const source = options ?? [];
        if (!normalizedQuery) return source;
        return source.filter((opt) => matchesQuery(opt, normalizedQuery));
    }, [isGroupedMode, filteredGroups, options, normalizedQuery]);

    const shouldVirtualize =
        !isGroupedMode && filteredFlatOptions.length > virtualizeThreshold;

    const virtualizer = useVirtualizer({
        count: shouldVirtualize ? filteredFlatOptions.length : 0,
        getScrollElement: () => scrollContainerRef.current,
        estimateSize: () => estimatedItemHeight,
        overscan: 6,
        paddingStart: 6,
        paddingEnd: 6,
    });

    // Highlight the first enabled row whenever the result set changes.
    // (Defined before the open-effect so that one wins when both fire.)
    useEffect(() => {
        const firstEnabled = filteredFlatOptions.findIndex(
            (opt) => !opt.disabled,
        );
        setHighlightedIndex(firstEnabled >= 0 ? firstEnabled : 0);
    }, [normalizedQuery, filteredFlatOptions]);

    // On open: focus search, highlight + reveal the selected option.
    useEffect(() => {
        if (!open) return;
        const currentIdx = allFlatOptions.findIndex(
            (opt) => opt.value === value,
        );
        setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);

        requestAnimationFrame(() => {
            if (searchable) searchInputRef.current?.focus();
            if (currentIdx < 0) return;
            if (!isGroupedMode && allFlatOptions.length > virtualizeThreshold) {
                virtualizer.scrollToIndex(currentIdx, { align: "center" });
            } else {
                itemRefs.current[currentIdx]?.scrollIntoView({
                    block: "center",
                });
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    function handleOpenChange(next: boolean) {
        if (next) setQuery("");
        setOpen(next);
    }

    function scrollToIndex(idx: number) {
        if (shouldVirtualize) {
            virtualizer.scrollToIndex(idx, { align: "auto" });
        } else {
            itemRefs.current[idx]?.scrollIntoView({ block: "nearest" });
        }
    }

    function moveTo(idx: number) {
        setHighlightedIndex(idx);
        scrollToIndex(idx);
    }

    /** Wrapping step to the next enabled option. */
    function findNextEnabledIndex(start: number, step: 1 | -1): number {
        const len = filteredFlatOptions.length;
        if (len === 0) return 0;
        let cursor = start;
        for (let i = 0; i < len; i += 1) {
            cursor = (cursor + step + len) % len;
            if (!filteredFlatOptions[cursor]?.disabled) return cursor;
        }
        return start;
    }

    /** Non-wrapping jump: nearest enabled option at or after/before `target`. */
    function findEnabledNear(target: number, step: 1 | -1): number {
        const len = filteredFlatOptions.length;
        for (let i = target; i >= 0 && i < len; i += step) {
            if (!filteredFlatOptions[i]?.disabled) return i;
        }
        for (let i = target; i >= 0 && i < len; i -= step) {
            if (!filteredFlatOptions[i]?.disabled) return i;
        }
        return highlightedIndex;
    }

    function handleSelect(option: SearchableSelectOption<T>) {
        if (option.disabled) return;
        onChange(option.value);
        setOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent<HTMLElement>) {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            return;
        }

        const len = filteredFlatOptions.length;
        if (len === 0) return;

        // In the search field plain Home/End move the text caret.
        const jumpKey = !searchable || e.ctrlKey || e.metaKey;

        switch (e.key) {
            case "ArrowDown":
                e.preventDefault();
                moveTo(findNextEnabledIndex(highlightedIndex, 1));
                break;
            case "ArrowUp":
                e.preventDefault();
                moveTo(findNextEnabledIndex(highlightedIndex, -1));
                break;
            case "PageDown":
                e.preventDefault();
                moveTo(
                    findEnabledNear(
                        Math.min(len - 1, highlightedIndex + PAGE_STEP),
                        -1,
                    ),
                );
                break;
            case "PageUp":
                e.preventDefault();
                moveTo(
                    findEnabledNear(
                        Math.max(0, highlightedIndex - PAGE_STEP),
                        1,
                    ),
                );
                break;
            case "Home":
                if (!jumpKey) break;
                e.preventDefault();
                moveTo(findEnabledNear(0, 1));
                break;
            case "End":
                if (!jumpKey) break;
                e.preventDefault();
                moveTo(findEnabledNear(len - 1, -1));
                break;
            case "Enter": {
                e.preventDefault();
                e.stopPropagation();
                const picked = filteredFlatOptions[highlightedIndex];
                if (picked && !picked.disabled) handleSelect(picked);
                break;
            }
        }
    }

    const showClear =
        clearable && Boolean(onClear) && selectedOption !== null && !disabled;

    const showFooter =
        allFlatOptions.length > 0 &&
        filteredFlatOptions.length > 0 &&
        (showShortcutHints ||
            showCount ||
            allFlatOptions.length >= 8 ||
            Boolean(normalizedQuery));
    const showCountLabel =
        showCount || allFlatOptions.length >= 8 || Boolean(normalizedQuery);

    const optionProps = (opt: SearchableSelectOption<T>, idx: number) => ({
        option: opt,
        index: idx,
        listId,
        selected: opt.value === value,
        highlighted: idx === highlightedIndex,
        query: normalizedQuery,
        itemClassName,
        renderOption,
        onSelect: handleSelect,
        onHighlight: setHighlightedIndex,
    });

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <div className="relative w-full">
                <PopoverTrigger asChild>
                    <button
                        id={id}
                        type="button"
                        role="combobox"
                        aria-expanded={open}
                        aria-haspopup="listbox"
                        aria-controls={open ? listId : undefined}
                        disabled={disabled}
                        onKeyDown={(e) => {
                            if (
                                !open &&
                                (e.key === "ArrowDown" ||
                                    e.key === "ArrowUp" ||
                                    e.key === "Enter" ||
                                    e.key === " ")
                            ) {
                                e.preventDefault();
                                handleOpenChange(true);
                            }
                        }}
                        className={cn(
                            "group flex min-h-10 w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-input bg-card/60 px-3 py-2 text-left text-sm shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none",
                            "hover:bg-accent/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            "data-[state=open]:border-ring data-[state=open]:bg-accent/30 data-[state=open]:ring-[3px] data-[state=open]:ring-ring/30",
                            "disabled:cursor-not-allowed disabled:opacity-50",
                            showClear && "pr-14",
                            triggerClassName,
                        )}
                    >
                        {selectedOption ? (
                            renderTriggerValue ? (
                                <span className="min-w-0 flex-1">
                                    {renderTriggerValue(selectedOption)}
                                </span>
                            ) : (
                                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                                    {(selectedOption.triggerIcon ??
                                        selectedOption.icon) && (
                                            <span className="shrink-0">
                                                {selectedOption.triggerIcon ??
                                                    selectedOption.icon}
                                            </span>
                                        )}
                                    <span className="truncate font-medium text-foreground">
                                        {selectedOption.label}
                                    </span>
                                    {selectedOption.description && (
                                        <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                                            · {selectedOption.description}
                                        </span>
                                    )}
                                </span>
                            )
                        ) : (
                            <span className="truncate text-muted-foreground">
                                {placeholder}
                            </span>
                        )}

                        <ChevronDown
                            className={cn(
                                "size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground",
                                open && "rotate-180",
                            )}
                        />
                    </button>
                </PopoverTrigger>

                {showClear && (
                    <button
                        type="button"
                        aria-label="Clear selection"
                        title="Clear selection"
                        onClick={(e) => {
                            e.stopPropagation();
                            onClear?.();
                        }}
                        className="absolute top-1/2 right-9 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                        <X className="size-3" />
                    </button>
                )}
            </div>

            <PopoverContent
                align="start"
                sideOffset={6}
                onOpenAutoFocus={(e) => {
                    if (searchable) {
                        e.preventDefault();
                        searchInputRef.current?.focus();
                    }
                }}
                onKeyDown={searchable ? undefined : handleKeyDown}
                className={cn(
                    "w-(--radix-popover-trigger-width) min-w-56 overflow-hidden rounded-xl border border-border bg-popover p-0 shadow-2xl",
                    popoverClassName,
                )}
            >
                {/* Pinned search header */}
                {searchable && (
                    <div className="flex items-center gap-2 border-b border-border/70 bg-popover px-3 py-2.5">
                        <Search className="size-4 shrink-0 text-muted-foreground" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            role="searchbox"
                            autoComplete="off"
                            spellCheck={false}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            aria-controls={listId}
                            aria-activedescendant={
                                filteredFlatOptions.length > 0
                                    ? `${listId}-opt-${highlightedIndex}`
                                    : undefined
                            }
                            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery("");
                                    searchInputRef.current?.focus();
                                }}
                                className="cursor-pointer rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                aria-label="Clear search"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>
                )}

                {/* Scrollable options viewport */}
                <div
                    ref={scrollContainerRef}
                    id={listId}
                    role="listbox"
                    style={{ maxHeight: `${maxListHeight}px` }}
                    onWheel={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    className="overflow-y-auto overscroll-contain"
                >
                    {allFlatOptions.length === 0 ? (
                        <EmptyState
                            icon={<Inbox className="size-4" />}
                            title={emptyMessage}
                        />
                    ) : filteredFlatOptions.length === 0 ? (
                        <EmptyState
                            icon={<SearchX className="size-4" />}
                            title={noResultsMessage(query)}
                        />
                    ) : isGroupedMode ? (
                        <div className="px-1.5 pb-1.5">
                            {filteredGroups.map((group) => (
                                <div
                                    key={group.id}
                                    role="group"
                                    aria-label={group.label}
                                    className="space-y-0.5"
                                >
                                    <div className="sticky top-0 z-10 -mx-1.5 bg-popover/95 px-4 pt-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase backdrop-blur">
                                        {group.label}
                                    </div>
                                    {group.options.map((opt, i) => {
                                        const idx = group.startIndex + i;
                                        return (
                                            <OptionRow
                                                key={String(opt.value)}
                                                {...optionProps(opt, idx)}
                                                rowRef={(el) => {
                                                    itemRefs.current[idx] = el;
                                                }}
                                            />
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    ) : shouldVirtualize ? (
                        <div className="px-1.5">
                            <div
                                style={{
                                    height: `${virtualizer.getTotalSize()}px`,
                                    width: "100%",
                                    position: "relative",
                                }}
                            >
                                {virtualizer.getVirtualItems().map((vRow) => {
                                    const opt = filteredFlatOptions[vRow.index];
                                    if (!opt) return null;
                                    return (
                                        <OptionRow
                                            key={String(opt.value)}
                                            {...optionProps(opt, vRow.index)}
                                            dataIndex={vRow.index}
                                            rowRef={virtualizer.measureElement}
                                            style={{
                                                position: "absolute",
                                                top: 0,
                                                left: 0,
                                                width: "100%",
                                                transform: `translateY(${vRow.start}px)`,
                                            }}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-0.5 p-1.5">
                            {filteredFlatOptions.map((opt, idx) => (
                                <OptionRow
                                    key={String(opt.value)}
                                    {...optionProps(opt, idx)}
                                    rowRef={(el) => {
                                        itemRefs.current[idx] = el;
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer: shortcut hints + result count */}
                {showFooter && (
                    <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
                        {showShortcutHints ? (
                            <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1">
                                    <Kbd>↑</Kbd>
                                    <Kbd>↓</Kbd>
                                    <span className="ml-0.5">Navigate</span>
                                </span>
                                <span className="flex items-center gap-1">
                                    <Kbd>↵</Kbd>
                                    <span className="ml-0.5">Select</span>
                                </span>
                                <span className="flex items-center gap-1">
                                    <Kbd>Esc</Kbd>
                                    <span className="ml-0.5">Close</span>
                                </span>
                            </div>
                        ) : (
                            <span />
                        )}
                        {showCountLabel && (
                            <span className="shrink-0 tabular-nums">
                                {normalizedQuery
                                    ? `${filteredFlatOptions.length} of ${allFlatOptions.length}`
                                    : `${allFlatOptions.length} options`}
                            </span>
                        )}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}