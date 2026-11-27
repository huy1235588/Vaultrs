/**
 * Header — Top bar showing current breadcrumb context, global search, and primary actions.
 */
import { ChevronRight, Plus } from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { GlobalSearch } from "@/features/search";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface HeaderProps {
    /** Called when user clicks the "Add Item" button. */
    onAddItem?: () => void;
}

export function Header({ onAddItem }: HeaderProps) {
    const { selectedCollection, activeSubView, setActiveSubView } = useCollections();
    const { selectedItem, clearItem } = useItem();

    const showAddItem = Boolean(selectedCollection && onAddItem);

    return (
        <header
            data-tauri-drag-region
            className="relative flex h-14 shrink-0 select-none items-center justify-between border-b border-border/60 bg-card/80 px-6 backdrop-blur-sm"
        >
            {/* Left — Breadcrumb / Title */}
            <div className="flex min-w-0 items-center gap-2">
                {selectedCollection ? (
                    <div className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold tracking-tight">
                        <button
                            type="button"
                            onClick={() => {
                                if (selectedItem) clearItem();
                                setActiveSubView("items");
                            }}
                            aria-label="Back to collection items"
                            className="group/breadcrumb flex shrink-0 items-center gap-1.5 text-foreground transition-colors hover:text-primary cursor-pointer"
                        >
                            <span className="text-base leading-none transition-transform duration-200 group-hover/breadcrumb:scale-110">
                                {selectedCollection.icon || "📁"}
                            </span>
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
                    <h2 className="text-sm font-medium text-muted-foreground">
                        Welcome
                    </h2>
                )}
            </div>

            {/* Right — Global Search & Primary Actions */}
            <div className="flex shrink-0 items-center gap-3">
                <GlobalSearch />

                {showAddItem && <Separator orientation="vertical" className="h-5" />}

                {showAddItem && (
                    <Button size="sm" className="gap-1.5" onClick={onAddItem}>
                        <Plus className="size-4" />
                        Add Item
                    </Button>
                )}
            </div>
        </header>
    );
}

export default Header;
