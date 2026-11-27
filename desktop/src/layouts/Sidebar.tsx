/**
 * Sidebar — Primary navigation shell with brand/home navigation, collapsible layout,
 * filterable collection list with live item counts & sub-views, and active vault switcher.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Check,
    ChevronsUpDown,
    Database,
    ExternalLink,
    Folder,
    FolderOpen,
    HardDrive,
    Layers,
    MoreHorizontal,
    PanelLeftClose,
    PanelLeftOpen,
    Plus,
    Search,
    Settings,
    Settings2,
    SlidersHorizontal,
    Trash2,
    X,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { useAppConfig } from "@/core/context/AppConfigContext";
import { useLocalStorage } from "@/core/hooks/useLocalStorage";
import {
    CollectionIcon,
    DeleteCollectionDialog,
    type Collection,
} from "@/features/collections";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/.test(navigator.platform);
const modKey = isMac ? "⌘" : "Ctrl+";

interface SidebarProps {
    /** Optional callback when collection settings is triggered externally. */
    onOpenSettings?: () => void;
}

export function Sidebar(_props: SidebarProps) {
    const {
        collections,
        selectedCollection,
        activeSubView,
        isCreatingCollection,
        selectCollection,
        setActiveSubView,
        openCreateCollection,
        loading,
    } = useCollections();
    const { selectedItem, clearItem } = useItem();
    const {
        vaultRootPath,
        recentVaults,
        chooseFolder,
        selectVault,
        revealInExplorer,
        setSettingsOpen,
    } = useAppConfig();

    const [collapsed, setCollapsed] = useLocalStorage(
        "vaultrs:sidebar-collapsed",
        false,
    );
    const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
    const [openMenuId, setOpenMenuId] = useState<number | null>(null);

    const [filterOpen, setFilterOpen] = useState(false);
    const [filterQuery, setFilterQuery] = useState("");
    const filterInputRef = useRef<HTMLInputElement>(null);

    // Global shortcut: Ctrl+\ / ⌘\ toggles sidebar collapse
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
                e.preventDefault();
                setCollapsed((prev) => !prev);
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [setCollapsed]);

    // Auto-focus filter input when opened
    useEffect(() => {
        if (filterOpen && !collapsed) {
            requestAnimationFrame(() => filterInputRef.current?.focus());
        }
    }, [filterOpen, collapsed]);

    const activeVaultName = useMemo(() => {
        if (!vaultRootPath) return "Vault";
        const matched = recentVaults.find((v) => v.path === vaultRootPath);
        if (matched?.display_name) return matched.display_name;
        const segments = vaultRootPath.replace(/[\\/]+$/, "").split(/[\\/]/);
        return segments[segments.length - 1] || "Vault";
    }, [vaultRootPath, recentVaults]);

    const switchableVaults = useMemo(
        () =>
            recentVaults.filter(
                (v) => v.path !== vaultRootPath && v.is_reachable,
            ),
        [recentVaults, vaultRootPath],
    );

    const filteredCollections = useMemo(() => {
        const q = filterQuery.trim().toLowerCase();
        if (!q) return collections;
        return collections.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                c.slug.toLowerCase().includes(q),
        );
    }, [collections, filterQuery]);

    const isOverviewActive =
        !selectedCollection && !isCreatingCollection && !selectedItem;

    const handleGoHome = useCallback(() => {
        if (selectedItem) clearItem();
        selectCollection(null);
    }, [selectedItem, clearItem, selectCollection]);

    const handleOpenCreate = useCallback(() => {
        if (selectedItem) clearItem();
        openCreateCollection();
    }, [selectedItem, clearItem, openCreateCollection]);

    const handleSelectCollection = useCallback(
        (id: number, subView: "items" | "fields" | "settings" = "items") => {
            if (selectedItem) clearItem();
            selectCollection(id, subView);
        },
        [selectedItem, clearItem, selectCollection],
    );

    const handleToggleFilter = useCallback(() => {
        setFilterOpen((prev) => {
            if (prev) {
                setFilterQuery("");
            }
            return !prev;
        });
    }, []);

    const handleOpenAnotherVault = useCallback(async () => {
        const chosen = await chooseFolder();
        if (chosen && chosen !== vaultRootPath) {
            await selectVault(chosen);
        }
    }, [chooseFolder, vaultRootPath, selectVault]);

    const renderCollectionMenuItems = (
        collection: Collection,
        isActive: boolean,
    ) => (
        <>
            <DropdownMenuLabel className="flex items-center gap-2 px-2 py-1.5 text-xs font-normal text-muted-foreground">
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
                    className="bg-muted/60"
                />
                <span className="truncate font-semibold text-foreground">
                    {collection.name}
                </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1 bg-border/60" />
            <DropdownMenuItem
                onClick={() => handleSelectCollection(collection.id, "settings")}
            >
                <Settings2 className="size-3.5" />
                <span>Collection settings</span>
                {isActive && activeSubView === "settings" && (
                    <span className="ml-auto size-1.5 rounded-full bg-primary" />
                )}
            </DropdownMenuItem>
            <DropdownMenuItem
                onClick={() => handleSelectCollection(collection.id, "fields")}
            >
                <SlidersHorizontal className="size-3.5" />
                <span>Manage fields</span>
                {isActive && activeSubView === "fields" && (
                    <span className="ml-auto size-1.5 rounded-full bg-primary" />
                )}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1 bg-border/60" />
            <DropdownMenuItem
                variant="destructive"
                onClick={() => setDeleteTarget(collection)}
            >
                <Trash2 className="size-3.5" />
                <span>Delete collection</span>
            </DropdownMenuItem>
        </>
    );

    const renderVaultMenuContent = () => (
        <DropdownMenuContent
            side={collapsed ? "right" : "top"}
            align={collapsed ? "end" : "start"}
            sideOffset={8}
            className="w-60 rounded-xl border-border/70 bg-popover/95 p-1.5 shadow-xl shadow-black/40 backdrop-blur-md"
        >
            <DropdownMenuLabel className="px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                        {activeVaultName}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                        <Check className="size-2.5" />
                        Active
                    </span>
                </div>
                {vaultRootPath && (
                    <p className="mt-0.5 truncate font-mono text-[10px] font-normal text-muted-foreground">
                        {vaultRootPath}
                    </p>
                )}
            </DropdownMenuLabel>

            {switchableVaults.length > 0 && (
                <>
                    <DropdownMenuSeparator className="my-1 bg-border/60" />
                    <DropdownMenuGroup>
                        <DropdownMenuLabel className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                            Switch Vault
                        </DropdownMenuLabel>
                        {switchableVaults.slice(0, 5).map((vault) => (
                            <DropdownMenuItem
                                key={vault.path}
                                onClick={() => selectVault(vault.path)}
                            >
                                <Folder className="size-3.5" />
                                <span className="truncate">
                                    {vault.display_name}
                                </span>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                </>
            )}

            <DropdownMenuSeparator className="my-1 bg-border/60" />
            <DropdownMenuItem onClick={handleOpenAnotherVault}>
                <FolderOpen className="size-3.5" />
                <span>Open another vault...</span>
            </DropdownMenuItem>
            {vaultRootPath && (
                <DropdownMenuItem onClick={revealInExplorer}>
                    <ExternalLink className="size-3.5" />
                    <span>Reveal in Explorer</span>
                </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="my-1 bg-border/60" />
            <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                <Settings className="size-3.5" />
                <span>App Settings</span>
                <DropdownMenuShortcut>{modKey},</DropdownMenuShortcut>
            </DropdownMenuItem>
        </DropdownMenuContent>
    );

    return (
        <aside
            aria-label="Primary Sidebar"
            className={cn(
                "relative flex shrink-0 select-none flex-col overflow-hidden border-r border-border/60 bg-card/95 transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
                collapsed ? "w-[60px]" : "w-64",
            )}
        >
            {/* Subtle top ambient accent + noise texture */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top_left,oklch(0.646_0.222_41.116/0.06),transparent_70%)]"
            />
            <div
                aria-hidden
                className="noise-overlay pointer-events-none absolute inset-0"
            />

            {/* ═══ Top Header: Brand / Home + Collapse Toggle ═══ */}
            <div
                data-tauri-drag-region
                className={cn(
                    "relative z-10 flex h-14 shrink-0 items-center border-b border-border/50",
                    collapsed
                        ? "justify-center px-2"
                        : "justify-between pr-2.5 pl-4",
                )}
            >
                {collapsed ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onClick={() => setCollapsed(false)}
                                aria-label="Expand sidebar"
                                className="group/expand relative flex size-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                <img
                                    src="/logo-2.png"
                                    alt="Vaultrs"
                                    loading="eager"
                                    className="size-6 object-contain transition-all duration-150 group-hover/expand:scale-90 group-hover/expand:opacity-0 group-focus-visible/expand:opacity-0"
                                />
                                <PanelLeftOpen className="absolute size-4 text-foreground opacity-0 transition-all duration-150 group-hover/expand:opacity-100 group-focus-visible/expand:opacity-100" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent side="right" sideOffset={8}>
                            <span>Expand sidebar</span>
                            <kbd className="ml-1.5 font-mono text-[10px] opacity-65">
                                {modKey}\
                            </kbd>
                        </TooltipContent>
                    </Tooltip>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={handleGoHome}
                            aria-label="Go to All Collections"
                            className="group/brand flex cursor-pointer items-center rounded-md py-1 pr-2 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                            <img
                                src="/logo-1.png"
                                alt="Vaultrs"
                                loading="eager"
                                className="h-7 w-auto shrink-0 object-contain transition-transform duration-200 group-hover/brand:scale-[1.02]"
                            />
                        </button>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label="Collapse sidebar"
                                    onClick={() => setCollapsed(true)}
                                    className="size-7 rounded-md text-muted-foreground/70 hover:bg-accent/70 hover:text-foreground"
                                >
                                    <PanelLeftClose className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right" sideOffset={8}>
                                <span>Collapse sidebar</span>
                                <kbd className="ml-1.5 font-mono text-[10px] opacity-65">
                                    {modKey}\
                                </kbd>
                            </TooltipContent>
                        </Tooltip>
                    </>
                )}
            </div>

            {/* ═══ Scrollable Collections Navigation ═══ */}
            <ScrollArea className="relative z-10 flex-1">
                <nav
                    aria-label="Collections"
                    className={cn(
                        "flex flex-col gap-1.5",
                        collapsed ? "px-2 py-2.5" : "px-3 py-3",
                    )}
                >
                    {/* Collapsed: Top-pinned "All Collections" & "New Collection" (consistent with expanded top header) */}
                    {collapsed ? (
                        <div className="flex flex-col items-center gap-1 pb-1">
                            <div className="relative flex w-full justify-center">
                                <span
                                    aria-hidden
                                    className={cn(
                                        "pointer-events-none absolute top-1/2 -left-1 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-all duration-200",
                                        isOverviewActive
                                            ? "scale-y-100 opacity-100"
                                            : "scale-y-0 opacity-0",
                                    )}
                                />
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            onClick={handleGoHome}
                                            aria-label="All collections"
                                            aria-current={
                                                isOverviewActive
                                                    ? "page"
                                                    : undefined
                                            }
                                            className={cn(
                                                "flex size-9 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                                                isOverviewActive
                                                    ? "bg-primary/15 text-primary ring-1 ring-primary/30 ring-inset"
                                                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                            )}
                                        >
                                            <Layers className="size-4" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right" sideOffset={8}>
                                        All collections
                                    </TooltipContent>
                                </Tooltip>
                            </div>

                            <div className="relative flex w-full justify-center">
                                <span
                                    aria-hidden
                                    className={cn(
                                        "pointer-events-none absolute top-1/2 -left-1 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-all duration-200",
                                        isCreatingCollection
                                            ? "scale-y-100 opacity-100"
                                            : "scale-y-0 opacity-0",
                                    )}
                                />
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label="New collection"
                                            onClick={handleOpenCreate}
                                            className={cn(
                                                "size-9 rounded-lg transition-colors",
                                                isCreatingCollection
                                                    ? "bg-primary/15 text-primary ring-1 ring-primary/30 ring-inset"
                                                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                            )}
                                        >
                                            <Plus className="size-4" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right" sideOffset={8}>
                                        New collection
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between pr-0.5 pl-1">
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            type="button"
                                            onClick={handleGoHome}
                                            className={cn(
                                                "flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-accent/50 hover:text-foreground",
                                                isOverviewActive &&
                                                    collections.length > 0
                                                    ? "text-foreground"
                                                    : "text-muted-foreground/75",
                                            )}
                                        >
                                            <span className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                                                Collections
                                            </span>
                                            {!loading &&
                                                collections.length > 0 && (
                                                    <span className="rounded-full bg-muted/60 px-1.5 py-0.2 text-[10px] font-medium tabular-nums text-muted-foreground">
                                                        {collections.length}
                                                    </span>
                                                )}
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" sideOffset={6}>
                                        View all collections
                                    </TooltipContent>
                                </Tooltip>

                                <div className="flex items-center gap-0.5">
                                    {collections.length >= 5 && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-xs"
                                                    aria-label="Filter collections"
                                                    aria-expanded={filterOpen}
                                                    onClick={handleToggleFilter}
                                                    className={cn(
                                                        "size-6 rounded-md text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground",
                                                        (filterOpen ||
                                                            filterQuery) &&
                                                            "bg-accent/80 text-foreground",
                                                    )}
                                                >
                                                    <Search className="size-3.5" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent
                                                side="top"
                                                sideOffset={6}
                                            >
                                                Filter collections
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-xs"
                                                aria-label="New collection"
                                                onClick={handleOpenCreate}
                                                className={cn(
                                                    "size-6 rounded-md transition-colors hover:bg-primary/15 hover:text-primary",
                                                    isCreatingCollection
                                                        ? "bg-primary/15 text-primary"
                                                        : "text-muted-foreground",
                                                )}
                                            >
                                                <Plus className="size-3.5" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent
                                            side="right"
                                            sideOffset={8}
                                        >
                                            New collection
                                        </TooltipContent>
                                    </Tooltip>
                                </div>
                            </div>

                            {/* Inline Collection Filter */}
                            {filterOpen && (
                                <div className="animate-fade-in-down relative px-0.5 pb-0.5">
                                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2 text-muted-foreground" />
                                    <input
                                        ref={filterInputRef}
                                        type="text"
                                        value={filterQuery}
                                        onChange={(e) =>
                                            setFilterQuery(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === "Escape") {
                                                setFilterQuery("");
                                                setFilterOpen(false);
                                            }
                                        }}
                                        placeholder="Filter collections..."
                                        className="h-7 w-full rounded-lg border border-border/60 bg-background/60 pr-6 pl-7 text-xs text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus:border-primary/50 focus:bg-background"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Clear collection filter"
                                        onClick={() => {
                                            if (filterQuery) {
                                                setFilterQuery("");
                                                filterInputRef.current?.focus();
                                            } else {
                                                setFilterOpen(false);
                                            }
                                        }}
                                        className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-3" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Collection Rows */}
                    <div className="space-y-0.5">
                        {loading ? (
                            <div className="space-y-1.5 pt-1">
                                {[1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className={cn(
                                            "h-9 rounded-lg bg-muted/30 animate-shimmer",
                                            collapsed ? "mx-auto w-9" : "w-full",
                                        )}
                                    />
                                ))}
                            </div>
                        ) : collections.length === 0 ? (
                            !collapsed && (
                                <button
                                    type="button"
                                    onClick={handleOpenCreate}
                                    className="group mt-1 flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-border/60 bg-muted/15 px-3 py-5 text-center transition-all duration-200 hover:border-primary/40 hover:bg-primary/5"
                                >
                                    <span className="flex size-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors group-hover:bg-primary/15 group-hover:text-primary">
                                        <Database className="size-4" />
                                    </span>
                                    <span className="text-xs font-medium text-foreground">
                                        Create first collection
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        Organize films, books, or notes
                                    </span>
                                </button>
                            )
                        ) : filteredCollections.length === 0 ? (
                            !collapsed && (
                                <div className="px-2 py-6 text-center">
                                    <p className="text-xs text-muted-foreground">
                                        No collections match &ldquo;
                                        {filterQuery}&rdquo;
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setFilterQuery("")}
                                        className="mt-1.5 cursor-pointer text-xs font-medium text-primary hover:underline"
                                    >
                                        Clear filter
                                    </button>
                                </div>
                            )
                        ) : (
                            filteredCollections.map((collection) => {
                                const isActive =
                                    !isCreatingCollection &&
                                    selectedCollection?.id === collection.id;
                                const isMenuOpen = openMenuId === collection.id;
                                const itemCount = collection.item_count ?? 0;
                                const showSubTree =
                                    isActive &&
                                    !collapsed &&
                                    (activeSubView === "fields" ||
                                        activeSubView === "settings");

                                if (collapsed) {
                                    return (
                                        <div
                                            key={collection.id}
                                            className="relative flex justify-center"
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                setOpenMenuId(collection.id);
                                            }}
                                        >
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    "pointer-events-none absolute top-1/2 -left-1 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-all duration-200",
                                                    isActive
                                                        ? "scale-y-100 opacity-100"
                                                        : "scale-y-0 opacity-0",
                                                )}
                                            />

                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleSelectCollection(
                                                                collection.id,
                                                            )
                                                        }
                                                        aria-current={
                                                            isActive
                                                                ? "page"
                                                                : undefined
                                                        }
                                                        className={cn(
                                                            "flex size-9 cursor-pointer items-center justify-center rounded-lg text-base leading-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                                                            isActive
                                                                ? "bg-primary/15 ring-1 ring-primary/30 ring-inset shadow-2xs"
                                                                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                                        )}
                                                    >
                                                        <CollectionIcon
                                                            icon={collection.icon}
                                                            coverPath={
                                                                collection.cover_path
                                                            }
                                                            coverPositionX={
                                                                collection.cover_position_x
                                                            }
                                                            coverPositionY={
                                                                collection.cover_position_y
                                                            }
                                                            coverZoom={
                                                                collection.cover_zoom
                                                            }
                                                            iconPositionX={
                                                                collection.icon_position_x
                                                            }
                                                            iconPositionY={
                                                                collection.icon_position_y
                                                            }
                                                            coverGradient={
                                                                collection.cover_gradient
                                                            }
                                                            fallbackSeed={
                                                                collection.name
                                                            }
                                                            size="md"
                                                            className="size-7 rounded-md"
                                                        />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent
                                                    side="right"
                                                    sideOffset={8}
                                                >
                                                    <span className="font-medium">
                                                        {collection.name}
                                                    </span>
                                                    <span className="ml-1.5 tabular-nums opacity-65">
                                                        ({itemCount})
                                                    </span>
                                                </TooltipContent>
                                            </Tooltip>

                                            <DropdownMenu
                                                open={isMenuOpen}
                                                onOpenChange={(o) =>
                                                    setOpenMenuId(
                                                        o ? collection.id : null,
                                                    )
                                                }
                                            >
                                                <DropdownMenuTrigger asChild>
                                                    <span
                                                        aria-hidden
                                                        className="pointer-events-none absolute inset-0"
                                                    />
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    side="right"
                                                    align="start"
                                                    sideOffset={8}
                                                    className="w-48 rounded-xl border-border/70 bg-popover/95 p-1.5 shadow-xl shadow-black/40 backdrop-blur-md"
                                                >
                                                    {renderCollectionMenuItems(
                                                        collection,
                                                        isActive,
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={collection.id}>
                                        <div
                                            className="group/row relative flex items-center"
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                setOpenMenuId(collection.id);
                                            }}
                                        >
                                            {/* Outer left active pill — cleanly separated from row border-radius */}
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    "pointer-events-none absolute top-1/2 -left-1.5 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-all duration-200",
                                                    isActive
                                                        ? "scale-y-100 opacity-100 shadow-[0_0_8px_oklch(0.646_0.222_41.116/0.5)]"
                                                        : "scale-y-0 opacity-0",
                                                )}
                                            />

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleSelectCollection(
                                                        collection.id,
                                                    )
                                                }
                                                aria-current={
                                                    isActive ? "page" : undefined
                                                }
                                                className={cn(
                                                    "flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg pr-8 pl-2 text-left text-[13.5px] transition-all duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                                                    isActive
                                                        ? "bg-gradient-to-r from-primary/[0.15] via-primary/[0.07] to-transparent font-medium text-foreground ring-1 ring-primary/25 ring-inset shadow-2xs"
                                                        : cn(
                                                              "font-normal text-muted-foreground hover:bg-accent/55 hover:text-foreground",
                                                              isMenuOpen &&
                                                                  "bg-accent/55 text-foreground",
                                                          ),
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        "flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md text-sm leading-none transition-colors duration-150",
                                                        isActive
                                                            ? "bg-background/80 ring-1 ring-primary/25 shadow-2xs"
                                                            : "bg-muted/45 group-hover/row:bg-muted/80",
                                                    )}
                                                >
                                                    <CollectionIcon
                                                        icon={collection.icon}
                                                        coverPath={
                                                            collection.cover_path
                                                        }
                                                        coverPositionX={
                                                            collection.cover_position_x
                                                        }
                                                        coverPositionY={
                                                            collection.cover_position_y
                                                        }
                                                        coverZoom={
                                                            collection.cover_zoom
                                                        }
                                                        iconPositionX={
                                                            collection.icon_position_x
                                                        }
                                                        iconPositionY={
                                                            collection.icon_position_y
                                                        }
                                                        coverGradient={
                                                            collection.cover_gradient
                                                        }
                                                        fallbackSeed={
                                                            collection.name
                                                        }
                                                        size="sm"
                                                        className="size-full rounded-md"
                                                    />
                                                </span>
                                                <span className="min-w-0 flex-1 truncate">
                                                    {collection.name}
                                                </span>
                                            </button>

                                            {/* Right slot: live item count at rest, morphs to ••• trigger on hover/open */}
                                            <div className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center">
                                                <span
                                                    aria-hidden
                                                    className={cn(
                                                        "pointer-events-none text-[11px] tabular-nums transition-opacity duration-150 group-hover/row:opacity-0 group-focus-within/row:opacity-0",
                                                        isActive
                                                            ? "font-medium text-primary/90"
                                                            : "text-muted-foreground/55",
                                                        isMenuOpen && "opacity-0",
                                                    )}
                                                >
                                                    {itemCount}
                                                </span>

                                                <DropdownMenu
                                                    open={isMenuOpen}
                                                    onOpenChange={(o) =>
                                                        setOpenMenuId(
                                                            o
                                                                ? collection.id
                                                                : null,
                                                        )
                                                    }
                                                >
                                                    <DropdownMenuTrigger asChild>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-xs"
                                                            aria-label={`Actions for ${collection.name}`}
                                                            onClick={(e) =>
                                                                e.stopPropagation()
                                                            }
                                                            className="absolute inset-0 size-6 rounded-md text-muted-foreground opacity-0 transition-opacity duration-150 hover:bg-background/80 hover:text-foreground group-hover/row:opacity-100 focus-visible:opacity-100 data-[state=open]:bg-background/80 data-[state=open]:text-foreground data-[state=open]:opacity-100"
                                                        >
                                                            <MoreHorizontal className="size-3.5" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        side="bottom"
                                                        align="end"
                                                        sideOffset={6}
                                                        className="w-48 rounded-xl border-border/70 bg-popover/95 p-1.5 shadow-xl shadow-black/40 backdrop-blur-md"
                                                    >
                                                        {renderCollectionMenuItems(
                                                            collection,
                                                            isActive,
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </div>

                                        {/* Contextual sub-navigation when configuring fields or settings */}
                                        {showSubTree && (
                                            <div className="animate-fade-in-down mt-0.5 ml-5 flex flex-col gap-0.5 border-l border-border/60 py-0.5 pl-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (selectedItem)
                                                            clearItem();
                                                        setActiveSubView(
                                                            "settings",
                                                        );
                                                    }}
                                                    className={cn(
                                                        "flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs transition-colors",
                                                        activeSubView ===
                                                            "settings"
                                                            ? "bg-accent/70 font-medium text-foreground"
                                                            : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                                                    )}
                                                >
                                                    <Settings2 className="size-3 shrink-0 text-primary/80" />
                                                    <span className="truncate">
                                                        Collection settings
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (selectedItem)
                                                            clearItem();
                                                        setActiveSubView(
                                                            "fields",
                                                        );
                                                    }}
                                                    className={cn(
                                                        "flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs transition-colors",
                                                        activeSubView ===
                                                            "fields"
                                                            ? "bg-accent/70 font-medium text-foreground"
                                                            : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                                                    )}
                                                >
                                                    <SlidersHorizontal className="size-3 shrink-0 text-primary/80" />
                                                    <span className="truncate">
                                                        Manage fields
                                                    </span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </nav>
            </ScrollArea>

            {/* ═══ Footer: Active Vault Switcher + App Settings ═══ */}
            <div
                className={cn(
                    "relative z-10 shrink-0 border-t border-border/35",
                    collapsed
                        ? "flex flex-col items-center gap-1 p-2"
                        : "flex items-center gap-1.5 p-2.5",
                )}
            >
                {collapsed ? (
                    <>
                        <DropdownMenu>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={`Active vault: ${activeVaultName}`}
                                            className="size-9 rounded-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                        >
                                            <HardDrive className="size-4 text-primary/90" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                </TooltipTrigger>
                                <TooltipContent side="right" sideOffset={8}>
                                    Vault: {activeVaultName}
                                </TooltipContent>
                            </Tooltip>
                            {renderVaultMenuContent()}
                        </DropdownMenu>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="App Settings"
                                    onClick={() => setSettingsOpen(true)}
                                    className="size-9 rounded-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                >
                                    <Settings className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right" sideOffset={8}>
                                <span>App Settings</span>
                                <kbd className="ml-1.5 font-mono text-[10px] opacity-65">
                                    {modKey},
                                </kbd>
                            </TooltipContent>
                        </Tooltip>
                    </>
                ) : (
                    <>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`Switch vault (Current: ${activeVaultName})`}
                                    className="flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none data-[state=open]:bg-accent/60"
                                >
                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/12 text-primary ring-1 ring-primary/20">
                                        <HardDrive className="size-3.5" />
                                    </span>
                                    <div className="min-w-0 flex-1 leading-tight">
                                        <div className="truncate text-xs font-medium text-foreground">
                                            {activeVaultName}
                                        </div>
                                        <div className="truncate text-[10px] text-muted-foreground/70">
                                            Active vault
                                        </div>
                                    </div>
                                    <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground/60" />
                                </button>
                            </DropdownMenuTrigger>
                            {renderVaultMenuContent()}
                        </DropdownMenu>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="App Settings"
                                    onClick={() => setSettingsOpen(true)}
                                    className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                >
                                    <Settings className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={6}>
                                <span>App Settings</span>
                                <kbd className="ml-1.5 font-mono text-[10px] opacity-65">
                                    {modKey},
                                </kbd>
                            </TooltipContent>
                        </Tooltip>
                    </>
                )}
            </div>

            {deleteTarget && (
                <DeleteCollectionDialog
                    collection={deleteTarget}
                    open={!!deleteTarget}
                    onOpenChange={(open) => !open && setDeleteTarget(null)}
                />
            )}
        </aside>
    );
}

export default Sidebar;
