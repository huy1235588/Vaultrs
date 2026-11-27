/**
 * App — Root component with global AppConfig context, collection context, item context,
 * and first-run vault directory onboarding.
 */
import { useCallback, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { AppConfigProvider, useAppConfig } from "@/core/context/AppConfigContext";
import { CollectionProvider, useCollections } from "@/core/context/CollectionContext";
import { ItemProvider, useItem } from "@/core/context/ItemContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { initAssetResolver } from "@/core/utils/assetResolver";
import { MainLayout } from "@/layouts";
import { AppSettingsDialog, FirstRunVaultPicker } from "@/features/vault";
import HomePage from "@/pages/HomePage";
import CollectionPage from "@/pages/CollectionPage";
import CreateCollectionPage from "@/pages/CreateCollectionPage";
import ItemDetailPage from "@/pages/ItemDetailPage";
import ManageFieldsPage from "@/pages/ManageFieldsPage";
import CollectionSettingsPage from "@/pages/CollectionSettingsPage";

function AppContent() {
    const {
        collections,
        selectedCollection,
        activeSubView,
        setActiveSubView,
        isCreatingCollection,
        openCreateCollection,
    } = useCollections();
    const { selectedItem } = useItem();
    const addItemRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        initAssetResolver().catch(console.error);
    }, []);

    const handleAddItem = useCallback(() => {
        addItemRef.current?.();
    }, []);

    const handleAddCollection = useCallback(() => {
        openCreateCollection();
    }, [openCreateCollection]);

    const handleOpenSettings = useCallback(() => {
        setActiveSubView("settings");
    }, [setActiveSubView]);

    const showAddAction =
        !isCreatingCollection &&
        selectedCollection &&
        !selectedItem &&
        activeSubView === "items";

    const showAddCollectionAction =
        !isCreatingCollection &&
        !selectedCollection &&
        !selectedItem &&
        collections.length > 0;

    return (
        <MainLayout
            onAddItem={showAddAction ? handleAddItem : undefined}
            onAddCollection={
                showAddCollectionAction ? handleAddCollection : undefined
            }
            onOpenSettings={
                !isCreatingCollection && selectedCollection && !selectedItem
                    ? handleOpenSettings
                    : undefined
            }
        >
            {isCreatingCollection ? (
                <CreateCollectionPage />
            ) : selectedItem ? (
                <ItemDetailPage />
            ) : selectedCollection ? (
                activeSubView === "fields" ? (
                    <ManageFieldsPage />
                ) : activeSubView === "settings" ? (
                    <CollectionSettingsPage />
                ) : (
                    <CollectionPage onAddItemRef={addItemRef} />
                )
            ) : (
                <HomePage />
            )}
        </MainLayout>
    );
}

function AppRoot() {
    const { isVaultLoaded, vaultRootPath, loading } = useAppConfig();

    if (loading) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-background">
                <Loader2 className="size-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <TooltipProvider delayDuration={300}>
            {!isVaultLoaded ? (
                <FirstRunVaultPicker />
            ) : (
                <CollectionProvider key={vaultRootPath ?? "none"}>
                    <ItemProvider key={vaultRootPath ?? "none"}>
                        <AppContent />
                    </ItemProvider>
                </CollectionProvider>
            )}
            <AppSettingsDialog />
        </TooltipProvider>
    );
}

function App() {
    return (
        <AppConfigProvider>
            <AppRoot />
        </AppConfigProvider>
    );
}

export default App;
