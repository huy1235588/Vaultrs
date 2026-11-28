import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SelectionCardProps {
    selected: boolean;
    onClick: () => void;
    children: ReactNode;
    compact?: boolean;
    className?: string;
    ariaLabel?: string;
}

/**
 * SelectionCard — Accessible visual selection card for mutually exclusive
 * layout modes and aspect ratio presets.
 */
export function SelectionCard({
    selected,
    onClick,
    children,
    compact = false,
    className,
    ariaLabel,
}: SelectionCardProps) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            aria-label={ariaLabel}
            onClick={onClick}
            className={cn(
                "group flex cursor-pointer text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                compact ? "rounded-lg p-2.5" : "rounded-xl p-3.5",
                selected
                    ? "border border-primary bg-primary/10 text-foreground"
                    : "border border-border/70 bg-card text-muted-foreground hover:border-border hover:bg-accent/50 hover:text-foreground",
                className,
            )}
        >
            {children}
        </button>
    );
}
