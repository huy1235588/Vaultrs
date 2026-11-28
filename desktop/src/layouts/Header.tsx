/**
 * Header — Top bar showing current breadcrumb context, global search, and primary actions.
 */
import { useMemo } from "react";
import { ArrowLeft, ChevronRight, Layers, Plus } from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { CollectionIcon } from "@/features/collections";
import { GlobalSearch } from "@/features/search";
import { Button } from "@/components/ui/button";

interface HeaderProps {
    /** Called when user clicks the "Add Item" button inside a collection. */
    onAddItem?: () => void;
    /** Called when user clicks the "New Collection" button on Collections Overview. */
    onAddCollection?: () => void;
}

export function Header({ onAddItem, onAddCollection }: HeaderProps) {
    const {
        collections,
        selectedCollection,
        activeSubView,
        setActiveSubView,
        selectCollection,
        isCreatingCollection,
        closeCreateCollection,
    } = useCollections();
    const { selectedItem, clearItem } = useItem();

    const isSubView = Boolean(
        selectedItem || activeSubView === "fields" || activeSubView === "settings",
    );

    const showAddItem = Boolean(
        !isCreatingCollection && selectedCollection && onAddItem,
    );
    const showAddCollection = Boolean(
        !isCreatingCollection &&
            !selectedCollection &&
            collections.length > 0 &&
            onAddCollection,
    );

    const totalItems = useMemo(
        () =>
            collections.reduce(
                (acc, col) => acc + (col.item_count ?? 0),
                0,
            ),
        [collections],
    );

    return (
        <header
            data-tauri-drag-region
            className="relative flex h-14 shrink-0 select-none items-center justify-between gap-3 border-b border-border/70 bg-background px-4 sm:px-6 lg:px-8"
        >
            {/* Left — Breadcrumb / Title */}
            <div className="flex min-w-0 items-center gap-2">
                {isCreatingCollection ? (
                    <div className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold tracking-tight">
                        <button
                            type="button"
                            onClick={() => {
                                if (selectedItem) clearItem();
                                closeCreateCollection();
                                selectCollection(null);
                            }}
                            className="flex shrink-0 cursor-pointer items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
                        >
                            <Layers className="size-4 text-primary/80" />
                            <span>Collections</span>
                        </button>
                        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                        <span className="animate-fade-in-up truncate font-semibold text-foreground">
                            New Collection
                        </span>
                    </div>
                ) : selectedCollection ? (
                    isSubView ? (
                        <div className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold tracking-tight">
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedItem) clearItem();
                                    selectCollection(null);
                                }}
                                className="flex shrink-0 cursor-pointer items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
                            >
                                <Layers className="size-4 text-primary/80" />
                                <span>Collections</span>
                            </button>

                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />

                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedItem) clearItem();
                                    setActiveSubView("items");
                                }}
                                aria-label="Back to collection items"
                                className="group/breadcrumb flex shrink-0 cursor-pointer items-center gap-1.5 text-foreground transition-colors hover:text-primary"
                            >
                                <CollectionIcon
                                    icon={selectedCollection.icon}
                                    coverPath={selectedCollection.cover_path}
                                    coverPositionX={
                                        selectedCollection.cover_position_x
                                    }
                                    coverPositionY={
                                        selectedCollection.cover_position_y
                                    }
                                    coverZoom={selectedCollection.cover_zoom}
                                    iconPositionX={
                                        selectedCollection.icon_position_x
                                    }
                                    iconPositionY={
                                        selectedCollection.icon_position_y
                                    }
                                    coverGradient={
                                        selectedCollection.cover_gradient
                                    }
                                    fallbackSeed={selectedCollection.name}
                                    size="xs"
                                    className="transition-transform duration-200 group-hover/breadcrumb:scale-110"
                                />
                                <span className="relative">
                                    {selectedCollection.name}
                                    <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-primary transition-all duration-200 group-hover/breadcrumb:w-full" />
                                </span>
                            </button>

                            {selectedItem ? (
                                <>
                                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                                    <span className="animate-fade-in-up truncate font-medium text-muted-foreground">
                                        {selectedItem.title}
                                    </span>
                                </>
                            ) : activeSubView === "fields" ? (
                                <>
                                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                                    <span className="animate-fade-in-up truncate font-medium text-muted-foreground">
                                        Manage Fields
                                    </span>
                                </>
                            ) : activeSubView === "settings" ? (
                                <>
                                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                                    <span className="animate-fade-in-up truncate font-medium text-muted-foreground">
                                        Collection Settings
                                    </span>
                                </>
                            ) : null}
                        </div>
                    ) : (
                        <nav
                            aria-label="Breadcrumb"
                            className="flex min-w-0 items-center gap-1.5 text-sm tracking-tight"
                        >
                            <button
                                type="button"
                                onClick={() => selectCollection(null)}
                                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                <ArrowLeft className="size-4" />
                                <span>Collections</span>
                            </button>

                            <span
                                aria-hidden
                                className="shrink-0 text-disabled-foreground select-none"
                            >
                                /
                            </span>

                            <span className="truncate font-medium text-foreground">
                                {selectedCollection.name}
                            </span>
                        </nav>
                    )
                ) : collections.length > 0 ? (
                    <div className="flex items-baseline gap-2.5">
                        <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground">
                            <Layers className="size-4 text-primary" />
                            <span>Collections</span>
                        </div>
                        <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                            {collections.length}{" "}
                            {collections.length === 1
                                ? "collection"
                                : "collections"}{" "}
                            · {totalItems.toLocaleString()}{" "}
                            {totalItems === 1 ? "item" : "items"}
                        </span>
                    </div>
                ) : (
                    <h2 className="text-sm font-medium text-muted-foreground">
                        Welcome
                    </h2>
                )}
            </div>

            {/* Right — Global Search & Single Contextual Primary Action */}
            <div className="flex shrink-0 items-center gap-2.5">
                <GlobalSearch />

                {showAddItem && (
                    <Button
                        size="sm"
                        className="h-9 gap-1.5 rounded-lg px-3.5"
                        onClick={onAddItem}
                    >
                        <Plus className="size-4" />
                        <span>Add Item</span>
                    </Button>
                )}

                {showAddCollection && (
                    <Button
                        size="sm"
                        className="h-9 gap-1.5 rounded-lg px-3.5"
                        onClick={onAddCollection}
                    >
                        <Plus className="size-4" />
                        <span>New Collection</span>
                    </Button>
                )}
            </div>
        </header>
    );
}

export default Header;
