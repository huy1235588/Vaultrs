import { useEffect, useState, type CSSProperties } from "react";
import { clampDimension } from "../../constants/viewOptionsConfig";
import { cn } from "@/lib/utils";

interface DimensionSliderInputProps {
    id: string;
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    unit?: string;
    disabled?: boolean;
    autoHint?: string;
    onChange: (value: number) => void;
}

/**
 * DimensionSliderInput — Synchronized range slider and validated numeric input
 * for positive pixel dimensions.
 */
export function DimensionSliderInput({
    id,
    label,
    value,
    min,
    max,
    step = 5,
    unit = "px",
    disabled = false,
    autoHint,
    onChange,
}: DimensionSliderInputProps) {
    const [draft, setDraft] = useState(() => String(value));
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        if (!isFocused) {
            setDraft(String(value));
        }
    }, [value, isFocused]);

    const commitDraft = (raw: string) => {
        const parsed = Number.parseInt(raw, 10);
        const clamped = Number.isNaN(parsed)
            ? value
            : clampDimension(parsed, min, max);
        setDraft(String(clamped));
        if (clamped !== value) {
            onChange(clamped);
        }
    };

    const progress =
        max > min
            ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
            : 0;

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <label
                        htmlFor={id}
                        className={cn(
                            "text-xs font-medium",
                            disabled
                                ? "text-disabled-foreground"
                                : "text-foreground",
                        )}
                    >
                        {label}
                    </label>
                    {autoHint && (
                        <span className="rounded bg-input-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {autoHint}
                        </span>
                    )}
                </div>
                <span
                    className={cn(
                        "font-mono text-[11px] tabular-nums",
                        disabled
                            ? "text-disabled-foreground"
                            : "text-muted-foreground",
                    )}
                >
                    {value} {unit}
                </span>
            </div>

            <div className="flex items-center gap-3">
                <input
                    id={`${id}-slider`}
                    type="range"
                    aria-label={`${label} slider`}
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    disabled={disabled}
                    onChange={(e) => onChange(Number(e.target.value))}
                    style={
                        {
                            "--slider-progress": `${progress}%`,
                        } as CSSProperties
                    }
                    className="range-slider flex-1"
                />

                <div className="relative flex items-center">
                    <input
                        id={id}
                        type="text"
                        inputMode="numeric"
                        aria-label={`${label} in ${unit}`}
                        disabled={disabled}
                        value={draft}
                        onFocus={(e) => {
                            setIsFocused(true);
                            e.currentTarget.select();
                        }}
                        onChange={(e) => {
                            const digitsOnly = e.target.value.replace(
                                /[^0-9]/g,
                                "",
                            );
                            setDraft(digitsOnly);
                            if (digitsOnly !== "") {
                                const num = Number.parseInt(digitsOnly, 10);
                                if (num >= min && num <= max) {
                                    onChange(num);
                                }
                            }
                        }}
                        onBlur={() => {
                            setIsFocused(false);
                            commitDraft(draft);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.currentTarget.blur();
                            } else if (e.key === "Escape") {
                                setDraft(String(value));
                                setIsFocused(false);
                                e.currentTarget.blur();
                            }
                        }}
                        className={cn(
                            "h-8 w-[70px] rounded-lg border border-border/70 bg-input-surface px-2 pr-6 text-right font-mono text-xs tabular-nums transition-colors outline-none",
                            disabled
                                ? "cursor-not-allowed text-disabled-foreground opacity-70"
                                : "text-foreground focus:border-primary/70",
                        )}
                    />
                    <span
                        aria-hidden
                        className="pointer-events-none absolute right-2 text-[10px] text-disabled-foreground"
                    >
                        {unit}
                    </span>
                </div>
            </div>
        </div>
    );
}
