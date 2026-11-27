/**
 * Header — Top bar showing current breadcrumb context, global search, and primary actions.
 */
import { useMemo } from "react";
import { ChevronRight, Layers, Plus } from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { CollectionIcon } from "@/features/collections";
import { GlobalSearch } from "@/features/search";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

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
            className="relative flex h-14 shrink-0 select-none items-center justify-between border-b border-border/60 bg-card/80 px-6 backdrop-blur-sm lg:px-8"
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
                    <div className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold tracking-tight">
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
            <div className="flex shrink-0 items-center gap-3">
                <GlobalSearch />

                {(showAddItem || showAddCollection) && (
                    <Separator orientation="vertical" className="h-5" />
                )}

                {showAddItem && (
                    <Button size="sm" className="gap-1.5" onClick={onAddItem}>
                        <Plus className="size-4" />
                        Add Item
                    </Button>
                )}

                {showAddCollection && (
                    <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={onAddCollection}
                    >
                        <Plus className="size-4" />
                        New Collection
                    </Button>
                )}
            </div>
        </header>
    );
}

export default Header;
