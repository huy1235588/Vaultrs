/**
 * CollectionContext — Global state for collection and attribute schema management.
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
import * as attributeService from "@/features/collections/api/attributeService";
import * as collectionService from "@/features/collections/api/collectionService";
import type {
    Attribute,
    CardAspectPreset,
    Collection,
    CreateAttributeDto,
    CreateCollectionDto,
    UpdateAttributeDto,
    UpdateCollectionDto,
} from "@/features/collections/types";

export type CollectionSubView = "items" | "fields" | "settings";

export type CollectionNavigationGuard = (proceed: () => void) => boolean;

export interface CreateCollectionDraft {
    initialName?: string;
    initialIcon?: string;
    initialViewMode?: "TABLE" | "GRID";
    initialGradient?: string;
    initialAspectPreset?: CardAspectPreset;
}

interface CollectionState {
    collections: Collection[];
    selectedCollection: Collection | null;
    activeSubView: CollectionSubView;
    isCreatingCollection: boolean;
    createDraft: CreateCollectionDraft | null;
    isCollectionBannerVisible: boolean;
    loading: boolean;
    error: string | null;
    attributes: Attribute[];
    attributesLoading: boolean;
}

interface CollectionActions {
    loadCollections: (silent?: boolean) => Promise<void>;
    selectCollection: (id: number | null, subView?: CollectionSubView) => void;
    setActiveSubView: (view: CollectionSubView) => void;
    setNavigationGuard: (guard: CollectionNavigationGuard | null) => void;
    setIsCollectionBannerVisible: (visible: boolean) => void;
    openCreateCollection: (draft?: CreateCollectionDraft) => void;
    closeCreateCollection: () => void;
    addCollection: (dto: CreateCollectionDto) => Promise<Collection>;
    editCollection: (
        id: number,
        dto: UpdateCollectionDto,
    ) => Promise<Collection>;
    removeCollection: (id: number) => Promise<void>;
    loadAttributes: () => Promise<void>;
    addAttribute: (dto: CreateAttributeDto) => Promise<Attribute>;
    editAttribute: (id: number, dto: UpdateAttributeDto) => Promise<Attribute>;
    removeAttribute: (id: number) => Promise<void>;
}

type CollectionContextValue = CollectionState & CollectionActions;

const CollectionContext: React.Context<CollectionContextValue | null> =
    (import.meta.hot?.data?.context as
        | React.Context<CollectionContextValue | null>
        | undefined) ?? createContext<CollectionContextValue | null>(null);

if (import.meta.hot) {
    import.meta.hot.data.context = CollectionContext;
}

export function CollectionProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [collections, setCollections] = useState<Collection[]>([]);
    const [selectedCollection, setSelectedCollection] =
        useState<Collection | null>(null);
    const [activeSubView, setActiveSubViewState] =
        useState<CollectionSubView>("items");
    const [isCreatingCollection, setIsCreatingCollection] = useState(false);
    const [createDraft, setCreateDraft] =
        useState<CreateCollectionDraft | null>(null);
    const [isCollectionBannerVisible, setIsCollectionBannerVisible] =
        useState(true);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [attributes, setAttributes] = useState<Attribute[]>([]);
    const [attributesLoading, setAttributesLoading] = useState(false);
    const navGuardRef = useRef<CollectionNavigationGuard | null>(null);

    const setNavigationGuard = useCallback(
        (guard: CollectionNavigationGuard | null) => {
            navGuardRef.current = guard;
        },
        [],
    );

    const setActiveSubView = useCallback(
        (view: CollectionSubView) => {
            if (view === activeSubView) return;
            const run = () => {
                setActiveSubViewState(view);
                setIsCollectionBannerVisible(true);
            };
            if (navGuardRef.current?.(run)) return;
            run();
        },
        [activeSubView],
    );

    const openCreateCollection = useCallback(
        (draft?: CreateCollectionDraft) => {
            const run = () => {
                setCreateDraft(draft ?? null);
                setIsCreatingCollection(true);
            };
            if (navGuardRef.current?.(run)) return;
            run();
        },
        [],
    );

    const closeCreateCollection = useCallback(() => {
        setIsCreatingCollection(false);
        setCreateDraft(null);
    }, []);

    const loadCollections = useCallback(async (silent = false) => {
        if (!silent) {
            setLoading(true);
        }
        setError(null);
        try {
            const data = await collectionService.getCollections();
            setCollections(data);
            setSelectedCollection((prev) => {
                if (!prev) return null;
                return data.find((c) => c.id === prev.id) ?? prev;
            });
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Failed to load collections";
            setError(message);
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    }, []);

    const selectCollection = useCallback(
        (id: number | null, subView: CollectionSubView = "items") => {
            if (
                !isCreatingCollection &&
                id !== null &&
                selectedCollection?.id === id &&
                activeSubView === subView
            ) {
                return;
            }
            const run = () => {
                setIsCreatingCollection(false);
                setCreateDraft(null);
                setIsCollectionBannerVisible(true);
                if (id === null) {
                    setSelectedCollection(null);
                    setActiveSubViewState("items");
                    return;
                }
                const found = collections.find((c) => c.id === id) ?? null;
                setSelectedCollection(found);
                setActiveSubViewState(subView);
            };
            if (navGuardRef.current?.(run)) return;
            run();
        },
        [collections, isCreatingCollection, selectedCollection, activeSubView],
    );

    const addCollection = useCallback(
        async (dto: CreateCollectionDto): Promise<Collection> => {
            const created = await collectionService.createCollection(dto);
            const data = await collectionService.getCollections();
            setCollections(data);
            const nextSelected = data.find((c) => c.id === created.id) ?? created;
            setIsCreatingCollection(false);
            setCreateDraft(null);
            setIsCollectionBannerVisible(true);
            setSelectedCollection(nextSelected);
            setActiveSubViewState("items");
            return nextSelected;
        },
        [],
    );

    const editCollection = useCallback(
        async (id: number, dto: UpdateCollectionDto): Promise<Collection> => {
            const updated = await collectionService.updateCollection(id, dto);
            await loadCollections(true);
            setSelectedCollection((prev) =>
                prev?.id === id ? updated : prev,
            );
            return updated;
        },
        [loadCollections],
    );

    const removeCollection = useCallback(
        async (id: number): Promise<void> => {
            await collectionService.deleteCollection(id);
            setSelectedCollection((prev) =>
                prev?.id === id ? null : prev,
            );
            await loadCollections(true);
        },
        [loadCollections],
    );

    const loadAttributes = useCallback(async () => {
        if (!selectedCollection) {
            setAttributes([]);
            return;
        }
        setAttributesLoading(true);
        try {
            const data = await attributeService.getAttributes(
                selectedCollection.id,
            );
            setAttributes(data);
        } catch (err) {
            console.error("Failed to load attributes:", err);
            setAttributes([]);
        } finally {
            setAttributesLoading(false);
        }
    }, [selectedCollection]);

    const addAttribute = useCallback(
        async (dto: CreateAttributeDto): Promise<Attribute> => {
            const created = await attributeService.createAttribute(dto);
            await loadAttributes();
            return created;
        },
        [loadAttributes],
    );

    const editAttribute = useCallback(
        async (id: number, dto: UpdateAttributeDto): Promise<Attribute> => {
            const updated = await attributeService.updateAttribute(id, dto);
            await loadAttributes();
            return updated;
        },
        [loadAttributes],
    );

    const removeAttribute = useCallback(
        async (id: number): Promise<void> => {
            await attributeService.deleteAttribute(id);
            await loadAttributes();
        },
        [loadAttributes],
    );

    useEffect(() => {
        loadCollections();
    }, [loadCollections]);

    useEffect(() => {
        loadAttributes();
    }, [loadAttributes]);

    const value = useMemo<CollectionContextValue>(
        () => ({
            collections,
            selectedCollection,
            activeSubView,
            isCreatingCollection,
            createDraft,
            isCollectionBannerVisible,
            loading,
            error,
            attributes,
            attributesLoading,
            loadCollections,
            selectCollection,
            setActiveSubView,
            setNavigationGuard,
            setIsCollectionBannerVisible,
            openCreateCollection,
            closeCreateCollection,
            addCollection,
            editCollection,
            removeCollection,
            loadAttributes,
            addAttribute,
            editAttribute,
            removeAttribute,
        }),
        [
            collections,
            selectedCollection,
            activeSubView,
            isCreatingCollection,
            createDraft,
            isCollectionBannerVisible,
            loading,
            error,
            attributes,
            attributesLoading,
            loadCollections,
            selectCollection,
            setActiveSubView,
            setNavigationGuard,
            openCreateCollection,
            closeCreateCollection,
            addCollection,
            editCollection,
            removeCollection,
            loadAttributes,
            addAttribute,
            editAttribute,
            removeAttribute,
        ],
    );

    return (
        <CollectionContext.Provider value={value}>
            {children}
        </CollectionContext.Provider>
    );
}

export function useCollections(): CollectionContextValue {
    const ctx = useContext(CollectionContext);
    if (!ctx) {
        throw new Error(
            "useCollections must be used within a CollectionProvider",
        );
    }
    return ctx;
}
