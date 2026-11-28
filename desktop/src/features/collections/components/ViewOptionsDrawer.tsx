/**
 * ViewOptionsDrawer — Right-side drawer for configuring per-collection
 * Layout Mode, Card Appearance, and Card Information.
 * Sorting belongs strictly to CollectionToolbar.
 */
import { useEffect, useState } from "react";
import {
    Check,
    ChevronDown,
    ChevronUp,
    LayoutGrid,
    Lock,
    RotateCcw,
    SlidersHorizontal,
    Table2,
    Unlock,
    X,
} from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
    ASPECT_RATIO_OPTIONS,
    CARD_HEIGHT_BOUNDS,
    CARD_WIDTH_BOUNDS,
    LAYOUT_MODE_OPTIONS,
    getDefaultVisibleAttributeKeys,
    isCardDisplayableAttribute,
} from "../constants/viewOptionsConfig";
import type { Attribute, CardAspectPreset, ViewMode } from "../types";
import { SelectionCard } from "./view-options/SelectionCard";
import { DimensionSliderInput } from "./view-options/DimensionSliderInput";
import { CardAttributePicker } from "./view-options/CardAttributePicker";

interface ViewOptionsDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    viewMode: ViewMode;
    onViewModeChange: (mode: ViewMode) => void;
    showItemCovers?: boolean;
    cardWidth: number;
    onCardWidthChange: (w: number) => void;
    cardHeight: number;
    onCardHeightChange: (h: number) => void;
    aspectPreset: CardAspectPreset;
    onAspectPresetChange: (preset: CardAspectPreset) => void;
    lockAspectRatio: boolean;
    onLockAspectRatioChange: (locked: boolean) => void;
    showTitleOnCard: boolean;
    onShowTitleOnCardChange: (show: boolean) => void;
    showPropertiesOnCard: boolean;
    onShowPropertiesOnCardChange: (
        show: boolean,
        fallbackAttributes?: Attribute[],
    ) => void;
    showDateOnCard: boolean;
    onShowDateOnCardChange: (show: boolean) => void;
    attributes: Attribute[];
    visibleCardAttributeKeys: string[] | undefined;
    onVisibleCardAttributeKeysChange: (keys: string[]) => void;
    isAtDefaults: boolean;
    onResetDefaults: () => void;
    onManageFields?: () => void;
}

const LAYOUT_MODE_ICONS: Record<
    ViewMode,
    React.ComponentType<{ className?: string }>
> = {
    table: Table2,
    grid: LayoutGrid,
};

export function ViewOptionsDrawer({
    open,
    onOpenChange,
    viewMode,
    onViewModeChange,
    showItemCovers = true,
    cardWidth,
    onCardWidthChange,
    cardHeight,
    onCardHeightChange,
    aspectPreset,
    onAspectPresetChange,
    lockAspectRatio,
    onLockAspectRatioChange,
    showTitleOnCard,
    onShowTitleOnCardChange,
    showPropertiesOnCard,
    onShowPropertiesOnCardChange,
    showDateOnCard,
    onShowDateOnCardChange,
    attributes,
    visibleCardAttributeKeys,
    onVisibleCardAttributeKeysChange,
    isAtDefaults,
    onResetDefaults,
    onManageFields,
}: ViewOptionsDrawerProps) {
    const [configureFieldsOpen, setConfigureFieldsOpen] = useState(false);
    const [confirmResetOpen, setConfirmResetOpen] = useState(false);

    useEffect(() => {
        if (!open) {
            setConfirmResetOpen(false);
            setConfigureFieldsOpen(false);
        }
    }, [open]);

    useEffect(() => {
        if (!showPropertiesOnCard) {
            setConfigureFieldsOpen(false);
        }
    }, [showPropertiesOnCard]);

    const supportedAttributes = attributes.filter(isCardDisplayableAttribute);
    const effectiveSelectedKeys =
        visibleCardAttributeKeys !== undefined
            ? visibleCardAttributeKeys
            : getDefaultVisibleAttributeKeys(attributes, 2);
    const selectedFieldCount = supportedAttributes.filter((attr) =>
        effectiveSelectedKeys.includes(attr.key),
    ).length;

    const isFixedRatio = aspectPreset !== "custom";

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="right"
                showCloseButton={false}
                className="flex h-full w-full max-w-none flex-col gap-0 overflow-hidden border-l border-border bg-panel p-0 sm:inset-y-0 sm:right-0 sm:left-auto sm:w-[380px] sm:max-w-[55vw] lg:w-[400px] lg:min-w-[360px] lg:max-w-[440px]"
            >
                {/* ═══ Fixed Header ═══ */}
                <SheetHeader className="shrink-0 border-b border-border/70 px-6 py-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card text-primary">
                                <SlidersHorizontal className="size-4" />
                            </div>
                            <div className="space-y-0.5">
                                <SheetTitle className="text-sm font-semibold text-foreground">
                                    View & Display Options
                                </SheetTitle>
                                <SheetDescription className="text-xs leading-snug text-muted-foreground">
                                    Configure layout mode, card appearance, and visible metadata.
                                </SheetDescription>
                            </div>
                        </div>

                        <SheetClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Close View & Display Options"
                                className="shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                                <X className="size-4" />
                            </Button>
                        </SheetClose>
                    </div>
                </SheetHeader>

                {/* ═══ Independently Scrollable Content ═══ */}
                <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                    {/* 1. Layout Mode */}
                    <section className="space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Layout Mode
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            {LAYOUT_MODE_OPTIONS.map((option) => {
                                const Icon = LAYOUT_MODE_ICONS[option.value];
                                const isSelected = viewMode === option.value;
                                return (
                                    <SelectionCard
                                        key={option.value}
                                        selected={isSelected}
                                        onClick={() =>
                                            onViewModeChange(option.value)
                                        }
                                        className="flex-col items-start gap-2.5"
                                    >
                                        <div className="flex w-full items-center justify-between">
                                            <div
                                                className={cn(
                                                    "flex size-8 items-center justify-center rounded-lg",
                                                    isSelected
                                                        ? "bg-primary/20 text-primary"
                                                        : "bg-input-surface text-muted-foreground",
                                                )}
                                            >
                                                <Icon className="size-4" />
                                            </div>
                                            {isSelected && (
                                                <span className="flex size-5 items-center justify-center rounded-full bg-primary/20 text-primary">
                                                    <Check className="size-3" />
                                                </span>
                                            )}
                                        </div>
                                        <div>
                                            <div
                                                className={cn(
                                                    "text-xs font-semibold",
                                                    isSelected
                                                        ? "text-foreground"
                                                        : "text-foreground/90",
                                                )}
                                            >
                                                {option.label}
                                            </div>
                                            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                                {option.description}
                                            </p>
                                        </div>
                                    </SelectionCard>
                                );
                            })}
                        </div>
                    </section>

                    {viewMode === "table" ? (
                        <div className="rounded-xl border border-border/60 bg-card p-4">
                            <p className="text-xs font-medium text-foreground">
                                Table layout active
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                Items are shown in structured rows with cover thumbnails and timestamps. Switch to Grid View to customize card appearance and metadata.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* 2. Card Appearance */}
                            <section className="space-y-4 rounded-xl border border-border/70 bg-card/60 p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Card Appearance
                                    </h3>
                                    <span className="rounded-md border border-border/70 bg-input-surface px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                                        {showItemCovers
                                            ? `${cardWidth} × ${cardHeight} px`
                                            : `${cardWidth} px`}
                                    </span>
                                </div>

                                {showItemCovers ? (
                                    <>
                                        {/* Aspect Ratio Selection Cards */}
                                        <div className="space-y-2">
                                            <span className="text-xs font-medium text-foreground">
                                                Aspect Ratio
                                            </span>
                                            <div className="grid grid-cols-3 gap-2">
                                                {ASPECT_RATIO_OPTIONS.map((option) => {
                                                    const isSelected =
                                                        aspectPreset === option.value;
                                                    return (
                                                        <SelectionCard
                                                            key={option.value}
                                                            compact
                                                            selected={isSelected}
                                                            onClick={() =>
                                                                onAspectPresetChange(
                                                                    option.value,
                                                                )
                                                            }
                                                            className="flex-col items-center justify-between gap-2 text-center"
                                                        >
                                                            <div className="flex h-7 items-center justify-center">
                                                                <span
                                                                    aria-hidden
                                                                    className={cn(
                                                                        "rounded-[3px] border transition-colors",
                                                                        option.previewClassName,
                                                                        isSelected
                                                                            ? "border-primary bg-primary/20"
                                                                            : "border-muted-foreground/50 bg-input-surface",
                                                                    )}
                                                                />
                                                            </div>
                                                            <div>
                                                                <div className="text-xs font-medium text-foreground">
                                                                    {option.label}
                                                                </div>
                                                                <div className="text-[10px] text-muted-foreground">
                                                                    {option.ratioLabel}
                                                                </div>
                                                            </div>
                                                        </SelectionCard>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Card Dimensions */}
                                        <div className="space-y-4 border-t border-border/60 pt-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-medium text-foreground">
                                                    Card Dimensions
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-pressed={lockAspectRatio}
                                                    onClick={() =>
                                                        onLockAspectRatioChange(
                                                            !lockAspectRatio,
                                                        )
                                                    }
                                                    className={cn(
                                                        "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                                                        lockAspectRatio
                                                            ? "border-primary/50 bg-primary/10 text-primary"
                                                            : "border-border/70 bg-input-surface text-muted-foreground hover:text-foreground",
                                                    )}
                                                >
                                                    {lockAspectRatio ? (
                                                        <Lock className="size-3" />
                                                    ) : (
                                                        <Unlock className="size-3" />
                                                    )}
                                                    <span>
                                                        {lockAspectRatio
                                                            ? "Ratio locked"
                                                            : "Lock ratio"}
                                                    </span>
                                                </button>
                                            </div>

                                            <DimensionSliderInput
                                                id="view-card-width"
                                                label="Card Width"
                                                value={cardWidth}
                                                min={CARD_WIDTH_BOUNDS.min}
                                                max={CARD_WIDTH_BOUNDS.max}
                                                step={CARD_WIDTH_BOUNDS.step}
                                                onChange={onCardWidthChange}
                                            />

                                            <DimensionSliderInput
                                                id="view-cover-height"
                                                label="Cover Height"
                                                value={cardHeight}
                                                min={CARD_HEIGHT_BOUNDS.min}
                                                max={CARD_HEIGHT_BOUNDS.max}
                                                step={CARD_HEIGHT_BOUNDS.step}
                                                disabled={isFixedRatio}
                                                autoHint={
                                                    isFixedRatio ? "Auto" : undefined
                                                }
                                                onChange={onCardHeightChange}
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="space-y-3">
                                        <DimensionSliderInput
                                            id="view-card-width"
                                            label="Card Width"
                                            value={cardWidth}
                                            min={CARD_WIDTH_BOUNDS.min}
                                            max={CARD_WIDTH_BOUNDS.max}
                                            step={CARD_WIDTH_BOUNDS.step}
                                            onChange={onCardWidthChange}
                                        />
                                        <p className="rounded-lg border border-border/50 bg-input-surface/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                                            Item covers are disabled in Collection Settings. Cards are displayed in compact mode.
                                        </p>
                                    </div>
                                )}
                            </section>

                            {/* 3. Card Information */}
                            <section className="space-y-3 rounded-xl border border-border/70 bg-card/60 p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Card Information
                                </h3>

                                <div className="space-y-3.5">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="space-y-0.5">
                                            <Label
                                                htmlFor="show-title-card"
                                                className="cursor-pointer text-xs font-medium text-foreground"
                                            >
                                                Show Title
                                            </Label>
                                            <p className="text-[11px] leading-snug text-muted-foreground">
                                                {showItemCovers
                                                    ? "Display item title below cover"
                                                    : "Always visible when item covers are hidden"}
                                            </p>
                                        </div>
                                        <Switch
                                            id="show-title-card"
                                            checked={
                                                showItemCovers
                                                    ? showTitleOnCard
                                                    : true
                                            }
                                            disabled={!showItemCovers}
                                            onCheckedChange={
                                                onShowTitleOnCardChange
                                            }
                                        />
                                    </div>

                                    <div className="space-y-2.5 border-t border-border/50 pt-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="space-y-0.5">
                                                <Label
                                                    htmlFor="show-props-card"
                                                    className="cursor-pointer text-xs font-medium text-foreground"
                                                >
                                                    Show Metadata & Tags
                                                </Label>
                                                <p className="text-[11px] leading-snug text-muted-foreground">
                                                    Display selected attributes on cards
                                                </p>
                                            </div>
                                            <Switch
                                                id="show-props-card"
                                                checked={showPropertiesOnCard}
                                                onCheckedChange={(checked) =>
                                                    onShowPropertiesOnCardChange(
                                                        checked,
                                                        attributes,
                                                    )
                                                }
                                            />
                                        </div>

                                        {showPropertiesOnCard && (
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between rounded-lg bg-input-surface/70 px-3 py-1.5">
                                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                                        {selectedFieldCount}{" "}
                                                        {selectedFieldCount === 1
                                                            ? "attribute"
                                                            : "attributes"}{" "}
                                                        shown
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfigureFieldsOpen(
                                                                (prev) => !prev,
                                                            )
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                                                    >
                                                        <span>Configure</span>
                                                        {configureFieldsOpen ? (
                                                            <ChevronUp className="size-3.5" />
                                                        ) : (
                                                            <ChevronDown className="size-3.5" />
                                                        )}
                                                    </button>
                                                </div>

                                                {configureFieldsOpen && (
                                                    <CardAttributePicker
                                                        attributes={attributes}
                                                        selectedKeys={
                                                            effectiveSelectedKeys
                                                        }
                                                        onChange={
                                                            onVisibleCardAttributeKeysChange
                                                        }
                                                        onManageFields={() => {
                                                            onOpenChange(false);
                                                            onManageFields?.();
                                                        }}
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-3">
                                        <div className="space-y-0.5">
                                            <Label
                                                htmlFor="show-date-card"
                                                className="cursor-pointer text-xs font-medium text-foreground"
                                            >
                                                Show Date
                                            </Label>
                                            <p className="text-[11px] leading-snug text-muted-foreground">
                                                Display Date Updated timestamp
                                            </p>
                                        </div>
                                        <Switch
                                            id="show-date-card"
                                            checked={showDateOnCard}
                                            onCheckedChange={
                                                onShowDateOnCardChange
                                            }
                                        />
                                    </div>
                                </div>
                            </section>
                        </>
                    )}
                </div>

                {/* ═══ Fixed Footer ═══ */}
                <SheetFooter className="shrink-0 border-t border-border/70 bg-panel px-6 py-4">
                    <div className="flex w-full items-center justify-between gap-3">
                        {confirmResetOpen ? (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        onResetDefaults();
                                        setConfirmResetOpen(false);
                                    }}
                                    className="cursor-pointer text-xs font-medium text-primary hover:underline"
                                >
                                    Confirm reset
                                </button>
                                <span
                                    aria-hidden
                                    className="text-xs text-disabled-foreground"
                                >
                                    ·
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setConfirmResetOpen(false)}
                                    className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                                >
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                disabled={isAtDefaults}
                                onClick={() => setConfirmResetOpen(true)}
                                className={cn(
                                    "inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
                                    isAtDefaults
                                        ? "cursor-not-allowed text-disabled-foreground"
                                        : "cursor-pointer text-muted-foreground hover:text-foreground",
                                )}
                            >
                                <RotateCcw className="size-3.5" />
                                <span>Reset to defaults</span>
                            </button>
                        )}

                        <Button
                            type="button"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="h-9 rounded-lg px-4"
                        >
                            Done
                        </Button>
                    </div>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
