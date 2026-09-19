/**
 * ItemDetailEdit — In-place form editor component for an item.
 *
 * Renders:
 *  - Header bar with back button (with unsaved changes protection), breadcrumbs,
 *    validation warnings, cancel, save actions with shortcuts, and delete.
 *  - Interactive CoverUpload (upload, crop, change, delete).
 *  - Title input with autofocus and validation.
 *  - Full list of custom attributes rendered via DynamicField.
 *  - Right-hand metadata sidebar, reverse relations, and dynamic validation error checklist.
 *  - Keyboard shortcuts: Ctrl+S / Cmd+S to save, Escape to cancel.
 *  - Dialogs: UnsavedChangesDialog and DeleteItemDialog.
 *
 * UX notes:
 *  - Validation errors are clickable: selecting one in the sidebar checklist (or the header
 *    badge) scrolls to and briefly highlights the offending field, and shows an inline
 *    message right next to it — instead of only surfacing errors far away in a list.
 *  - The whole form is locked (via a disabled <fieldset>) while a save is in flight, so
 *    edits can't race the in-flight request.
 *  - Disabled controls still explain themselves on hover/focus (e.g. why Save is disabled)
 *    since a disabled button alone gives no feedback.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    Calendar,
    Check,
    Copy,
    FileText,
    Hash,
    Loader2,
    Save,
    Trash2,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { useItem } from "@/core/context/ItemContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { DynamicField } from "@/components/Item/DynamicField";
import { DeleteItemDialog } from "@/components/Item/DeleteItemDialog";
import { UnsavedChangesDialog } from "@/components/Item/UnsavedChangesDialog";
import { CoverUpload } from "@/components/Item/CoverUpload";
import { BackReferences } from "@/components/Item/BackReferences";
import * as itemService from "@/core/api/itemService";
import * as assetService from "@/core/api/assetService";
import { resolveAssetUrlSync } from "@/core/utils/assetResolver";
import type { Asset } from "@/core/types/common";
import { cn } from "@/lib/utils";

interface ItemDetailEditProps {
    /** Callback invoked after changes are successfully saved to SQLite. */
    onSaveSuccess?: () => void;
    className?: string;
}

/** A single validation problem, tied to the field that caused it so the UI can jump to it. */
interface ValidationError {
    /** "title" or an attribute key — used to build the field's DOM id for scroll/highlight. */
    key: string;
    message: string;
}

/** Shared highlight style applied to a field when jumped to from the error checklist. */
const FIELD_HIGHLIGHT = "ring-2 ring-destructive/60 ring-offset-2 ring-offset-background";

function formatDate(timestamp: number): string {
    return new Date(timestamp * 1000).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function ItemDetailEdit({ onSaveSuccess, className }: ItemDetailEditProps) {
    const { attributes, selectedCollection } = useCollections();
    const {
        selectedItem,
        clearItem,
        setSelectedItem,
        setIsEditing,
        goBackItem,
    } = useItem();

    const [title, setTitle] = useState("");
    const [properties, setProperties] = useState<Record<string, any>>({});
    const [originalTitle, setOriginalTitle] = useState("");
    const [originalProperties, setOriginalProperties] = useState<Record<string, any>>({});

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false);
    const [pendingAction, setPendingAction] = useState<"back" | "cancel" | null>(null);
    const [copiedId, setCopiedId] = useState(false);
    const [cover, setCover] = useState<Asset | null>(null);
    const [highlightField, setHighlightField] = useState<string | null>(null);

    const titleInputRef = useRef<HTMLInputElement>(null);

    // Initialize item data into local draft state
    useEffect(() => {
        if (selectedItem) {
            setTitle(selectedItem.title);
            setOriginalTitle(selectedItem.title);
            setCover(null);

            let propsObj: Record<string, any> = {};
            if (selectedItem.properties) {
                try {
                    propsObj = JSON.parse(selectedItem.properties);
                } catch (e) {
                    console.error("Failed to parse item properties:", e);
                }
            }
            setProperties(propsObj);
            setOriginalProperties(propsObj);
            setError(null);

            // Load cover image
            assetService
                .getItemCover(selectedItem.id)
                .then((asset) => setCover(asset))
                .catch((err) => console.error("Failed to load cover:", err));
        }
    }, [selectedItem]);

    const handleCoverChange = useCallback((newCover: Asset | null) => {
        setCover(newCover);
    }, []);

    // Detect if there are unsaved changes
    const hasChanges =
        title !== originalTitle ||
        JSON.stringify(properties) !== JSON.stringify(originalProperties);

    // Validate required fields — each error is tied to a field key so the UI can jump to it
    const validationErrors: ValidationError[] = [];
    if (!title.trim()) {
        validationErrors.push({ key: "title", message: "Item title is required" });
    }
    attributes.forEach((attr) => {
        if (attr.required === 1) {
            const val = properties[attr.key];
            if (
                val === undefined ||
                val === null ||
                val === "" ||
                (Array.isArray(val) && val.length === 0)
            ) {
                validationErrors.push({ key: attr.key, message: `Field "${attr.name}" is required` });
            }
        }
    });
    const requiredMissingKeys = new Set(
        validationErrors.filter((e) => e.key !== "title").map((e) => e.key),
    );

    const isSaveDisabled = validationErrors.length > 0 || !hasChanges || saving;

    // Scroll to and briefly highlight a field referenced from the error checklist
    const scrollToField = useCallback((key: string) => {
        if (key === "title") {
            titleInputRef.current?.focus();
            titleInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
            document
                .getElementById(`field-${key}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        setHighlightField(key);
        window.setTimeout(() => {
            setHighlightField((current) => (current === key ? null : current));
        }, 1600);
    }, []);

    // Handle field updates
    const handleFieldChange = (key: string, value: any) => {
        setProperties((prev) => ({
            ...prev,
            [key]: value,
        }));
    };

    // Save item changes and return to View Mode
    const handleSave = useCallback(async () => {
        if (!selectedItem || isSaveDisabled) return;

        setSaving(true);
        setError(null);

        try {
            const updated = await itemService.updateItem(selectedItem.id, {
                title: title.trim(),
                properties,
            });

            // Update local original copy and context
            setOriginalTitle(updated.title);
            setOriginalProperties(properties);
            setSelectedItem(updated);

            onSaveSuccess?.();
            setIsEditing(false);
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Failed to save item changes";
            setError(message);
        } finally {
            setSaving(false);
        }
    }, [selectedItem, isSaveDisabled, title, properties, setSelectedItem, onSaveSuccess, setIsEditing]);

    // Save and exit (called from unsaved changes dialog)
    const handleSaveAndExit = useCallback(async () => {
        if (!selectedItem || isSaveDisabled) return;

        setSaving(true);
        setError(null);

        try {
            const updated = await itemService.updateItem(selectedItem.id, {
                title: title.trim(),
                properties,
            });

            setSelectedItem(updated);
            setUnsavedDialogOpen(false);
            onSaveSuccess?.();

            if (pendingAction === "back") {
                goBackItem();
            } else {
                setIsEditing(false);
            }
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Failed to save item changes";
            setError(message);
        } finally {
            setSaving(false);
        }
    }, [
        selectedItem,
        isSaveDisabled,
        title,
        properties,
        setSelectedItem,
        onSaveSuccess,
        pendingAction,
        goBackItem,
        setIsEditing,
    ]);

    // Cancel edit mode
    const handleCancelEdit = useCallback(() => {
        if (hasChanges) {
            setPendingAction("cancel");
            setUnsavedDialogOpen(true);
        } else {
            setIsEditing(false);
        }
    }, [hasChanges, setIsEditing]);

    // Guard against navigating away with unsaved changes
    const handleBackClick = useCallback(() => {
        if (hasChanges) {
            setPendingAction("back");
            setUnsavedDialogOpen(true);
        } else {
            goBackItem();
        }
    }, [hasChanges, goBackItem]);

    // Discard changes dialog handler
    const handleDiscardChanges = useCallback(() => {
        setTitle(originalTitle);
        setProperties(originalProperties);
        setError(null);
        setUnsavedDialogOpen(false);
        if (pendingAction === "back") {
            goBackItem();
        } else {
            setIsEditing(false);
        }
    }, [originalTitle, originalProperties, pendingAction, goBackItem, setIsEditing]);

    const handleCopyId = useCallback(() => {
        if (!selectedItem) return;
        navigator.clipboard.writeText(selectedItem.id.toString());
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 2000);
    }, [selectedItem]);

    // Keyboard shortcuts: Ctrl+S / Cmd+S to save, Escape to cancel
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (unsavedDialogOpen || deleteOpen) return;

            const isModifier = e.metaKey || e.ctrlKey;
            if (isModifier && e.key.toLowerCase() === "s") {
                e.preventDefault();
                if (!isSaveDisabled) {
                    handleSave();
                }
            } else if (e.key === "Escape") {
                e.preventDefault();
                handleCancelEdit();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [unsavedDialogOpen, deleteOpen, isSaveDisabled, handleSave, handleCancelEdit]);

    const isMac =
        typeof navigator !== "undefined" &&
        /Mac|iPod|iPhone|iPad/.test(navigator.userAgent);
    const shortcutLabel = isMac ? "⌘S" : "Ctrl+S";

    const saveTooltip = saving
        ? "Saving changes…"
        : validationErrors.length > 0
          ? "Fix required fields before saving"
          : !hasChanges
            ? "No changes to save"
            : `Save (${shortcutLabel})`;

    if (!selectedItem || !selectedCollection) {
        return null;
    }

    return (
        <div className={cn("flex h-full flex-col animate-fade-in-up", className)}>
            {/* Top Bar: Navigation, Breadcrumb, and Edit Actions */}
            <div className="flex items-center justify-between pb-4 border-b mb-6 shrink-0">
                <div className="flex items-center gap-3">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={handleBackClick}
                                disabled={saving}
                                aria-label="Go back"
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <ArrowLeft className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Back</TooltipContent>
                    </Tooltip>

                    <div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{selectedCollection.icon || "📁"}</span>
                            <span>{selectedCollection.name}</span>
                            <span className="opacity-50">/</span>
                            <span className="font-medium text-foreground">Editing Item</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {validationErrors.length > 0 && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    onClick={() => scrollToField(validationErrors[0].key)}
                                    className="rounded-full"
                                >
                                    <Badge
                                        variant="outline"
                                        className="gap-1 cursor-pointer border-destructive/30 text-[11px] font-medium text-destructive transition-colors hover:bg-destructive/10"
                                    >
                                        <AlertCircle className="size-3" />
                                        {validationErrors.length === 1
                                            ? "1 required field missing"
                                            : `${validationErrors.length} required fields missing`}
                                    </Badge>
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Click to jump to the first issue</TooltipContent>
                        </Tooltip>
                    )}

                    <Tooltip>
                        <TooltipTrigger asChild>
                            {/* Wrapped in a span: a disabled <button> swallows pointer events,
                                which would otherwise prevent the tooltip from ever showing. */}
                            <span tabIndex={0} className="inline-block rounded-md">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleCancelEdit}
                                    disabled={saving}
                                >
                                    Cancel
                                </Button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Discard changes (Esc)</TooltipContent>
                    </Tooltip>

                    <div className="relative">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span tabIndex={0} className="inline-block rounded-md">
                                    <Button
                                        size="sm"
                                        onClick={handleSave}
                                        disabled={isSaveDisabled}
                                        className="gap-1.5 min-w-[90px]"
                                    >
                                        {saving ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : (
                                            <Save className="size-4" />
                                        )}
                                        {saving ? "Saving..." : "Save"}
                                    </Button>
                                </span>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">{saveTooltip}</TooltipContent>
                        </Tooltip>
                        {hasChanges && !saving && (
                            <span className="absolute -right-1 -top-1 size-2 rounded-full bg-amber-500 animate-pulse" />
                        )}
                    </div>

                    <div className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:bg-destructive/10"
                                onClick={() => setDeleteOpen(true)}
                                disabled={saving}
                                aria-label="Delete item"
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Delete item</TooltipContent>
                    </Tooltip>
                </div>
            </div>

            {/* Error display */}
            {error && (
                <div className="mb-4 flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Main Content Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
                {/* Left Panel: Cover Upload, Title Input & Dynamic Fields (scrollable) */}
                <div className="lg:col-span-2 overflow-y-auto pr-2">
                    {/* Locking the fieldset freezes every native form control inside it while
                        saving, so edits can't race the in-flight request. */}
                    <fieldset disabled={saving} className="contents">
                        <div className={cn("space-y-6 transition-opacity duration-200", saving && "opacity-60")}>
                            <CoverUpload
                                cover={cover}
                                itemId={selectedItem.id}
                                onCoverChange={handleCoverChange}
                                resolveAssetUrl={resolveAssetUrlSync}
                                readOnly={false}
                            />

                            {/* Item Title Input */}
                            <div
                                className={cn(
                                    "space-y-1 rounded-md transition-shadow duration-500",
                                    highlightField === "title" && FIELD_HIGHLIGHT,
                                )}
                            >
                                <label
                                    htmlFor="item-title-input"
                                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                                >
                                    Item Title
                                </label>
                                <Input
                                    id="item-title-input"
                                    ref={titleInputRef}
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    className={cn(
                                        "text-2xl font-bold bg-transparent border-0 border-b focus:ring-0 rounded-none px-0 pb-1.5 h-auto transition-colors placeholder:text-muted-foreground/50",
                                        !title.trim()
                                            ? "border-destructive/60 focus:border-destructive"
                                            : "border-transparent hover:border-border focus:border-primary",
                                    )}
                                    placeholder="Enter item title..."
                                    autoFocus
                                />
                                {!title.trim() && (
                                    <p className="flex items-center gap-1 text-[11px] font-medium text-destructive">
                                        <AlertCircle className="size-3" />
                                        Title is required
                                    </p>
                                )}
                            </div>

                            <Separator className="my-6" />

                            {/* Custom Fields List */}
                            <div className="space-y-5 pb-8">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                        Custom Fields
                                    </h2>
                                    {attributes.length > 0 && (
                                        <span className="text-[11px] text-muted-foreground">
                                            {attributes.length} field{attributes.length === 1 ? "" : "s"}
                                        </span>
                                    )}
                                </div>

                                {attributes.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center p-8 rounded-lg border border-dashed text-center bg-muted/10">
                                        <FileText className="size-8 text-muted-foreground opacity-50 mb-2" />
                                        <h3 className="font-semibold text-sm">No custom fields defined</h3>
                                        <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                                            Manage this collection's schema to add properties like ratings, links, or dates.
                                        </p>
                                    </div>
                                ) : (
                                    attributes.map((attr) => (
                                        <div
                                            key={attr.id}
                                            id={`field-${attr.key}`}
                                            className={cn(
                                                "scroll-mt-4 space-y-1 rounded-md transition-shadow duration-500",
                                                highlightField === attr.key && FIELD_HIGHLIGHT,
                                            )}
                                        >
                                            <DynamicField
                                                attribute={attr}
                                                value={properties[attr.key]}
                                                onChange={(val) => handleFieldChange(attr.key, val)}
                                            />
                                            {requiredMissingKeys.has(attr.key) && (
                                                <p className="flex items-center gap-1 text-[11px] font-medium text-destructive">
                                                    <AlertCircle className="size-3" />
                                                    This field is required
                                                </p>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </fieldset>
                </div>

                {/* Right Panel: Metadata, Validation Summary & Back-References */}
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

                            {/* Informational validation summary in Edit Mode — each issue jumps to its field */}
                            {validationErrors.length > 0 && (
                                <div className="pt-2">
                                    <div className="p-3 text-[11px] bg-destructive/10 border border-destructive/20 text-destructive rounded-lg space-y-1 animate-in fade-in zoom-in-95 duration-150">
                                        <p className="flex items-center gap-1 font-bold uppercase tracking-wider">
                                            <AlertCircle className="size-3" />
                                            Required Actions
                                        </p>
                                        <ul className="space-y-0.5">
                                            {validationErrors.map((err) => (
                                                <li key={err.key}>
                                                    <button
                                                        type="button"
                                                        onClick={() => scrollToField(err.key)}
                                                        className="flex w-full items-center gap-1.5 rounded py-0.5 text-left underline decoration-destructive/30 underline-offset-2 transition-colors hover:text-destructive hover:decoration-destructive"
                                                    >
                                                        <span className="size-1 shrink-0 rounded-full bg-destructive/60" />
                                                        {err.message}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            )}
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

            {/* Unsaved Changes Confirmation Dialog */}
            <UnsavedChangesDialog
                open={unsavedDialogOpen}
                onOpenChange={setUnsavedDialogOpen}
                onDiscard={handleDiscardChanges}
                onSaveAndExit={handleSaveAndExit}
                saving={saving}
                saveDisabled={isSaveDisabled}
            />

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