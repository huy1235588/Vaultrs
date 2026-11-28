/**
 * OptionsTagInput — Vertical row-by-row options editor for Select & Multi-Select fields.
 *
 * Features:
 * - Vertical rows with pointer-captured drag-and-drop handle (plus Alt+Up/Down keyboard reorder)
 * - Direct inline editing in place with duplicate detection
 * - Explicit delete button per row
 * - Pinned bottom input supporting continuous Enter key entry & multi-line paste (15-20+ options ready)
 */
import {
    useMemo,
    useRef,
    useState,
    type ClipboardEvent,
    type KeyboardEvent,
    type PointerEvent,
} from "react";
import { AlertCircle, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface OptionsTagInputProps {
    id?: string;
    options: string[];
    draft: string;
    onOptionsChange: (options: string[]) => void;
    onDraftChange: (draft: string) => void;
    placeholder?: string;
}

let nextOptionUid = 1;
function createOptionUid(): string {
    nextOptionUid += 1;
    return `opt-${nextOptionUid}`;
}

export function OptionsTagInput({
    id,
    options,
    draft,
    onOptionsChange,
    onDraftChange,
    placeholder = "Type an option and press Enter...",
}: OptionsTagInputProps) {
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [draftWarning, setDraftWarning] = useState<string | null>(null);

    const listContainerRef = useRef<HTMLDivElement>(null);
    const rowElementsRef = useRef<(HTMLDivElement | null)[]>([]);
    const rowInputsRef = useRef<(HTMLInputElement | null)[]>([]);
    const draftInputRef = useRef<HTMLInputElement>(null);

    // Maintain stable keys across inline character edits & drag swaps
    const idsRef = useRef<string[]>([]);
    if (idsRef.current.length < options.length) {
        while (idsRef.current.length < options.length) {
            idsRef.current.push(createOptionUid());
        }
    } else if (idsRef.current.length > options.length) {
        idsRef.current.length = options.length;
    }

    // Detect duplicate option values (case-insensitive trimmed match)
    const duplicateIndices = useMemo(() => {
        const seen = new Map<string, number>();
        const dupes = new Set<number>();
        options.forEach((opt, idx) => {
            const norm = opt.trim().toLowerCase();
            if (!norm) return;
            const firstIdx = seen.get(norm);
            if (firstIdx !== undefined) {
                dupes.add(firstIdx);
                dupes.add(idx);
            } else {
                seen.set(norm, idx);
            }
        });
        return dupes;
    }, [options]);

    function scrollListToBottom() {
        requestAnimationFrame(() => {
            const el = listContainerRef.current;
            if (el) {
                el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            }
        });
    }

    function commitDraft() {
        const value = draft.trim();
        if (!value) return;

        const exists = options.some(
            (o) => o.trim().toLowerCase() === value.toLowerCase(),
        );
        if (exists) {
            setDraftWarning(`"${value}" is already in the list.`);
            return;
        }

        setDraftWarning(null);
        idsRef.current.push(createOptionUid());
        onOptionsChange([...options, value]);
        onDraftChange("");
        scrollListToBottom();
        draftInputRef.current?.focus();
    }

    function handleDraftKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            e.stopPropagation();
            commitDraft();
        } else if (e.key === "ArrowUp" && draft === "" && options.length > 0) {
            e.preventDefault();
            rowInputsRef.current[options.length - 1]?.focus();
        }
    }

    function handleDraftPaste(e: ClipboardEvent<HTMLInputElement>) {
        const text = e.clipboardData.getData("text");
        if (!text.includes("\n")) return;
        e.preventDefault();

        const lines = text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        if (lines.length === 0) return;

        const next = [...options];
        const existingNorm = new Set(
            options.map((o) => o.trim().toLowerCase()),
        );
        let added = 0;
        for (const line of lines) {
            const norm = line.toLowerCase();
            if (!existingNorm.has(norm)) {
                existingNorm.add(norm);
                idsRef.current.push(createOptionUid());
                next.push(line);
                added += 1;
            }
        }

        if (added > 0) {
            setDraftWarning(null);
            onOptionsChange(next);
            onDraftChange("");
            scrollListToBottom();
        }
    }

    function updateOptionAt(index: number, nextValue: string) {
        const updated = [...options];
        updated[index] = nextValue;
        onOptionsChange(updated);
    }

    function normalizeOptionOnBlur(index: number) {
        const raw = options[index];
        if (raw === undefined) return;
        const trimmed = raw.trim();
        if (!trimmed) {
            removeAt(index);
            return;
        }
        if (trimmed !== raw) {
            updateOptionAt(index, trimmed);
        }
    }

    function removeAt(index: number) {
        idsRef.current.splice(index, 1);
        const next = options.filter((_, i) => i !== index);
        onOptionsChange(next);
    }

    function moveOption(fromIndex: number, toIndex: number) {
        if (
            fromIndex === toIndex ||
            toIndex < 0 ||
            toIndex >= options.length
        ) {
            return;
        }
        const nextIds = [...idsRef.current];
        const [movedId] = nextIds.splice(fromIndex, 1);
        nextIds.splice(toIndex, 0, movedId);
        idsRef.current = nextIds;

        const nextOptions = [...options];
        const [movedOpt] = nextOptions.splice(fromIndex, 1);
        nextOptions.splice(toIndex, 0, movedOpt);
        onOptionsChange(nextOptions);
    }

    function handleRowKeyDown(
        index: number,
        e: KeyboardEvent<HTMLInputElement>,
    ) {
        if (e.altKey && e.key === "ArrowUp") {
            e.preventDefault();
            if (index > 0) {
                moveOption(index, index - 1);
                requestAnimationFrame(() => {
                    rowInputsRef.current[index - 1]?.focus();
                });
            }
            return;
        }

        if (e.altKey && e.key === "ArrowDown") {
            e.preventDefault();
            if (index < options.length - 1) {
                moveOption(index, index + 1);
                requestAnimationFrame(() => {
                    rowInputsRef.current[index + 1]?.focus();
                });
            }
            return;
        }

        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            e.stopPropagation();
            if (index < options.length - 1) {
                rowInputsRef.current[index + 1]?.focus();
            } else {
                draftInputRef.current?.focus();
            }
            return;
        }

        if (e.key === "Backspace" && options[index] === "") {
            e.preventDefault();
            removeAt(index);
            requestAnimationFrame(() => {
                if (index > 0) {
                    rowInputsRef.current[index - 1]?.focus();
                } else {
                    draftInputRef.current?.focus();
                }
            });
        }
    }

    // Pointer-capture drag sorting for smooth, ghost-free reordering in WebView2
    function handleGripPointerDown(
        index: number,
        e: PointerEvent<HTMLButtonElement>,
    ) {
        if (options.length <= 1) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDraggingIndex(index);
    }

    function handleGripPointerMove(e: PointerEvent<HTMLButtonElement>) {
        if (draggingIndex === null) return;

        // Auto-scroll list container when dragging near top or bottom edges
        const container = listContainerRef.current;
        if (container) {
            const cRect = container.getBoundingClientRect();
            const edgeThreshold = 28;
            if (e.clientY < cRect.top + edgeThreshold) {
                container.scrollTop -= 8;
            } else if (e.clientY > cRect.bottom - edgeThreshold) {
                container.scrollTop += 8;
            }
        }

        if (draggingIndex > 0) {
            const prevEl = rowElementsRef.current[draggingIndex - 1];
            if (prevEl) {
                const rect = prevEl.getBoundingClientRect();
                if (e.clientY < rect.top + rect.height / 2) {
                    moveOption(draggingIndex, draggingIndex - 1);
                    setDraggingIndex(draggingIndex - 1);
                    return;
                }
            }
        }

        if (draggingIndex < options.length - 1) {
            const nextEl = rowElementsRef.current[draggingIndex + 1];
            if (nextEl) {
                const rect = nextEl.getBoundingClientRect();
                if (e.clientY > rect.top + rect.height / 2) {
                    moveOption(draggingIndex, draggingIndex + 1);
                    setDraggingIndex(draggingIndex + 1);
                }
            }
        }
    }

    function handleGripPointerEnd() {
        if (draggingIndex !== null) {
            setDraggingIndex(null);
        }
    }

    return (
        <div className="w-full space-y-2.5">
            {options.length > 0 && (
                <div
                    ref={listContainerRef}
                    className="max-h-[240px] space-y-1.5 overflow-y-auto pr-1"
                >
                    {options.map((opt, index) => {
                        const uid = idsRef.current[index] ?? `fallback-${index}`;
                        const isDragging = draggingIndex === index;
                        const isDuplicate = duplicateIndices.has(index);

                        return (
                            <div
                                key={uid}
                                ref={(el) => {
                                    rowElementsRef.current[index] = el;
                                }}
                                className={cn(
                                    "group flex w-full items-center gap-1.5 rounded-lg border bg-background/80 px-2 py-1 transition-colors",
                                    isDragging
                                        ? "border-primary bg-primary/10 shadow-md"
                                        : isDuplicate
                                          ? "border-destructive/60 bg-destructive/5"
                                          : "border-border/70 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 hover:border-border",
                                )}
                            >
                                <button
                                    type="button"
                                    tabIndex={-1}
                                    onPointerDown={(e) =>
                                        handleGripPointerDown(index, e)
                                    }
                                    onPointerMove={handleGripPointerMove}
                                    onPointerUp={handleGripPointerEnd}
                                    onPointerCancel={handleGripPointerEnd}
                                    onLostPointerCapture={handleGripPointerEnd}
                                    title="Drag to reorder (or Alt + ↑/↓)"
                                    aria-label={`Reorder option ${index + 1}`}
                                    className={cn(
                                        "flex size-6 shrink-0 touch-none items-center justify-center rounded text-muted-foreground/60 transition-colors",
                                        options.length > 1
                                            ? "cursor-grab hover:bg-accent hover:text-foreground active:cursor-grabbing"
                                            : "cursor-default opacity-30",
                                    )}
                                >
                                    <GripVertical className="size-3.5" />
                                </button>

                                <span className="w-5 shrink-0 text-center font-mono text-[10px] tabular-nums text-muted-foreground/70 select-none">
                                    {index + 1}
                                </span>

                                <input
                                    ref={(el) => {
                                        rowInputsRef.current[index] = el;
                                    }}
                                    type="text"
                                    value={opt}
                                    onChange={(e) =>
                                        updateOptionAt(index, e.target.value)
                                    }
                                    onBlur={() => normalizeOptionOnBlur(index)}
                                    onKeyDown={(e) =>
                                        handleRowKeyDown(index, e)
                                    }
                                    aria-label={`Option ${index + 1}`}
                                    className="h-7 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                                />

                                <button
                                    type="button"
                                    onClick={() => removeAt(index)}
                                    title="Remove option"
                                    aria-label={`Delete option ${opt || index + 1}`}
                                    className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/15 hover:text-destructive"
                                >
                                    <Trash2 className="size-3.5" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add new option row (always 100% width) */}
            <div className="flex w-full items-center gap-2">
                <div className="flex h-9 flex-1 items-center gap-2 rounded-lg border border-input bg-background/80 px-3 shadow-xs transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                    <Plus className="size-3.5 shrink-0 text-muted-foreground" />
                    <input
                        ref={draftInputRef}
                        id={id}
                        type="text"
                        value={draft}
                        onChange={(e) => {
                            if (draftWarning) setDraftWarning(null);
                            onDraftChange(e.target.value);
                        }}
                        onKeyDown={handleDraftKeyDown}
                        onPaste={handleDraftPaste}
                        placeholder={
                            options.length === 0
                                ? placeholder
                                : "Add another option and press Enter..."
                        }
                        className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                </div>
                <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!draft.trim()}
                    onClick={commitDraft}
                    className="h-9 shrink-0 px-3 text-xs"
                >
                    Add
                </Button>
            </div>

            {(draftWarning || duplicateIndices.size > 0) && (
                <div className="flex items-center gap-1.5 text-xs text-destructive">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>
                        {draftWarning ??
                            "Duplicate options detected — each option should be unique."}
                    </span>
                </div>
            )}
        </div>
    );
}
