/**
 * CollectionPage — Displays the CollectionHeader, sticky CollectionToolbar,
 * virtualized Grid/Table item views, and View & Display Options drawer.
 */
import { useEffect, useRef, useState } from "react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { useDebounce } from "@/core/hooks/useDebounce";
import {
    CollectionHeader,
    CollectionToolbar,
    DeleteCollectionDialog,
    ViewOptionsDrawer,
    useCollectionSettings,
    useCollectionViewPrefs,
} from "@/features/collections";
import { CreateItemDialog, ItemGrid, ItemTable } from "@/features/items";
import type { SortField, SortOrder } from "@/core/types/common";

interface CollectionPageProps {
    onAddItemRef?: React.MutableRefObject<(() => void) | null>;
    onOpenSettingsRef?: React.MutableRefObject<(() => void) | null>;
}

function CollectionPage({ onAddItemRef, onOpenSettingsRef }: CollectionPageProps) {
    const { selectedCollection, attributes, setActiveSubView } =
        useCollections();
    const { selectItem } = useItem();
    const [createItemOpen, setCreateItemOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    const { settings } = useCollectionSettings(selectedCollection?.id);

    const {
        viewMode,
        setViewMode,
        sortField,
        setSortField,
        sortOrder,
        setSortOrder,
        cardSize,
        cardWidth,
        setCardWidth,
        cardHeight,
        setCardHeight,
        aspectPreset,
        setAspectPreset,
        lockAspectRatio,
        setLockAspectRatio,
        showTitleOnCard,
        setShowTitleOnCard,
        showPropertiesOnCard,
        setShowPropertiesOnCard,
        showDateOnCard,
        setShowDateOnCard,
        visibleCardAttributeKeys,
        setVisibleCardAttributeKeys,
        isAtDisplayDefaults,
        resetDefaults,
    } = useCollectionViewPrefs(selectedCollection?.id, settings);

    const [filterInput, setFilterInput] = useState("");
    const debouncedFilter = useDebounce(filterInput, 300);

    const [filteredTotal, setFilteredTotal] = useState<number | undefined>(
        undefined,
    );

    const prevCollectionIdRef = useRef<number | undefined>(undefined);
    useEffect(() => {
        if (!selectedCollection) return;
        if (prevCollectionIdRef.current === selectedCollection.id) return;
        prevCollectionIdRef.current = selectedCollection.id;
        setFilterInput("");
        setFilteredTotal(undefined);
    }, [selectedCollection]);

    useEffect(() => {
        if (onAddItemRef) {
            onAddItemRef.current = () => setCreateItemOpen(true);
            return () => {
                onAddItemRef.current = null;
            };
        }
    }, [onAddItemRef]);

    useEffect(() => {
        if (onOpenSettingsRef) {
            onOpenSettingsRef.current = () => setActiveSubView("settings");
            return () => {
                onOpenSettingsRef.current = null;
            };
        }
    }, [onOpenSettingsRef, setActiveSubView]);

    const handleSortChange = (field: SortField, order: SortOrder) => {
        setSortField(field);
        setSortOrder(order);
    };

    if (!selectedCollection) return null;

    const hasFilter = filterInput.trim().length > 0;
    const effectiveTotal =
        filteredTotal ?? (selectedCollection.item_count ?? 0);
    const itemCountDisplay = hasFilter
        ? (selectedCollection.item_count ?? effectiveTotal)
        : effectiveTotal;
    const showItemCovers = Boolean(
        settings ? settings.media.media_enabled && settings.media.cover_enabled : true,
    );

    return (
        <div className="flex min-h-full flex-col">
            <CollectionHeader
                collection={selectedCollection}
                itemCount={itemCountDisplay}
                attributeCount={attributes.length}
                onOpenSettings={() => setActiveSubView("settings")}
                onManageFields={() => setActiveSubView("fields")}
                onDeleteCollection={() => setDeleteOpen(true)}
            />

            <CollectionToolbar
                filterValue={filterInput}
                onFilterChange={setFilterInput}
                sortField={sortField}
                sortOrder={sortOrder}
                onSortChange={handleSortChange}
                viewOptionsOpen={viewOptionsOpen}
                onOpenViewOptions={() => setViewOptionsOpen(true)}
            />

            {(effectiveTotal > 0 || hasFilter) && (
                <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                        {hasFilter ? "Filtered Items" : "All Items"}
                    </h2>
                    <span className="text-xs tabular-nums text-muted-foreground">
                        {effectiveTotal.toLocaleString()}{" "}
                        {effectiveTotal === 1 ? "result" : "results"}
                    </span>
                </div>
            )}

            <div className="flex-1">
                {viewMode === "grid" ? (
                    <ItemGrid
                        collectionId={selectedCollection.id}
                        refreshKey={refreshKey}
                        sortField={sortField}
                        sortOrder={sortOrder}
                        filterTitle={debouncedFilter}
                        showItemCovers={showItemCovers}
                        showTitleOnCard={showTitleOnCard}
                        showPropertiesOnCard={showPropertiesOnCard}
                        showDateOnCard={showDateOnCard}
                        visibleCardAttributeKeys={visibleCardAttributeKeys}
                        cardWidth={cardWidth}
                        cardHeight={cardHeight}
                        cardSize={cardSize}
                        onTotalChange={setFilteredTotal}
                        onAddItem={() => setCreateItemOpen(true)}
                        onManageFields={() => setActiveSubView("fields")}
                    />
                ) : (
                    <ItemTable
                        collectionId={selectedCollection.id}
                        refreshKey={refreshKey}
                        sortField={sortField}
                        sortOrder={sortOrder}
                        filterTitle={debouncedFilter}
                        showItemCovers={showItemCovers}
                        onSortChange={handleSortChange}
                        onTotalChange={setFilteredTotal}
                        onAddItem={() => setCreateItemOpen(true)}
                        onManageFields={() => setActiveSubView("fields")}
                    />
                )}
            </div>

            <CreateItemDialog
                collectionId={selectedCollection.id}
                collectionName={selectedCollection.name}
                open={createItemOpen}
                onOpenChange={setCreateItemOpen}
                onCreated={(item) => {
                    setRefreshKey((k) => k + 1);
                    if (item?.id) {
                        selectItem(item.id, true);
                    }
                }}
            />

            <DeleteCollectionDialog
                collection={selectedCollection}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />

            <ViewOptionsDrawer
                open={viewOptionsOpen}
                onOpenChange={setViewOptionsOpen}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                showItemCovers={showItemCovers}
                cardWidth={cardWidth}
                onCardWidthChange={setCardWidth}
                cardHeight={cardHeight}
                onCardHeightChange={setCardHeight}
                aspectPreset={aspectPreset}
                onAspectPresetChange={setAspectPreset}
                lockAspectRatio={lockAspectRatio}
                onLockAspectRatioChange={setLockAspectRatio}
                showTitleOnCard={showTitleOnCard}
                onShowTitleOnCardChange={setShowTitleOnCard}
                showPropertiesOnCard={showPropertiesOnCard}
                onShowPropertiesOnCardChange={setShowPropertiesOnCard}
                showDateOnCard={showDateOnCard}
                onShowDateOnCardChange={setShowDateOnCard}
                attributes={attributes}
                visibleCardAttributeKeys={visibleCardAttributeKeys}
                onVisibleCardAttributeKeysChange={setVisibleCardAttributeKeys}
                isAtDefaults={isAtDisplayDefaults}
                onResetDefaults={resetDefaults}
                onManageFields={() => setActiveSubView("fields")}
            />
        </div>
    );
}

export { CollectionPage };
export default CollectionPage;
