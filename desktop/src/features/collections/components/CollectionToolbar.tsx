import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    ListFilter,
    SlidersHorizontal,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SortField, SortOrder } from "@/core/types/common";
import { cn } from "@/lib/utils";
import { SORT_FIELD_OPTIONS } from "../constants/viewOptionsConfig";

interface CollectionToolbarProps {
    filterValue: string;
    onFilterChange: (value: string) => void;
    sortField: SortField;
    sortOrder: SortOrder;
    onSortChange: (field: SortField, order: SortOrder) => void;
    viewOptionsOpen: boolean;
    onOpenViewOptions: () => void;
}

/**
 * CollectionToolbar — Sticky external toolbar housing Item Filter,
 * Sort By Select, Sort Direction toggle, and View & Display Options trigger.
 */
export function CollectionToolbar({
    filterValue,
    onFilterChange,
    sortField,
    sortOrder,
    onSortChange,
    viewOptionsOpen,
    onOpenViewOptions,
}: CollectionToolbarProps) {
    const hasFilter = filterValue.length > 0;

    return (
        <div className="sticky -top-6 z-20 -mx-6 mb-2 bg-background/95 px-6 py-3 lg:-top-8 lg:-mx-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                {/* 1. Item Filter Input */}
                <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
                    <ListFilter className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        type="text"
                        placeholder="Filter by title..."
                        aria-label="Filter items by title"
                        value={filterValue}
                        onChange={(e) => onFilterChange(e.target.value)}
                        className="h-9 rounded-lg border-border/70 bg-input-surface pr-8 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-primary/60 sm:text-sm"
                    />
                    {hasFilter && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Clear filter"
                                    onClick={() => onFilterChange("")}
                                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    <X className="size-3.5" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">
                                Clear filter
                            </TooltipContent>
                        </Tooltip>
                    )}
                </div>

                {/* 2. Sort By Select + 3. Sort Direction + 4. View & Display Options */}
                <div className="flex w-full items-center gap-2 sm:w-auto">
                    <Select
                        value={sortField}
                        onValueChange={(value) =>
                            onSortChange(value as SortField, sortOrder)
                        }
                    >
                        <SelectTrigger
                            aria-label="Sort items by"
                            className="h-9 flex-1 gap-1.5 rounded-lg border-border/70 bg-input-surface px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-w-[148px] sm:flex-initial"
                        >
                            <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end" className="border-border bg-panel">
                            {SORT_FIELD_OPTIONS.map((opt) => (
                                <SelectItem
                                    key={opt.value}
                                    value={opt.value}
                                    className="text-xs"
                                >
                                    {opt.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={
                                    sortOrder === "ASC"
                                        ? "Sort ascending, switch to descending"
                                        : "Sort descending, switch to ascending"
                                }
                                onClick={() =>
                                    onSortChange(
                                        sortField,
                                        sortOrder === "ASC" ? "DESC" : "ASC",
                                    )
                                }
                                className="size-9 shrink-0 rounded-lg border-border/70 bg-input-surface text-foreground hover:bg-accent"
                            >
                                {sortOrder === "ASC" ? (
                                    <ArrowUp className="size-4" />
                                ) : (
                                    <ArrowDown className="size-4" />
                                )}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                            {sortOrder === "ASC"
                                ? "Ascending (click to switch)"
                                : "Descending (click to switch)"}
                        </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="View & Display Options"
                                aria-expanded={viewOptionsOpen}
                                onClick={onOpenViewOptions}
                                className={cn(
                                    "size-9 shrink-0 rounded-lg transition-colors",
                                    viewOptionsOpen
                                        ? "border-primary/60 bg-primary/10 text-primary hover:bg-primary/15"
                                        : "border-border/70 bg-input-surface text-foreground hover:bg-accent",
                                )}
                            >
                                <SlidersHorizontal className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                            View & Display Options
                        </TooltipContent>
                    </Tooltip>
                </div>
            </div>
        </div>
    );
}
