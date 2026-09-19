/**
 * ItemDetailView — Read-only presentation component for an item's details.
 *
 * Renders:
 *  - Header bar with back button (with navigation history tooltip), breadcrumbs,
 *    save confirmation badge, keyboard shortcut hints, edit and delete actions.
 *  - Cover banner (read-only; cleanly hidden if item has no cover).
 *  - Prominent item title (h1) with selectable text.
 *  - Filtered list of custom fields showing only filled attributes with FieldViewer.
 *  - Empty state with quick "Add properties" button when no fields are filled.
 *  - Right-hand metadata sidebar (Collection, Item ID with copy, Created/Updated dates)
 *    and reverse relations (BackReferences).
 */
import { useCallback, useEffect, useState } from "react";
import {
    ArrowLeft,
    Calendar,
    Check,
    Copy,
    FileText,
    Hash,
    Pencil,
    Trash2,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { FieldViewer, hasFieldValue } from "@/components/Item/FieldViewer";
import { DeleteItemDialog } from "@/components/Item/DeleteItemDialog";
import { CoverUpload } from "@/components/Item/CoverUpload";
import { BackReferences } from "@/components/Item/BackReferences";
import * as assetService from "@/core/api/assetService";
import { resolveAssetUrlSync } from "@/core/utils/assetResolver";
import type { Asset } from "@/core/types/common";
import { cn } from "@/lib/utils";

interface ItemDetailViewProps {
    /** True if the item was just saved in edit mode, triggering a temporary green badge. */
    justSaved?: boolean;
    className?: string;
}

function formatDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function ItemDetailView({ justSaved = false, className }: ItemDetailViewProps) {
    const { attributes, selectedCollection } = useCollections();
    const {
        selectedItem,
        clearItem,
        setIsEditing,
        goBackItem,
        canGoBackItem,
        navHistory,
    } = useItem();

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [copiedId, setCopiedId] = useState(false);
    const [cover, setCover] = useState<Asset | null>(null);

    // Load cover image
    useEffect(() => {
        if (selectedItem) {
            setCover(null);
            assetService
                .getItemCover(selectedItem.id)
                .then((asset) => setCover(asset))
                .catch((err) => console.error("Failed to load cover:", err));
        }
    }, [selectedItem]);

    // Parse item properties
    let properties: Record<string, any> = {};
    if (selectedItem?.properties) {
        try {
            properties = JSON.parse(selectedItem.properties);
        } catch (e) {
            console.error("Failed to parse item properties:", e);
        }
    }

    const filledAttributes = attributes.filter((attr) =>
        hasFieldValue(properties[attr.key]),
    );

    const handleCopyId = useCallback(() => {
        if (!selectedItem) return;
        navigator.clipboard.writeText(selectedItem.id.toString());
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 2000);
    }, [selectedItem]);

    const handleStartEdit = useCallback(() => {
        setIsEditing(true);
    }, [setIsEditing]);

    // Keyboard shortcut: Ctrl+E / Cmd+E to start editing
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Don't trigger if user is typing in an input/textarea elsewhere
            if (
                e.target instanceof HTMLInputElement ||
                e.target instanceof HTMLTextAreaElement
            ) {
                return;
            }

            const isModifier = e.metaKey || e.ctrlKey;
            if (isModifier && e.key.toLowerCase() === "e") {
                e.preventDefault();
                handleStartEdit();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [handleStartEdit]);

    const isMac =
        typeof navigator !== "undefined" &&
        /Mac|iPod|iPhone|iPad/.test(navigator.userAgent);

    if (!selectedItem || !selectedCollection) {
        return null;
    }

    // Previous item info for back tooltip
    const prevItemTitle =
        navHistory.length > 0 ? navHistory[navHistory.length - 1].title : null;

    return (
        <div className={cn("flex h-full flex-col animate-fade-in-up", className)}>
            {/* Top Bar: Navigation, Breadcrumb, and Actions */}
            <div className="flex items-center justify-between pb-4 border-b mb-6 shrink-0">
                <div className="flex items-center gap-3">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => goBackItem()}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <ArrowLeft className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                            {canGoBackItem && prevItemTitle
                                ? `Back to "${prevItemTitle}"`
                                : "Back to items list"}
                        </TooltipContent>
                    </Tooltip>

                    <div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{selectedCollection.icon || "📁"}</span>
                            <span>{selectedCollection.name}</span>
                            <span className="opacity-50">/</span>
                            <span className="font-medium text-foreground">Item Detail</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {justSaved && (
                        <span className="flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs text-green-400 font-medium animate-scale-in">
                            <Check className="size-3.5" />
                            Saved
                        </span>
                    )}

                    <span className="mr-1 hidden items-center gap-0.5 rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                        {isMac ? "⌘E" : "Ctrl+E"}
                    </span>

                    <Button
                        size="sm"
                        onClick={handleStartEdit}
                        className="gap-1.5 min-w-[80px]"
                    >
                        <Pencil className="size-3.5" />
                        Edit
                    </Button>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:bg-destructive/10"
                                onClick={() => setDeleteOpen(true)}
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Delete item</TooltipContent>
                    </Tooltip>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
                {/* Left Panel: Cover, Title & Attributes (scrollable) */}
                <div className="lg:col-span-2 overflow-y-auto pr-2 space-y-6">
                    {/* Read-only Cover Banner (hidden automatically if no cover) */}
                    <CoverUpload
                        cover={cover}
                        itemId={selectedItem.id}
                        onCoverChange={() => {}}
                        resolveAssetUrl={resolveAssetUrlSync}
                        readOnly={true}
                    />

                    {/* Item Title */}
                    <div className="space-y-1">
                        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-foreground select-text break-words">
                            {selectedItem.title}
                        </h1>
                    </div>

                    <Separator className="my-6" />

                    {/* Properties List */}
                    <div className="space-y-6 pb-8">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                Properties
                            </h2>
                            {attributes.length > 0 && (
                                <span className="text-[11px] text-muted-foreground">
                                    {filledAttributes.length} of {attributes.length} field{attributes.length === 1 ? "" : "s"}
                                </span>
                            )}
                        </div>

                        {filledAttributes.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-8 rounded-lg border border-dashed text-center bg-muted/10">
                                <FileText className="size-8 text-muted-foreground opacity-50 mb-2" />
                                <h3 className="font-semibold text-sm">No properties set</h3>
                                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                                    This item doesn't have any custom properties filled yet.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleStartEdit}
                                    className="mt-4 gap-1.5 text-xs"
                                >
                                    <Pencil className="size-3.5" />
                                    Add properties
                                </Button>
                            </div>
                        ) : (
                            filledAttributes.map((attr) => (
                                <FieldViewer
                                    key={attr.id}
                                    attribute={attr}
                                    value={properties[attr.key]}
                                    itemId={selectedItem.id}
                                />
                            ))
                        )}
                    </div>
                </div>

                {/* Right Panel: Metadata & Back-References (sidebar-style) */}
                <div className="lg:col-span-1 space-y-4">
                    <Card className="shadow-sm gradient-border overflow-hidden">
                        <CardContent className="p-5 space-y-4">
                            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                <FileText className="size-4 text-primary" />
                                Details
                            </h3>
                            <Separator />

                            <div className="space-y-3.5 text-xs">
                                {/* Collection Info */}
                                <div className="flex justify-between items-center py-0.5">
                                    <span className="text-muted-foreground font-medium">Collection</span>
                                    <Badge variant="secondary" className="gap-1">
                                        <span>{selectedCollection.icon || "📁"}</span>
                                        <span>{selectedCollection.name}</span>
                                    </Badge>
                                </div>

                                {/* Item ID */}
                                <div className="flex justify-between items-center py-0.5">
                                    <span className="text-muted-foreground font-medium">Item ID</span>
                                    <button
                                        type="button"
                                        onClick={handleCopyId}
                                        title="Copy item ID"
                                        className="group flex items-center gap-1 rounded font-mono text-muted-foreground transition-colors hover:text-foreground"
                                    >
                                        <Hash className="size-3" />
                                        {selectedItem.id}
                                        {copiedId ? (
                                            <Check className="size-3 text-green-500" />
                                        ) : (
                                            <Copy className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                                        )}
                                    </button>
                                </div>

                                {/* Created Date */}
                                <div className="space-y-1 pt-1">
                                    <span className="text-muted-foreground font-medium flex items-center gap-1">
                                        <Calendar className="size-3 text-muted-foreground/75" />
                                        Created
                                    </span>
                                    <div className="pl-4 font-medium text-foreground">
                                        {formatDate(selectedItem.created_at)}
                                    </div>
                                </div>

                                {/* Updated Date */}
                                <div className="space-y-1 pt-1">
                                    <span className="text-muted-foreground font-medium flex items-center gap-1">
                                        <Calendar className="size-3 text-muted-foreground/75" />
                                        Last Updated
                                    </span>
                                    <div className="pl-4 font-medium text-foreground">
                                        {formatDate(selectedItem.updated_at)}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Back-References Panel */}
                    <Card className="shadow-sm overflow-hidden">
                        <CardContent className="p-5">
                            <BackReferences itemId={selectedItem.id} />
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Delete Item Dialog */}
            <DeleteItemDialog
                itemId={selectedItem.id}
                itemTitle={selectedItem.title}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                onDeleted={() => {
                    clearItem();
                }}
            />
        </div>
    );
}
