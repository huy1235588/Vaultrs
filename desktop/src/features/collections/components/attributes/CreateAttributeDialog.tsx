/**
 * CreateAttributeDialog — Right-side drawer for creating custom fields (attributes) in a collection.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
    AlertCircle,
    Asterisk,
    Check,
    CheckCircle2,
    Loader2,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    SlidersHorizontal,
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FieldTypeSelect } from "./FieldTypeSelect";
import { TargetCollectionSelect } from "./TargetCollectionSelect";
import { OptionsTagInput } from "./OptionsTagInput";
import {
    getSearchableDescription,
    isChoiceFieldType,
    isDefaultSearchableFieldType,
    isReferenceFieldType,
} from "./attributeFieldTypes";
import type { FieldType } from "../../types";

interface CreateAttributeDialogProps {
    collectionId: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCreated?: () => void;
}

function slugifyFieldKey(value: string): string {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s_-]/g, "")
        .trim()
        .replace(/[\s_-]+/g, "_");
}

export function CreateAttributeDialog({
    collectionId,
    open,
    onOpenChange,
    onCreated,
}: CreateAttributeDialogProps) {
    const { addAttribute, collections } = useCollections();
    const formRef = useRef<HTMLFormElement>(null);
    const scrollBodyRef = useRef<HTMLDivElement>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const keyInputRef = useRef<HTMLInputElement>(null);

    const [name, setName] = useState("");
    const [key, setKey] = useState("");
    const [keyEditedManually, setKeyEditedManually] = useState(false);
    const [isEditingKey, setIsEditingKey] = useState(false);
    const [fieldType, setFieldType] = useState<FieldType>("text");
    const [options, setOptions] = useState<string[]>([]);
    const [optionDraft, setOptionDraft] = useState("");
    const [required, setRequired] = useState(false);
    const [searchable, setSearchable] = useState(true);
    const [targetCollectionId, setTargetCollectionId] = useState<number | null>(
        null,
    );
    const [addAnother, setAddAnother] = useState(false);
    const [lastCreatedName, setLastCreatedName] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isChoiceType = isChoiceFieldType(fieldType);
    const isReferenceType = isReferenceFieldType(fieldType);
    const isTextSearchRecommended = isDefaultSearchableFieldType(fieldType);

    const referenceableCollections = useMemo(
        () => collections.filter((c) => c.id !== collectionId),
        [collections, collectionId],
    );

    useEffect(() => {
        if (keyEditedManually) return;
        setKey(slugifyFieldKey(name));
    }, [name, keyEditedManually]);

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

    function resetFormFields(keepAddAnother = false) {
        setName("");
        setKey("");
        setKeyEditedManually(false);
        setIsEditingKey(false);
        setFieldType("text");
        setOptions([]);
        setOptionDraft("");
        setRequired(false);
        setSearchable(true);
        setTargetCollectionId(null);
        setError(null);
        if (!keepAddAnother) {
            setAddAnother(false);
            setLastCreatedName(null);
        }
    }

    function handleFieldTypeChange(nextType: FieldType) {
        setFieldType(nextType);
        setSearchable(isDefaultSearchableFieldType(nextType));
        setError(null);
    }

    function handleStartKeyEdit() {
        setIsEditingKey(true);
        requestAnimationFrame(() => {
            keyInputRef.current?.focus();
            keyInputRef.current?.select();
        });
    }

    function handleResetKeyToAuto() {
        setKeyEditedManually(false);
        setKey(slugifyFieldKey(name));
        setIsEditingKey(false);
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const trimmedName = name.trim();
        const trimmedKey = key.trim();
        if (!trimmedName || !trimmedKey || submitting) return;

        setSubmitting(true);
        setError(null);

        try {
            let attributeOptions: Record<string, unknown> | undefined =
                undefined;

            if (isChoiceType) {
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
                        "Please add at least one option for this selection field.",
                    );
                }

                // Check for duplicates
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
            } else if (isReferenceType) {
                if (!targetCollectionId) {
                    throw new Error(
                        "Please select a target collection for this reference field.",
                    );
                }
                attributeOptions = { target_collection_id: targetCollectionId };
            }

            await addAttribute({
                collection_id: collectionId,
                name: trimmedName,
                key: trimmedKey,
                field_type: fieldType,
                options: attributeOptions,
                required,
                searchable,
            });

            onCreated?.();

            if (addAnother) {
                setLastCreatedName(trimmedName);
                resetFormFields(true);
                requestAnimationFrame(() => {
                    scrollBodyRef.current?.scrollTo({
                        top: 0,
                        behavior: "smooth",
                    });
                    nameInputRef.current?.focus();
                });
            } else {
                resetFormFields(false);
                onOpenChange(false);
            }
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Failed to create custom field";
            setError(message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(v) => {
                if (!v) resetFormFields(false);
                onOpenChange(v);
            }}
        >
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
                                    <SlidersHorizontal className="size-4" />
                                </div>
                                <div className="space-y-0.5">
                                    <SheetTitle className="text-sm font-semibold text-foreground">
                                        Add Custom Field
                                    </SheetTitle>
                                    <SheetDescription className="text-xs leading-snug text-muted-foreground">
                                        Create a new custom property for items in this collection.
                                    </SheetDescription>
                                </div>
                            </div>

                            <SheetClose asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close Add Custom Field drawer"
                                    className="shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </Button>
                            </SheetClose>
                        </div>
                    </SheetHeader>

                    {/* ═══ Independently Scrollable Body ═══ */}
                    <div
                        ref={scrollBodyRef}
                        className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
                    >
                        {lastCreatedName && (
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                                <span className="flex min-w-0 items-center gap-2">
                                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" />
                                    <span className="truncate">
                                        Created{" "}
                                        <strong className="font-semibold text-foreground">
                                            &ldquo;{lastCreatedName}&rdquo;
                                        </strong>
                                        . Ready for next field.
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setLastCreatedName(null)}
                                    className="cursor-pointer rounded p-0.5 text-emerald-300/70 hover:text-foreground"
                                    aria-label="Dismiss notification"
                                >
                                    <X className="size-3" />
                                </button>
                            </div>
                        )}

                        {/* 1. Field Name + Inline Database Key Preview */}
                        <div className="space-y-2">
                            <Label htmlFor="attr-name">
                                Field Name <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                ref={nameInputRef}
                                id="attr-name"
                                placeholder="e.g. Release Date"
                                value={name}
                                onChange={(e) => {
                                    if (lastCreatedName) setLastCreatedName(null);
                                    setName(e.target.value);
                                }}
                                required
                                autoFocus
                                className="w-full"
                            />

                            {/* Compact Inline Database Key Preview / Editor */}
                            {!isEditingKey ? (
                                <div className="flex items-center justify-between gap-2 rounded-md px-0.5 pt-0.5 text-xs text-muted-foreground">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        <span className="shrink-0 text-[11px]">Key:</span>
                                        <code className="truncate rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[11px] text-foreground/90">
                                            {key || "auto_generated"}
                                        </code>
                                        {keyEditedManually && (
                                            <span className="shrink-0 text-[10px] text-primary/90">
                                                custom
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                        {keyEditedManually && (
                                            <button
                                                type="button"
                                                onClick={handleResetKeyToAuto}
                                                title="Reset key to auto-generate from Field Name"
                                                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                            >
                                                <RotateCcw className="size-3" />
                                                <span>Auto</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleStartKeyEdit}
                                            title="Edit database key"
                                            aria-label="Edit database key"
                                            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                        >
                                            <Pencil className="size-3" />
                                            <span>Edit</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="rounded-lg border border-border/70 bg-card/50 p-2.5 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label
                                            htmlFor="attr-key"
                                            className="text-[11px] font-medium text-muted-foreground"
                                        >
                                            Database Key <span className="text-destructive">*</span>
                                        </Label>
                                        {keyEditedManually && (
                                            <button
                                                type="button"
                                                onClick={handleResetKeyToAuto}
                                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                                            >
                                                <RotateCcw className="size-3" />
                                                Reset to auto
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            ref={keyInputRef}
                                            id="attr-key"
                                            placeholder="release_date"
                                            value={key}
                                            onChange={(e) => {
                                                setKeyEditedManually(true);
                                                setKey(e.target.value);
                                            }}
                                            onKeyDown={(e) => {
                                                if (
                                                    (e.key === "Enter" &&
                                                        !e.metaKey &&
                                                        !e.ctrlKey) ||
                                                    e.key === "Escape"
                                                ) {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setIsEditingKey(false);
                                                }
                                            }}
                                            required
                                            className="h-8 flex-1 font-mono text-xs"
                                        />
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setIsEditingKey(false)}
                                            className="h-8 shrink-0 gap-1 px-2.5 text-xs"
                                        >
                                            <Check className="size-3.5" />
                                            Done
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* 2. Full-Width Field Type Row */}
                        <div className="space-y-2">
                            <Label htmlFor="attr-type">Field Type</Label>
                            <FieldTypeSelect
                                id="attr-type"
                                value={fieldType}
                                onChange={handleFieldTypeChange}
                            />
                        </div>

                        {/* 3. Framed Dynamic Type-Specific Settings */}
                        {isChoiceType && (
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
                                    id="attr-options"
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

                        {isReferenceType && (
                            <section className="space-y-3 rounded-xl border border-border/70 bg-card/60 p-4">
                                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                    Reference Settings
                                </h3>

                                <div className="space-y-2">
                                    <Label htmlFor="attr-target-collection">
                                        Target Collection{" "}
                                        <span className="text-destructive">*</span>
                                    </Label>
                                    <TargetCollectionSelect
                                        id="attr-target-collection"
                                        collections={referenceableCollections}
                                        value={targetCollectionId}
                                        onChange={setTargetCollectionId}
                                    />
                                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                                        Items from the selected collection will be linkable as references.
                                    </p>
                                </div>
                            </section>
                        )}

                        {/* 4. Field Behavior & Context-Aware Searchable Toggle */}
                        <section className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card/40">
                            <div className="flex items-center gap-3 p-3.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground">
                                    <Asterisk className="size-4" />
                                </div>
                                <div className="flex-1 space-y-0.5">
                                    <Label
                                        htmlFor="attr-required"
                                        className="cursor-pointer text-xs font-medium text-foreground"
                                    >
                                        Required field
                                    </Label>
                                    <p className="text-[11px] leading-snug text-muted-foreground">
                                        Items must provide a value for this field.
                                    </p>
                                </div>
                                <Switch
                                    id="attr-required"
                                    checked={required}
                                    onCheckedChange={setRequired}
                                />
                            </div>

                            <div className="flex items-center gap-3 p-3.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground">
                                    <Search className="size-4" />
                                </div>
                                <div className="flex-1 space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <Label
                                            htmlFor="attr-searchable"
                                            className="cursor-pointer text-xs font-medium text-foreground"
                                        >
                                            Searchable
                                        </Label>
                                        {isTextSearchRecommended && (
                                            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                                Auto ON
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] leading-snug text-muted-foreground">
                                        {getSearchableDescription(fieldType)}
                                    </p>
                                </div>
                                <Switch
                                    id="attr-searchable"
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

                    {/* ═══ Pinned Footer with Continuous Creation ═══ */}
                    <SheetFooter className="shrink-0 border-t border-border/70 bg-panel px-6 py-4">
                        <div className="flex w-full items-center justify-between gap-3">
                            <label
                                htmlFor="attr-add-another"
                                className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground transition-colors select-none hover:text-foreground"
                            >
                                <Checkbox
                                    id="attr-add-another"
                                    checked={addAnother}
                                    onCheckedChange={(checked) =>
                                        setAddAnother(checked === true)
                                    }
                                />
                                <span>Add another</span>
                            </label>

                            <div className="flex items-center gap-2">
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
                                    disabled={
                                        !name.trim() || !key.trim() || submitting
                                    }
                                    title="Add Field (⌘/Ctrl + Enter)"
                                >
                                    {submitting ? (
                                        <span className="flex items-center gap-2">
                                            <Loader2 className="size-3.5 animate-spin" />
                                            Adding…
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1.5">
                                            <Plus className="size-3.5" />
                                            {addAnother
                                                ? "Save & Add Next"
                                                : "Add Field"}
                                        </span>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
