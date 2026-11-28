/**
 * ItemContext — State for the currently viewed/edited item.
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
import * as itemService from "@/features/items/api/itemService";
import type { Item } from "@/features/items/types";
import { useCollections } from "./CollectionContext";

export interface HistoryEntry {
    id: number;
    collectionId: number;
    title: string;
}

interface ItemState {
    selectedItem: Item | null;
    itemLoading: boolean;
    itemError: string | null;
    isEditing: boolean;
    navHistory: HistoryEntry[];
    canGoBackItem: boolean;
}

interface ItemActions {
    selectItem: (
        id: number,
        startInEditMode?: boolean,
        isNavigatingFromItem?: boolean,
    ) => Promise<void>;
    clearItem: () => void;
    goBackItem: () => Promise<void>;
    refreshItem: () => Promise<void>;
    setSelectedItem: (item: Item | null) => void;
    setIsEditing: (editing: boolean) => void;
}

type ItemContextValue = ItemState & ItemActions;

const ItemContext: React.Context<ItemContextValue | null> =
    (import.meta.hot?.data?.context as
        | React.Context<ItemContextValue | null>
        | undefined) ?? createContext<ItemContextValue | null>(null);

if (import.meta.hot) {
    import.meta.hot.data.context = ItemContext;
}

export function ItemProvider({ children }: { children: React.ReactNode }) {
    const { selectedCollection, selectCollection, closeCreateCollection } =
        useCollections();

    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [itemLoading, setItemLoading] = useState(false);
    const [itemError, setItemError] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [navHistory, setNavHistory] = useState<HistoryEntry[]>([]);
    const suppressCollectionClearRef = useRef(false);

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
                    setNavHistory([]);
                }

                if (selectedCollection?.id !== item.collection_id) {
                    suppressCollectionClearRef.current = true;
                    selectCollection(item.collection_id);
                }

                closeCreateCollection();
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
        [
            selectedItem,
            selectedCollection?.id,
            selectCollection,
            closeCreateCollection,
        ],
    );

    const clearItem = useCallback(() => {
        setSelectedItem(null);
        setItemError(null);
        setIsEditing(false);
        setNavHistory([]);
    }, []);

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

export function useItem(): ItemContextValue {
    const ctx = useContext(ItemContext);
    if (!ctx) {
        throw new Error("useItem must be used within an ItemProvider");
    }
    return ctx;
}
