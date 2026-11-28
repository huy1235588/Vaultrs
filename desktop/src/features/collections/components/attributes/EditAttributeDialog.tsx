/**
 * EditAttributeDialog — Right-side drawer for editing an existing custom field (attribute).
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
    AlertCircle,
    Asterisk,
    Loader2,
    Lock,
    Pencil,
    Save,
    Search,
    X,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CollectionIcon } from "../CollectionIcon";
import { OptionsTagInput } from "./OptionsTagInput";
import {
    getFieldTypeMeta,
    getSearchableDescription,
    isChoiceFieldType,
    isReferenceFieldType,
} from "./attributeFieldTypes";
import type { Attribute, FieldType } from "../../types";

interface EditAttributeDialogProps {
    attribute: Attribute;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdated?: () => void;
}

export function EditAttributeDialog({
    attribute,
    open,
    onOpenChange,
    onUpdated,
}: EditAttributeDialogProps) {
    const { editAttribute, collections } = useCollections();
    const formRef = useRef<HTMLFormElement>(null);

    const [name, setName] = useState("");
    const [options, setOptions] = useState<string[]>([]);
    const [optionDraft, setOptionDraft] = useState("");
    const [required, setRequired] = useState(false);
    const [searchable, setSearchable] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fieldType = attribute.field_type as FieldType;
    const isSelectOrMulti = isChoiceFieldType(fieldType);
    const isReference = isReferenceFieldType(fieldType);
    const typeMeta = getFieldTypeMeta(fieldType);
    const TypeIcon = typeMeta.icon;

    const targetCollectionId = (() => {
        if (!isReference || !attribute.options) return null;
        try {
            const parsed = JSON.parse(attribute.options);
            return parsed?.target_collection_id ?? null;
        } catch {
            return null;
        }
    })();

    const targetCollection = targetCollectionId
        ? collections.find((c) => c.id === targetCollectionId)
        : null;

    useEffect(() => {
        if (!attribute) return;
        setName(attribute.name);
        setRequired(attribute.required === 1);
        setSearchable(attribute.searchable === 1);
        setOptionDraft("");
        setError(null);

        if (attribute.options) {
            try {
                const parsed = JSON.parse(attribute.options);
                setOptions(
                    Array.isArray(parsed?.choices) ? parsed.choices : [],
                );
            } catch {
                setOptions([]);
            }
        } else {
            setOptions([]);
        }
    }, [attribute]);

    useEffect(() => {
        if (!open) return;
        function handleKeyDown(e: KeyboardEvent) {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                formRef.current?.requestSubmit();
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [open]);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (!name.trim() || submitting) return;

        setSubmitting(true);
        setError(null);

        try {
            let attributeOptions: Record<string, unknown> | undefined =
                undefined;

            if (isSelectOrMulti) {
                const rawChoices = [
                    ...options.map((o) => o.trim()).filter(Boolean),
                ];
                const pending = optionDraft.trim();
                if (pending) {
                    const pendingExists = rawChoices.some(
                        (o) => o.toLowerCase() === pending.toLowerCase(),
                    );
                    if (!pendingExists) {
                        rawChoices.push(pending);
                    }
                }

                if (rawChoices.length === 0) {
                    throw new Error(
                        "Please enter at least one option for this selection field.",
                    );
                }

                const uniqueSet = new Set<string>();
                for (const choice of rawChoices) {
                    const norm = choice.toLowerCase();
                    if (uniqueSet.has(norm)) {
                        throw new Error(
                            `Duplicate option "${choice}" — please make all options unique.`,
                        );
                    }
                    uniqueSet.add(norm);
                }

                attributeOptions = { choices: rawChoices };
            }

            await editAttribute(attribute.id, {
                name: name.trim(),
                options: attributeOptions,
                required,
                searchable,
            });

            onOpenChange(false);
            onUpdated?.();
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Failed to update custom field";
            setError(message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="right"
                showCloseButton={false}
                className="flex h-full w-full max-w-none flex-col gap-0 overflow-hidden border-l border-border bg-panel p-0 sm:inset-y-0 sm:right-0 sm:left-auto sm:w-[440px] sm:max-w-[60vw] lg:w-[480px] lg:min-w-[420px] lg:max-w-[500px]"
            >
                <form
                    ref={formRef}
                    onSubmit={handleSubmit}
                    className="flex h-full flex-col overflow-hidden"
                >
                    {/* ═══ Pinned Header ═══ */}
                    <SheetHeader className="shrink-0 border-b border-border/70 bg-panel px-6 py-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card text-primary">
                                    <Pencil className="size-4" />
                                </div>
                                <div className="space-y-0.5">
                                    <SheetTitle className="text-sm font-semibold text-foreground">
                                        Edit Custom Field
                                    </SheetTitle>
                                    <SheetDescription className="text-xs leading-snug text-muted-foreground">
                                        Modify custom field &ldquo;{attribute.name}&rdquo;.
                                    </SheetDescription>
                                </div>
                            </div>

                            <SheetClose asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close Edit Custom Field drawer"
                                    className="shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </Button>
                            </SheetClose>
                        </div>
                    </SheetHeader>

                    {/* ═══ Independently Scrollable Body ═══ */}
                    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                        {/* 1. Field Name + Inline Key Preview */}
                        <div className="space-y-2">
                            <Label htmlFor="edit-attr-name">
                                Field Name <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="edit-attr-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                autoFocus
                                className="w-full"
                            />
                            <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5 text-xs text-muted-foreground">
                                <div className="flex min-w-0 items-center gap-1.5">
                                    <span className="shrink-0 text-[11px]">Key:</span>
                                    <code className="truncate rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[11px] text-foreground/90">
                                        {attribute.key}
                                    </code>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground/70">
                                    <Lock className="size-3" />
                                    Immutable
                                </span>
                            </div>
                        </div>

                        {/* 2. Full-Width Field Type (Read-Only) */}
                        <div className="space-y-2">
                            <Label>Field Type</Label>
                            <div className="flex h-10 w-full items-center justify-between gap-2.5 rounded-lg border border-border/70 bg-card/40 px-3 py-2 text-sm">
                                <span className="flex min-w-0 items-center gap-2.5">
                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                        <TypeIcon className="size-3.5" />
                                    </span>
                                    <span className="truncate font-medium text-foreground">
                                        {typeMeta.label}
                                    </span>
                                    <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                                        · {typeMeta.description}
                                    </span>
                                </span>
                                <Lock className="size-3.5 shrink-0 text-muted-foreground/60" />
                            </div>
                        </div>

                        {/* 3. Framed Dynamic Type-Specific Settings */}
                        {isSelectOrMulti && (
                            <section className="space-y-3 rounded-xl border border-border/70 bg-card/60 p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                        Options <span className="text-destructive">*</span>
                                    </h3>
                                    <span className="rounded-md border border-border/70 bg-input-surface px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                                        {options.length}{" "}
                                        {options.length === 1 ? "option" : "options"}
                                    </span>
                                </div>

                                <OptionsTagInput
                                    id="edit-attr-options"
                                    options={options}
                                    draft={optionDraft}
                                    onOptionsChange={setOptions}
                                    onDraftChange={setOptionDraft}
                                />

                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                    Press Enter to add rows continuously. Drag handles to reorder or click any option to edit in place.
                                </p>
                            </section>
                        )}

                        {isReference && (
                            <section className="space-y-3 rounded-xl border border-border/70 bg-card/60 p-4">
                                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                    Reference Settings
                                </h3>

                                <div className="space-y-2">
                                    <Label>Target Collection</Label>
                                    <div className="flex min-h-13 w-full items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-sm">
                                        {targetCollection ? (
                                            <span className="flex min-w-0 items-center gap-3">
                                                <CollectionIcon
                                                    icon={targetCollection.icon}
                                                    coverPath={targetCollection.cover_path}
                                                    coverPositionX={
                                                        targetCollection.cover_position_x
                                                    }
                                                    coverPositionY={
                                                        targetCollection.cover_position_y
                                                    }
                                                    coverZoom={targetCollection.cover_zoom}
                                                    iconPositionX={
                                                        targetCollection.icon_position_x
                                                    }
                                                    iconPositionY={
                                                        targetCollection.icon_position_y
                                                    }
                                                    coverGradient={
                                                        targetCollection.cover_gradient
                                                    }
                                                    fallbackSeed={targetCollection.name}
                                                    size="lg"
                                                    className="size-10 rounded-lg ring-1 ring-border/70 shadow-2xs"
                                                    emojiClassName="text-lg"
                                                />
                                                <span className="flex min-w-0 flex-col">
                                                    <span className="truncate font-semibold text-foreground">
                                                        {targetCollection.name}
                                                    </span>
                                                    <span className="truncate text-[11px] text-muted-foreground">
                                                        {typeof targetCollection.item_count ===
                                                        "number"
                                                            ? `${targetCollection.item_count} ${targetCollection.item_count === 1 ? "item" : "items"}`
                                                            : `/${targetCollection.slug}`}
                                                    </span>
                                                </span>
                                            </span>
                                        ) : (
                                            <span className="truncate text-muted-foreground">
                                                Collection #{targetCollectionId ?? "unknown"}
                                            </span>
                                        )}
                                        <Lock className="size-3.5 shrink-0 text-muted-foreground/60" />
                                    </div>
                                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                                        Target collection cannot be changed after creation.
                                    </p>
                                </div>
                            </section>
                        )}

                        {/* 4. Field Behavior */}
                        <section className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card/40">
                            <div className="flex items-center gap-3 p-3.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground">
                                    <Asterisk className="size-4" />
                                </div>
                                <div className="flex-1 space-y-0.5">
                                    <Label
                                        htmlFor="edit-attr-required"
                                        className="cursor-pointer text-xs font-medium text-foreground"
                                    >
                                        Required field
                                    </Label>
                                    <p className="text-[11px] leading-snug text-muted-foreground">
                                        Items must provide a value for this field.
                                    </p>
                                </div>
                                <Switch
                                    id="edit-attr-required"
                                    checked={required}
                                    onCheckedChange={setRequired}
                                />
                            </div>

                            <div className="flex items-center gap-3 p-3.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground">
                                    <Search className="size-4" />
                                </div>
                                <div className="flex-1 space-y-0.5">
                                    <Label
                                        htmlFor="edit-attr-searchable"
                                        className="cursor-pointer text-xs font-medium text-foreground"
                                    >
                                        Searchable
                                    </Label>
                                    <p className="text-[11px] leading-snug text-muted-foreground">
                                        {getSearchableDescription(fieldType)}
                                    </p>
                                </div>
                                <Switch
                                    id="edit-attr-searchable"
                                    checked={searchable}
                                    onCheckedChange={setSearchable}
                                />
                            </div>
                        </section>

                        {error && (
                            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5">
                                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                                <p className="text-xs leading-relaxed text-destructive">
                                    {error}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* ═══ Pinned Footer ═══ */}
                    <SheetFooter className="shrink-0 border-t border-border/70 bg-panel px-6 py-4">
                        <div className="flex w-full items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onOpenChange(false)}
                                disabled={submitting}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={!name.trim() || submitting}
                                title="Save Changes (⌘/Ctrl + Enter)"
                            >
                                {submitting ? (
                                    <span className="flex items-center gap-2">
                                        <Loader2 className="size-3.5 animate-spin" />
                                        Saving…
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-1.5">
                                        <Save className="size-3.5" />
                                        Save Changes
                                    </span>
                                )}
                            </Button>
                        </div>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
