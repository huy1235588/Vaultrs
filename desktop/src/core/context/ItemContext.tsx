/**
 * ItemContext — State for the currently viewed/edited item.
 *
 * Manages navigation between the collection item list and a single item's
 * detail view. Nested inside CollectionProvider.
 */
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import type { Item } from "@/core/types/common";
import * as itemService from "@/core/api/itemService";
import { useCollections } from "./CollectionContext";

// --- Types ---

export interface HistoryEntry {
    id: number;
    collectionId: number;
    title: string;
}

interface ItemState {
    /** The currently viewed item, or null if viewing the collection list. */
    selectedItem: Item | null;
    /** Loading state while fetching item details. */
    itemLoading: boolean;
    /** Error message from the last item operation. */
    itemError: string | null;
    /** Whether the item detail is currently in Edit Mode. */
    isEditing: boolean;
    /** History stack of previously visited items in this navigation session. */
    navHistory: HistoryEntry[];
    /** Whether there is a previous item to navigate back to. */
    canGoBackItem: boolean;
}

interface ItemActions {
    /**
     * Navigate to an item's detail view by fetching it from the backend.
     * @param id The item ID.
     * @param startInEditMode Whether to immediately enter Edit Mode.
     * @param isNavigatingFromItem Whether this navigation is triggered from an item reference (pushes current item to history).
     */
    selectItem: (
        id: number,
        startInEditMode?: boolean,
        isNavigatingFromItem?: boolean,
    ) => Promise<void>;
    /** Return to the collection list view and clear navigation history. */
    clearItem: () => void;
    /** Navigate back to the previous item in history, or to the collection list if history is empty. */
    goBackItem: () => Promise<void>;
    /** Reload the currently selected item from the backend. */
    refreshItem: () => Promise<void>;
    /** Update the selected item in-memory (after a successful edit). */
    setSelectedItem: (item: Item | null) => void;
    /** Switch between View Mode and Edit Mode. */
    setIsEditing: (editing: boolean) => void;
}

type ItemContextValue = ItemState & ItemActions;

// --- Context ---

const ItemContext = createContext<ItemContextValue | null>(null);

// --- Provider ---

export function ItemProvider({ children }: { children: React.ReactNode }) {
    const { selectedCollection, selectCollection } = useCollections();

    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [itemLoading, setItemLoading] = useState(false);
    const [itemError, setItemError] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [navHistory, setNavHistory] = useState<HistoryEntry[]>([]);
    const suppressCollectionClearRef = useRef(false);

    // Clear item when collection changes manually (e.g. user clicks another collection in sidebar)
    useEffect(() => {
        if (suppressCollectionClearRef.current) {
            suppressCollectionClearRef.current = false;
            return;
        }
        setSelectedItem(null);
        setItemError(null);
        setIsEditing(false);
        setNavHistory([]);
    }, [selectedCollection?.id]);

    // Select an item by fetching it from the backend
    const selectItem = useCallback(
        async (
            id: number,
            startInEditMode = false,
            isNavigatingFromItem = false,
        ) => {
            setItemLoading(true);
            setItemError(null);
            try {
                const item = await itemService.getItem(id);

                if (isNavigatingFromItem && selectedItem) {
                    setNavHistory((prev) => [
                        ...prev,
                        {
                            id: selectedItem.id,
                            collectionId: selectedItem.collection_id,
                            title: selectedItem.title,
                        },
                    ]);
                } else if (!isNavigatingFromItem) {
                    // Direct selection from table or search; reset history
                    setNavHistory([]);
                }

                // If target item is from a different collection, switch collection without clearing item
                if (selectedCollection?.id !== item.collection_id) {
                    suppressCollectionClearRef.current = true;
                    selectCollection(item.collection_id);
                }

                setSelectedItem(item);
                setIsEditing(startInEditMode);
            } catch (err) {
                const message =
                    err instanceof Error ? err.message : "Failed to load item";
                setItemError(message);
                console.error("Failed to load item:", err);
            } finally {
                setItemLoading(false);
            }
        },
        [selectedItem, selectedCollection?.id, selectCollection],
    );

    // Return to collection list
    const clearItem = useCallback(() => {
        setSelectedItem(null);
        setItemError(null);
        setIsEditing(false);
        setNavHistory([]);
    }, []);

    // Navigate back to previous item in history, or clearItem if empty
    const goBackItem = useCallback(async () => {
        if (navHistory.length > 0) {
            const previous = navHistory[navHistory.length - 1];
            setNavHistory((prev) => prev.slice(0, -1));

            setItemLoading(true);
            setItemError(null);
            try {
                const item = await itemService.getItem(previous.id);
                if (selectedCollection?.id !== item.collection_id) {
                    suppressCollectionClearRef.current = true;
                    selectCollection(item.collection_id);
                }
                setSelectedItem(item);
                setIsEditing(false);
            } catch (err) {
                const message =
                    err instanceof Error ? err.message : "Failed to load previous item";
                setItemError(message);
                console.error("Failed to load previous item:", err);
            } finally {
                setItemLoading(false);
            }
        } else {
            clearItem();
        }
    }, [navHistory, selectedCollection?.id, selectCollection, clearItem]);

    // Reload the current item
    const refreshItem = useCallback(async () => {
        if (!selectedItem) return;
        await selectItem(selectedItem.id, isEditing);
    }, [selectedItem, selectItem, isEditing]);

    const canGoBackItem = navHistory.length > 0;

    const value = useMemo<ItemContextValue>(
        () => ({
            selectedItem,
            itemLoading,
            itemError,
            isEditing,
            navHistory,
            canGoBackItem,
            selectItem,
            clearItem,
            goBackItem,
            refreshItem,
            setSelectedItem,
            setIsEditing,
        }),
        [
            selectedItem,
            itemLoading,
            itemError,
            isEditing,
            navHistory,
            canGoBackItem,
            selectItem,
            clearItem,
            goBackItem,
            refreshItem,
        ],
    );

    return (
        <ItemContext.Provider value={value}>{children}</ItemContext.Provider>
    );
}

// --- Hook ---

/**
 * Access the item context. Must be used within an ItemProvider.
 */
export function useItem(): ItemContextValue {
    const ctx = useContext(ItemContext);
    if (!ctx) {
        throw new Error("useItem must be used within an ItemProvider");
    }
    return ctx;
}
