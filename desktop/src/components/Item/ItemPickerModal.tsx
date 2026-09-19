/**
 * ItemPickerModal — Visual item browser dialog for Reference fields.
 *
 * Features:
 *  - Full-screen modal with a data table (thumbnail · title · updated date).
 *  - Debounced backend search (250 ms).
 *  - Scroll-to-bottom infinite loading (batches of 50).
 *  - Single-select or multi-select via checkboxes (controlled by `allowMultiple`).
 *  - Footer mini-list shows current selection with × removal buttons.
 *  - Cancel discards; Confirm fires onConfirm with the final ID array.
 */
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    GitBranch,
    ImageOff,
    Loader2,
    Search,
    X,
    CheckSquare2,
    Square,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import * as relationService from "@/core/api/relationService";
import type { ReferencedItem } from "@/core/types/common";
import { cn } from "@/lib/utils";

// ─── helpers ────────────────────────────────────────────────────────────────

const BATCH_SIZE = 50;

function formatDate(unixSeconds: number): string {
    if (!unixSeconds) return "—";
    return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(unixSeconds * 1000));
}

// ─── types ───────────────────────────────────────────────────────────────────

interface ItemPickerModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Target collection to browse. */
    targetCollectionId: number;
    targetCollectionName?: string;
    targetCollectionIcon?: string | null;
    /** Currently selected IDs (pre-seeds the picker). */
    value: number[];
    /** Already-resolved items for the badge footer (avoids an extra fetch). */
    resolvedItems: ReferencedItem[];
    /** Multi-select when true; single-select otherwise. Default: true. */
    allowMultiple?: boolean;
    /** Called with the confirmed ID array. */
    onConfirm: (ids: number[]) => void;
}

// ─── component ───────────────────────────────────────────────────────────────

export function ItemPickerModal({
    open,
    onOpenChange,
    targetCollectionId,
    targetCollectionName,
    targetCollectionIcon,
    value,
    resolvedItems,
    allowMultiple = true,
    onConfirm,
}: ItemPickerModalProps) {
    // Local selection state — seeded from `value` when modal opens
    const [selected, setSelected] = useState<Set<number>>(new Set());
    // Map of id → ReferencedItem for items we've seen (drives footer badges)
    const itemCacheRef = useRef<Map<number, ReferencedItem>>(new Map());

    // Seed selection and cache from parent resolved items whenever modal opens
    useEffect(() => {
        if (!open) return;
        setSelected(new Set(value));
        for (const item of resolvedItems) {
            itemCacheRef.current.set(item.id, item);
        }
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Search & infinite loading ──────────────────────────────────────────
    const [searchQuery, setSearchQuery] = useState("");
    const [rows, setRows] = useState<ReferencedItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [offset, setOffset] = useState(0);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const loadingRef = useRef(false); // guard against concurrent fetches

    /** Fetch one batch starting at `offsetVal` using `query`. */
    const fetchBatch = useCallback(
        async (query: string, offsetVal: number, replace: boolean) => {
            if (loadingRef.current) return;
            loadingRef.current = true;
            setLoading(true);
            try {
                const results = await relationService.searchReferenceTargets(
                    targetCollectionId,
                    query || undefined,
                    undefined,
                    BATCH_SIZE,
                );
                for (const item of results) {
                    itemCacheRef.current.set(item.id, item);
                }
                setRows((prev) => (replace ? results : [...prev, ...results]));
                setHasMore(results.length === BATCH_SIZE);
                setOffset(offsetVal + results.length);
            } catch (err) {
                console.error("ItemPickerModal: fetch failed", err);
            } finally {
                setLoading(false);
                loadingRef.current = false;
            }
        },
        [targetCollectionId],
    );

    // Initial load when modal opens
    useEffect(() => {
        if (!open) return;
        setSearchQuery("");
        setRows([]);
        setOffset(0);
        setHasMore(true);
        void fetchBatch("", 0, true);
    }, [open, fetchBatch]);

    // Debounced search
    useEffect(() => {
        if (!open) return;
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => {
            setRows([]);
            setOffset(0);
            setHasMore(true);
            void fetchBatch(searchQuery, 0, true);
        }, 250);
        return () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        };
    }, [searchQuery, open, fetchBatch]);

    // Infinite scroll — load next batch when near the bottom
    const handleScroll = useCallback(() => {
        const el = scrollRef.current;
        if (!el || !hasMore || loadingRef.current) return;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
            void fetchBatch(searchQuery, offset, false);
        }
    }, [hasMore, offset, searchQuery, fetchBatch]);

    // ── Selection ─────────────────────────────────────────────────────────
    const toggle = useCallback(
        (item: ReferencedItem) => {
            setSelected((prev) => {
                const next = new Set(prev);
                if (next.has(item.id)) {
                    next.delete(item.id);
                } else {
                    if (!allowMultiple) next.clear();
                    next.add(item.id);
                }
                return next;
            });
            itemCacheRef.current.set(item.id, item);
        },
        [allowMultiple],
    );

    const removeFromSelection = useCallback((id: number) => {
        setSelected((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    }, []);

    // ── Footer selected items list ─────────────────────────────────────────
    const selectedItems = useMemo(
        () =>
            Array.from(selected)
                .map((id) => itemCacheRef.current.get(id))
                .filter((item): item is ReferencedItem => Boolean(item)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [selected],
    );

    // ── Confirm / Cancel ─────────────────────────────────────────────────
    const handleConfirm = useCallback(() => {
        onConfirm(Array.from(selected));
        onOpenChange(false);
    }, [selected, onConfirm, onOpenChange]);

    const handleCancel = useCallback(() => {
        onOpenChange(false);
    }, [onOpenChange]);

    // ── Select all visible ────────────────────────────────────────────────
    const allVisibleSelected =
        rows.length > 0 && rows.every((r) => selected.has(r.id));

    const handleToggleAll = useCallback(() => {
        if (!allowMultiple) return;
        setSelected((prev) => {
            const next = new Set(prev);
            if (allVisibleSelected) {
                for (const r of rows) next.delete(r.id);
            } else {
                for (const r of rows) {
                    itemCacheRef.current.set(r.id, r);
                    next.add(r.id);
                }
            }
            return next;
        });
    }, [rows, allVisibleSelected, allowMultiple]);

    const collectionLabel = targetCollectionName ?? "Collection";
    const collectionEmoji = targetCollectionIcon ?? "📁";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={false}
                className="flex flex-col gap-0 p-0 max-w-3xl w-full h-[80vh] overflow-hidden rounded-xl border bg-background shadow-2xl"
            >
                {/* ── Header ───────────────────────────────────────────── */}
                <DialogHeader className="flex-row items-center justify-between border-b px-5 py-3.5 shrink-0">
                    <div className="flex items-center gap-2.5">
                        <span className="text-xl leading-none">{collectionEmoji}</span>
                        <DialogTitle className="text-base font-semibold leading-tight">
                            Select from{" "}
                            <span className="text-primary">{collectionLabel}</span>
                        </DialogTitle>
                        {!allowMultiple && (
                            <Badge
                                variant="outline"
                                className="text-[10px] uppercase tracking-wider"
                            >
                                Single select
                            </Badge>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleCancel}
                        aria-label="Close picker"
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <X className="size-4" />
                    </button>
                </DialogHeader>

                {/* ── Search bar ───────────────────────────────────────── */}
                <div className="border-b px-4 py-2.5 shrink-0">
                    <div className="relative">
                        {loading && rows.length === 0 ? (
                            <Loader2 className="absolute left-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                        ) : (
                            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        )}
                        <Input
                            id="item-picker-search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={`Search in ${collectionLabel}…`}
                            className="h-9 pl-9 bg-background/50 text-sm"
                            autoComplete="off"
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear search"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Table ────────────────────────────────────────────── */}
                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                    {/* Column headers */}
                    <div className="grid grid-cols-[2.5rem_3.5rem_1fr_8rem] items-center gap-x-3 border-b bg-muted/30 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
                        {allowMultiple ? (
                            <button
                                type="button"
                                onClick={handleToggleAll}
                                aria-label={
                                    allVisibleSelected
                                        ? "Deselect all"
                                        : "Select all visible"
                                }
                                className="flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                            >
                                {allVisibleSelected ? (
                                    <CheckSquare2 className="size-4 text-primary" />
                                ) : (
                                    <Square className="size-4" />
                                )}
                            </button>
                        ) : (
                            <span />
                        )}
                        <span className="text-center">Cover</span>
                        <span>Title</span>
                        <span>Updated</span>
                    </div>

                    {/* Scrollable rows */}
                    <div
                        ref={scrollRef}
                        onScroll={handleScroll}
                        className="flex-1 overflow-y-auto"
                    >
                        {rows.length === 0 && !loading ? (
                            <div className="flex flex-col items-center justify-center gap-3 p-12 text-muted-foreground">
                                <GitBranch className="size-8 opacity-30" />
                                <p className="text-sm">
                                    {searchQuery
                                        ? `No items match "${searchQuery}"`
                                        : `No items in ${collectionLabel}`}
                                </p>
                            </div>
                        ) : (
                            <>
                                {rows.map((item) => {
                                    const isChecked = selected.has(item.id);
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            id={`picker-row-${item.id}`}
                                            onClick={() => toggle(item)}
                                            className={cn(
                                                "grid grid-cols-[2.5rem_3.5rem_1fr_8rem] w-full items-center gap-x-3 px-4 py-2.5 text-left transition-colors",
                                                isChecked
                                                    ? "bg-primary/[.08] hover:bg-primary/[.12]"
                                                    : "hover:bg-accent/50",
                                            )}
                                        >
                                            {/* Checkbox */}
                                            <span
                                                className="flex items-center justify-center"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <Checkbox
                                                    id={`picker-check-${item.id}`}
                                                    checked={isChecked}
                                                    onCheckedChange={() =>
                                                        toggle(item)
                                                    }
                                                    aria-label={`Select ${item.title}`}
                                                />
                                            </span>

                                            {/* Thumbnail */}
                                            <span className="flex items-center justify-center">
                                                {item.thumbnail_path || item.source_url ? (
                                                    <>
                                                        <img
                                                            src={
                                                                item.thumbnail_path
                                                                    ? `asset://localhost/${item.thumbnail_path}`
                                                                    : (item.source_url as string)
                                                            }
                                                            alt=""
                                                            className="size-9 rounded-md object-cover border border-border/50 shadow-sm"
                                                            onError={(e) => {
                                                                (
                                                                    e.currentTarget as HTMLImageElement
                                                                ).style.display =
                                                                    "none";
                                                                const fb =
                                                                    e.currentTarget
                                                                        .nextElementSibling as HTMLElement | null;
                                                                if (fb)
                                                                    fb.style.display =
                                                                        "flex";
                                                            }}
                                                        />
                                                        <span className="size-9 rounded-md bg-muted/60 text-lg hidden items-center justify-center border border-border/40">
                                                            {item.collection_icon ?? (
                                                                <ImageOff className="size-4 text-muted-foreground/50" />
                                                            )}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <span className="size-9 rounded-md bg-muted/60 text-lg flex items-center justify-center border border-border/40">
                                                        {item.collection_icon ?? (
                                                            <ImageOff className="size-4 text-muted-foreground/50" />
                                                        )}
                                                    </span>
                                                )}
                                            </span>

                                            {/* Title */}
                                            <span className="flex flex-col gap-0.5 min-w-0">
                                                <span
                                                    className={cn(
                                                        "truncate text-sm font-medium leading-tight",
                                                        isChecked &&
                                                            "text-primary",
                                                    )}
                                                >
                                                    {item.title}
                                                </span>
                                                <span className="truncate text-[11px] text-muted-foreground">
                                                    {item.collection_name}
                                                </span>
                                            </span>

                                            {/* Date */}
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                {formatDate(item.updated_at)}
                                            </span>
                                        </button>
                                    );
                                })}

                                {/* Loading skeletons */}
                                {loading && (
                                    <div className="space-y-px">
                                        {Array.from({ length: 4 }).map(
                                            (_, i) => (
                                                <div
                                                    key={i}
                                                    className="grid grid-cols-[2.5rem_3.5rem_1fr_8rem] items-center gap-x-3 px-4 py-2.5"
                                                >
                                                    <Skeleton className="size-4 rounded mx-auto" />
                                                    <Skeleton className="size-9 rounded-md mx-auto" />
                                                    <div className="space-y-1.5">
                                                        <Skeleton className="h-3.5 w-3/4 rounded" />
                                                        <Skeleton className="h-3 w-1/3 rounded" />
                                                    </div>
                                                    <Skeleton className="h-3 w-16 rounded" />
                                                </div>
                                            ),
                                        )}
                                    </div>
                                )}

                                {/* End of list */}
                                {!hasMore && rows.length > 0 && !loading && (
                                    <p className="py-3 text-center text-xs text-muted-foreground/60">
                                        All {rows.length} item
                                        {rows.length !== 1 ? "s" : ""} loaded
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                </div>

                {/* ── Footer ───────────────────────────────────────────── */}
                <div className="border-t bg-muted/20 px-4 py-3 shrink-0 space-y-2.5">
                    {/* Selected mini-list */}
                    {selected.size > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 max-h-20 overflow-y-auto">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
                                Selected ({selected.size}):
                            </span>
                            {selectedItems.map((item) => (
                                <Badge
                                    key={item.id}
                                    variant="secondary"
                                    className="gap-1 pr-1 text-xs max-w-[180px]"
                                >
                                    <span className="text-sm leading-none shrink-0">
                                        {item.collection_icon ?? "📁"}
                                    </span>
                                    <span className="truncate font-medium">
                                        {item.title}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            removeFromSelection(item.id)
                                        }
                                        aria-label={`Remove ${item.title} from selection`}
                                        className="ml-0.5 rounded-full p-0.5 opacity-50 transition-all hover:bg-destructive/20 hover:text-destructive hover:opacity-100"
                                    >
                                        <X className="size-2.5" />
                                    </button>
                                </Badge>
                            ))}
                        </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground">
                            {selected.size === 0
                                ? "No items selected"
                                : allowMultiple
                                  ? `${selected.size} item${selected.size > 1 ? "s" : ""} selected`
                                  : "1 item selected"}
                        </p>
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleCancel}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={handleConfirm}
                                className="min-w-[90px]"
                            >
                                Confirm
                                {selected.size > 0 && (
                                    <span className="ml-1.5 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[10px] font-bold leading-none">
                                        {selected.size}
                                    </span>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
