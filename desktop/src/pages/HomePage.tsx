/**
 * HomePage — Dual-mode hub when no specific collection is open:
 * 1. Empty Vault (`collections.length === 0`): Welcoming onboarding with quick-start presets.
 * 2. Populated Vault (`collections.length > 0`): Full-width Collections Overview aligned flush
 *    with Header, progressive toolbar disclosure, and visual cover/item preview cards.
 */
import { useMemo, useState } from "react";
import {
    FolderPlus,
    Layers,
    LayoutGrid,
    List,
    MoreHorizontal,
    Search,
    Settings2,
    SlidersHorizontal,
    Trash2,
    X,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useLocalStorage } from "@/core/hooks/useLocalStorage";
import {
    CollectionCard,
    CollectionIcon,
    DeleteCollectionDialog,
    useCollectionPreviews,
    type CardAspectPreset,
    type Collection,
} from "@/features/collections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface QuickStartOption {
    label: string;
    icon: string;
    gradientId: string;
    viewMode: "GRID" | "TABLE";
    aspectPreset: CardAspectPreset;
}

const QUICK_START: QuickStartOption[] = [
    { label: "Films", icon: "🎬", gradientId: "crimson", viewMode: "GRID", aspectPreset: "poster" },
    { label: "Books", icon: "📚", gradientId: "gold", viewMode: "GRID", aspectPreset: "poster" },
    { label: "Games", icon: "🎮", gradientId: "amethyst", viewMode: "GRID", aspectPreset: "video" },
    { label: "Music", icon: "🎵", gradientId: "ember", viewMode: "GRID", aspectPreset: "square" },
    { label: "Notes", icon: "📝", gradientId: "ocean", viewMode: "TABLE", aspectPreset: "poster" },
    { label: "Bookmarks", icon: "🔖", gradientId: "emerald", viewMode: "TABLE", aspectPreset: "poster" },
];

type OverviewSort = "updated" | "name" | "items";
type OverviewLayout = "grid" | "list";

/** Format unix timestamp (seconds) to concise readable date. */
function formatShortDate(timestamp: number): string {
    if (!timestamp) return "—";
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });
}

export function HomePage() {
    const {
        collections,
        loading,
        selectCollection,
        openCreateCollection,
    } = useCollections();

    const previews = useCollectionPreviews(collections);

    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useLocalStorage<OverviewSort>(
        "vaultrs:overview-sort",
        "updated",
    );
    const [layout, setLayout] = useLocalStorage<OverviewLayout>(
        "vaultrs:overview-layout",
        "grid",
    );
    const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
    const [openMenuId, setOpenMenuId] = useState<number | null>(null);

    const showFilterInput = collections.length >= 5;
    const showSortAndViewControls = collections.length >= 2;

    const displayedCollections = useMemo(() => {
        const q = showFilterInput ? searchQuery.trim().toLowerCase() : "";
        const filtered = q
            ? collections.filter(
                  (c) =>
                      c.name.toLowerCase().includes(q) ||
                      c.slug.toLowerCase().includes(q) ||
                      (c.description?.toLowerCase().includes(q) ?? false),
              )
            : [...collections];

        filtered.sort((a, b) => {
            if (sortBy === "name") {
                return a.name.localeCompare(b.name);
            }
            if (sortBy === "items") {
                const diff = (b.item_count ?? 0) - (a.item_count ?? 0);
                return diff !== 0 ? diff : a.name.localeCompare(b.name);
            }
            const diff = (b.updated_at ?? 0) - (a.updated_at ?? 0);
            return diff !== 0 ? diff : a.name.localeCompare(b.name);
        });

        return filtered;
    }, [collections, searchQuery, showFilterInput, sortBy]);

    // ─── State 1: Initial Loading Skeleton ───
    if (loading) {
        return (
            <div className="w-full space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="h-52 rounded-2xl border border-border/40 bg-muted/20 animate-shimmer"
                        />
                    ))}
                </div>
            </div>
        );
    }

    // ─── State 2: Empty Vault Onboarding ───
    if (collections.length === 0) {
        return (
            <div className="relative flex h-full flex-col items-center justify-center overflow-hidden text-center">
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                    <div className="animate-glow-pulse absolute top-1/3 left-1/2 size-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/8 blur-[100px]" />
                    <div
                        className="animate-glow-pulse absolute top-2/3 left-1/4 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-[80px]"
                        style={{ animationDelay: "1s" }}
                    />
                    <div
                        className="animate-glow-pulse absolute top-1/4 right-1/4 size-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500/5 blur-[60px]"
                        style={{ animationDelay: "2s" }}
                    />
                </div>

                <div className="relative z-10 max-w-lg space-y-6">
                    <img
                        className="animate-float mx-auto size-24 drop-shadow-lg"
                        src="/logo-2.png"
                        alt="Vaultrs"
                        loading="eager"
                    />

                    <div className="animate-fade-in-up">
                        <h1 className="text-3xl font-bold tracking-tight text-foreground">
                            Welcome to{" "}
                            <span className="bg-gradient-to-r from-primary to-orange-400 bg-clip-text text-transparent">
                                Vaultrs
                            </span>
                        </h1>
                        <p className="mt-2 leading-relaxed text-muted-foreground">
                            Your personal metadata vault. Create a collection to
                            start organizing your films, books, games, notes, or
                            anything else.
                        </p>
                    </div>

                    <div
                        className="animate-fade-in-up pt-1"
                        style={{ animationDelay: "120ms" }}
                    >
                        <Button
                            size="lg"
                            onClick={() => openCreateCollection()}
                            className="gap-2 rounded-xl px-7 shadow-lg shadow-primary/20"
                        >
                            <FolderPlus className="size-4" />
                            New collection
                        </Button>
                    </div>

                    <div
                        className="animate-fade-in-up space-y-2.5 pt-2"
                        style={{ animationDelay: "240ms" }}
                    >
                        <span className="block text-xs font-medium text-muted-foreground/70">
                            Or start with a preset:
                        </span>
                        <div className="stagger-children flex flex-wrap justify-center gap-2">
                            {QUICK_START.map((option) => (
                                <button
                                    key={option.label}
                                    type="button"
                                    onClick={() =>
                                        openCreateCollection({
                                            initialName: option.label,
                                            initialIcon: option.icon,
                                            initialGradient: option.gradientId,
                                            initialViewMode: option.viewMode,
                                            initialAspectPreset:
                                                option.aspectPreset,
                                        })
                                    }
                                    className="animate-fade-in-up inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-card/70 px-3.5 py-1.5 text-xs font-medium text-foreground backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:border-primary/35 hover:bg-primary/10 hover:text-primary active:scale-95"
                                >
                                    <span>{option.icon}</span>
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ─── State 3: Populated Vault — Full-Width Collections Overview ───
    const renderCardMenu = (collection: Collection, floating = false) => (
        <DropdownMenu
            open={openMenuId === collection.id}
            onOpenChange={(open) =>
                setOpenMenuId(open ? collection.id : null)
            }
        >
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Actions for ${collection.name}`}
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                        "size-7 rounded-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
                        floating
                            ? "border border-white/10 bg-black/45 text-white/90 backdrop-blur-md hover:bg-black/70 hover:text-white data-[state=open]:bg-black/70 data-[state=open]:text-white"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground",
                    )}
                >
                    <MoreHorizontal className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={6}
                onClick={(e) => e.stopPropagation()}
                className="w-48 rounded-xl border-border/70 bg-popover/95 p-1.5 shadow-xl shadow-black/40 backdrop-blur-md"
            >
                <DropdownMenuItem
                    onClick={() => selectCollection(collection.id, "settings")}
                >
                    <Settings2 className="size-3.5" />
                    <span>Collection settings</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => selectCollection(collection.id, "fields")}
                >
                    <SlidersHorizontal className="size-3.5" />
                    <span>Manage fields</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 bg-border/60" />
                <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setDeleteTarget(collection)}
                >
                    <Trash2 className="size-3.5" />
                    <span>Delete collection</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    return (
        <div className="flex w-full flex-col space-y-5 pb-12 animate-fade-in-up">
            {/* ═══ Progressive Toolbar (Hidden when only 1 collection) ═══ */}
            {showSortAndViewControls && (
                <div
                    className={cn(
                        "flex flex-col gap-3 sm:flex-row sm:items-center",
                        showFilterInput ? "justify-between" : "justify-end",
                    )}
                >
                    {showFilterInput && (
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="text"
                                placeholder="Filter by collection name..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="h-8 bg-muted/20 pr-8 pl-8 text-xs focus-visible:bg-background"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    aria-label="Clear filter"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </div>
                    )}

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                        <Select
                            value={sortBy}
                            onValueChange={(v) => setSortBy(v as OverviewSort)}
                        >
                            <SelectTrigger className="h-8 w-40 text-xs">
                                <SelectValue placeholder="Sort by" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="updated" className="text-xs">
                                    Recently updated
                                </SelectItem>
                                <SelectItem value="name" className="text-xs">
                                    Name (A–Z)
                                </SelectItem>
                                <SelectItem value="items" className="text-xs">
                                    Most items
                                </SelectItem>
                            </SelectContent>
                        </Select>

                        <div className="flex items-center rounded-lg border border-border/60 bg-muted/25 p-0.5">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label="Grid layout"
                                        aria-pressed={layout === "grid"}
                                        onClick={() => setLayout("grid")}
                                        className={cn(
                                            "flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors",
                                            layout === "grid"
                                                ? "bg-background text-foreground shadow-2xs"
                                                : "text-muted-foreground hover:text-foreground",
                                        )}
                                    >
                                        <LayoutGrid className="size-3.5" />
                                    </button>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">
                                    Grid view
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label="List layout"
                                        aria-pressed={layout === "list"}
                                        onClick={() => setLayout("list")}
                                        className={cn(
                                            "flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors",
                                            layout === "list"
                                                ? "bg-background text-foreground shadow-2xs"
                                                : "text-muted-foreground hover:text-foreground",
                                        )}
                                    >
                                        <List className="size-3.5" />
                                    </button>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">
                                    List view
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ Collections Display ═══ */}
            {displayedCollections.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-card/30 px-6 py-16 text-center">
                    <span className="flex size-11 items-center justify-center rounded-full bg-muted/50 text-muted-foreground">
                        <Layers className="size-5" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-foreground">
                        No collections match &ldquo;{searchQuery}&rdquo;
                    </p>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSearchQuery("")}
                        className="mt-4 text-xs"
                    >
                        Clear filter
                    </Button>
                </div>
            ) : layout === "grid" ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                    {displayedCollections.map((collection) => {
                        const count = collection.item_count ?? 0;

                        return (
                            <CollectionCard
                                key={collection.id}
                                name={collection.name}
                                icon={collection.icon}
                                description={collection.description}
                                coverPath={collection.cover_path}
                                coverGradient={collection.cover_gradient}
                                coverPositionX={collection.cover_position_x}
                                coverPositionY={collection.cover_position_y}
                                coverZoom={collection.cover_zoom}
                                iconPositionX={collection.icon_position_x}
                                iconPositionY={collection.icon_position_y}
                                fallbackItemCoverUrls={
                                    previews[collection.id]?.coverUrls
                                }
                                itemCount={count}
                                metaText={`Updated ${formatShortDate(collection.updated_at)}`}
                                topRightSlot={renderCardMenu(collection, true)}
                                onClickCard={() =>
                                    selectCollection(collection.id, "items")
                                }
                                onKeyDownCard={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        selectCollection(
                                            collection.id,
                                            "items",
                                        );
                                    }
                                }}
                                onContextMenuCard={(e) => {
                                    e.preventDefault();
                                    setOpenMenuId(collection.id);
                                }}
                            />
                        );
                    })}
                </div>
            ) : (
                <div className="space-y-2">
                    {displayedCollections.map((collection) => {
                        const count = collection.item_count ?? 0;
                        const description = collection.description?.trim();
                        const itemCoverUrl =
                            previews[collection.id]?.coverUrls?.[0];

                        return (
                            <div
                                key={collection.id}
                                role="button"
                                tabIndex={0}
                                onClick={() =>
                                    selectCollection(collection.id, "items")
                                }
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        selectCollection(
                                            collection.id,
                                            "items",
                                        );
                                    }
                                }}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    setOpenMenuId(collection.id);
                                }}
                                className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border/60 bg-card/65 px-4 py-3 transition-all duration-150 hover:border-primary/35 hover:bg-card focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                                    {!collection.cover_path && itemCoverUrl ? (
                                        <div className="relative size-10 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted/40">
                                            <img
                                                src={itemCoverUrl}
                                                alt=""
                                                loading="lazy"
                                                draggable={false}
                                                className="h-full w-full object-cover"
                                            />
                                            <CollectionIcon
                                                icon={collection.icon}
                                                coverPath={collection.cover_path}
                                                coverPositionX={collection.cover_position_x}
                                                coverPositionY={collection.cover_position_y}
                                                coverZoom={collection.cover_zoom}
                                                iconPositionX={collection.icon_position_x}
                                                iconPositionY={collection.icon_position_y}
                                                coverGradient={collection.cover_gradient}
                                                fallbackSeed={collection.name}
                                                size="xs"
                                                className="absolute -right-1 -bottom-1 border border-border/60 bg-card shadow-xs"
                                            />
                                        </div>
                                    ) : (
                                        <CollectionIcon
                                            icon={collection.icon}
                                            coverPath={collection.cover_path}
                                            coverPositionX={
                                                collection.cover_position_x
                                            }
                                            coverPositionY={
                                                collection.cover_position_y
                                            }
                                            coverZoom={collection.cover_zoom}
                                            iconPositionX={
                                                collection.icon_position_x
                                            }
                                            iconPositionY={
                                                collection.icon_position_y
                                            }
                                            coverGradient={
                                                collection.cover_gradient
                                            }
                                            fallbackSeed={collection.name}
                                            size="lg"
                                            className="size-10 rounded-xl border border-border/60 bg-muted/40 text-xl"
                                        />
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                                            {collection.name}
                                        </span>
                                        {description && (
                                            <p className="truncate text-xs text-muted-foreground">
                                                {description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-4">
                                    <span className="text-xs font-medium tabular-nums text-muted-foreground">
                                        {count} {count === 1 ? "item" : "items"}
                                    </span>
                                    <span className="hidden w-24 text-right text-xs tabular-nums text-muted-foreground/75 md:inline">
                                        {formatShortDate(collection.updated_at)}
                                    </span>
                                    {renderCardMenu(collection, false)}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {deleteTarget && (
                <DeleteCollectionDialog
                    collection={deleteTarget}
                    open={!!deleteTarget}
                    onOpenChange={(open) => !open && setDeleteTarget(null)}
                />
            )}
        </div>
    );
}

export default HomePage;
