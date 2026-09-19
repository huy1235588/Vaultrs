/**
 * ItemDetailPage — Container and router for displaying an item in View Mode or Edit Mode.
 *
 * Delegates presentation and state to:
 *  - ItemDetailView: Read-only presentation with clean layout, filled fields, and click navigation.
 *  - ItemDetailEdit: In-place editable form with validation, save/cancel protection, and DynamicField inputs.
 */
import { useCallback, useState } from "react";
import { useItem } from "@/core/context/ItemContext";
import { ItemDetailView } from "@/components/Item/ItemDetailView";
import { ItemDetailEdit } from "@/components/Item/ItemDetailEdit";
import { FileQuestion } from "lucide-react";

export function ItemDetailPage() {
    const { selectedItem, isEditing } = useItem();
    const [justSaved, setJustSaved] = useState(false);

    const handleSaveSuccess = useCallback(() => {
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 3000);
    }, []);

    if (!selectedItem) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center text-muted-foreground">
                <FileQuestion className="size-12 mb-3 opacity-30" />
                <h3 className="text-base font-semibold text-foreground">No item selected</h3>
                <p className="text-sm mt-1 max-w-sm">
                    Select an item from the collection list to view its details or properties.
                </p>
            </div>
        );
    }

    return isEditing ? (
        <ItemDetailEdit onSaveSuccess={handleSaveSuccess} />
    ) : (
        <ItemDetailView justSaved={justSaved} />
    );
}

export default ItemDetailPage;
