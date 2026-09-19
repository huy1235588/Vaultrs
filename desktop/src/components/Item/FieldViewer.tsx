/**
 * FieldViewer — Read-only viewer component for rendering custom attribute values
 * in View Mode with polished typography, clickable links, and navigable references with covers.
 *
 * Visual system:
 *  - Scalar values (number, decimal, date, datetime) render as quiet neutral "data chips".
 *  - Categorical values (select, multiselect) render as colored tag pills, color derived
 *    deterministically from the value so the same tag always gets the same color.
 *  - "Link out" values (url, reference) share one card language: icon, label, arrow.
 *  - Checkbox renders as a binary status pill — the only pill-shaped (fully rounded) element,
 *    reserved for on/off state so it stays visually distinct from data tags.
 */
import { useEffect, useState } from "react";
import {
    Type,
    AlignLeft,
    Hash,
    Sigma,
    Calendar,
    CalendarClock,
    ToggleLeft,
    List,
    ListChecks,
    Link as LinkIcon,
    ExternalLink,
    GitBranch,
    Check,
    X,
    ArrowUpRight,
    type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useItem } from "@/core/context/ItemContext";
import * as relationService from "@/core/api/relationService";
import * as assetService from "@/core/api/assetService";
import { resolveAssetUrlSync } from "@/core/utils/assetResolver";
import type { Asset, Attribute, FieldType, ReferencedItem } from "@/core/types/common";
import { cn } from "@/lib/utils";

interface FieldViewerProps {
    attribute: Attribute;
    value: any;
    itemId: number;
    className?: string;
}

const FIELD_ICONS: Partial<Record<FieldType, LucideIcon>> = {
    text: Type,
    textarea: AlignLeft,
    number: Hash,
    decimal: Sigma,
    date: Calendar,
    datetime: CalendarClock,
    checkbox: ToggleLeft,
    select: List,
    multiselect: ListChecks,
    url: LinkIcon,
    reference: GitBranch,
};

/** Interactive element focus ring, shared by every clickable affordance in this file. */
const FOCUS_RING =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

/** Deterministic color palette for categorical values (select / multiselect tags). */
const TAG_PALETTE = [
    { dot: "bg-blue-500", bg: "bg-blue-500/10", text: "text-blue-700 dark:text-blue-400", border: "border-blue-500/15" },
    { dot: "bg-violet-500", bg: "bg-violet-500/10", text: "text-violet-700 dark:text-violet-400", border: "border-violet-500/15" },
    { dot: "bg-emerald-500", bg: "bg-emerald-500/10", text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-500/15" },
    { dot: "bg-amber-500", bg: "bg-amber-500/10", text: "text-amber-700 dark:text-amber-400", border: "border-amber-500/15" },
    { dot: "bg-rose-500", bg: "bg-rose-500/10", text: "text-rose-700 dark:text-rose-400", border: "border-rose-500/15" },
    { dot: "bg-cyan-500", bg: "bg-cyan-500/10", text: "text-cyan-700 dark:text-cyan-400", border: "border-cyan-500/15" },
    { dot: "bg-fuchsia-500", bg: "bg-fuchsia-500/10", text: "text-fuchsia-700 dark:text-fuchsia-400", border: "border-fuchsia-500/15" },
    { dot: "bg-orange-500", bg: "bg-orange-500/10", text: "text-orange-700 dark:text-orange-400", border: "border-orange-500/15" },
] as const;

function tagColor(label: string) {
    let hash = 0;
    for (let i = 0; i < label.length; i++) {
        hash = (hash << 5) - hash + label.charCodeAt(i);
        hash |= 0;
    }
    return TAG_PALETTE[Math.abs(hash) % TAG_PALETTE.length];
}

/**
 * Checks whether an attribute value is considered non-empty for display in View Mode.
 */
export function hasFieldValue(value: any): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === "string") return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "number") return !Number.isNaN(value);
    if (typeof value === "boolean") return value; // only show checked checkbox in view mode
    return true;
}

function formatDate(val: string): string {
    try {
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return val;
        return d.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    } catch {
        return val;
    }
}

function formatDateTime(val: string): string {
    try {
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return val;
        return d.toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return val;
    }
}

function getCoverUrl(asset: Asset | null): string | null {
    if (!asset || asset.state !== "READY") return null;
    if (asset.source_type === "REMOTE" && asset.source_url) {
        return asset.source_url;
    }
    const path = asset.thumbnail_path || asset.relative_path;
    return path ? resolveAssetUrlSync(path) : null;
}

function getDomain(urlStr: string): string {
    try {
        return new URL(urlStr).hostname.replace(/^www\./, "");
    } catch {
        return urlStr;
    }
}

/** Skeleton placeholder shown while reference items are being resolved. */
function ReferenceSkeleton() {
    return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 pt-1">
            {[0, 1, 2].map((i) => (
                <div
                    key={i}
                    className="animate-pulse overflow-hidden rounded-xl border border-border/40 bg-card/40"
                >
                    <div className="aspect-square w-full bg-muted/60" />
                    <div className="space-y-1.5 p-2.5">
                        <div className="h-3 w-3/4 rounded bg-muted/60" />
                        <div className="h-2.5 w-1/2 rounded bg-muted/40" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function FieldViewer({ attribute, value, itemId, className }: FieldViewerProps) {
    const { selectItem } = useItem();
    const [resolvedRefs, setResolvedRefs] = useState<ReferencedItem[]>([]);
    const [covers, setCovers] = useState<Record<number, Asset | null>>({});
    const [loadingRefs, setLoadingRefs] = useState(false);

    const type = attribute.field_type as FieldType;
    const FieldIcon = FIELD_ICONS[type] ?? Type;
    const valueKey = JSON.stringify(value);

    // Load reference details and covers if field is of type reference
    useEffect(() => {
        if (type !== "reference" || !Array.isArray(value) || value.length === 0) {
            setResolvedRefs([]);
            setCovers({});
            return;
        }

        setLoadingRefs(true);
        relationService
            .resolveReferences(itemId, [attribute.key])
            .then(async (res) => {
                const items = res.references[attribute.key] ?? [];
                setResolvedRefs(items);

                if (items.length > 0) {
                    try {
                        const batch = await assetService.getCoversBatch(items.map((i) => i.id));
                        setCovers(batch);
                    } catch (err) {
                        console.error("Failed to load reference covers:", err);
                    }
                }
            })
            .catch((err) => {
                console.error("Failed to resolve references in FieldViewer:", err);
                setResolvedRefs([]);
                setCovers({});
            })
            .finally(() => setLoadingRefs(false));
    }, [type, itemId, attribute.key, valueKey, value]);

    const renderValue = () => {
        switch (type) {
            case "text":
                return (
                    <p className="text-sm font-medium leading-relaxed text-foreground select-text">
                        {String(value)}
                    </p>
                );

            case "textarea":
                return (
                    <div className="whitespace-pre-wrap rounded-lg border border-border/40 border-l-2 border-l-primary/30 bg-muted/20 py-3 pl-4 pr-3.5 text-sm leading-relaxed text-foreground select-text">
                        {String(value)}
                    </div>
                );

            case "number":
            case "decimal":
                return (
                    <span className="inline-flex rounded-md bg-muted/30 px-2 py-1 font-mono text-sm font-semibold tabular-nums text-foreground select-text">
                        {Number(value).toLocaleString()}
                    </span>
                );

            case "date":
                return (
                    <span className="inline-flex rounded-md bg-muted/30 px-2 py-1 text-sm font-medium text-foreground select-text">
                        {formatDate(String(value))}
                    </span>
                );

            case "datetime":
                return (
                    <span className="inline-flex rounded-md bg-muted/30 px-2 py-1 text-sm font-medium text-foreground select-text">
                        {formatDateTime(String(value))}
                    </span>
                );

            case "checkbox":
                return value ? (
                    <Badge
                        variant="secondary"
                        className="gap-1.5 rounded-full border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                    >
                        <Check className="size-3" />
                        Enabled
                    </Badge>
                ) : (
                    <Badge
                        variant="secondary"
                        className="gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground"
                    >
                        <X className="size-3" />
                        Disabled
                    </Badge>
                );

            case "select": {
                const label = String(value);
                const color = tagColor(label);
                return (
                    <span
                        className={cn(
                            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium",
                            color.bg,
                            color.text,
                            color.border,
                        )}
                    >
                        <span className={cn("size-1.5 rounded-full", color.dot)} />
                        {label}
                    </span>
                );
            }

            case "multiselect": {
                const list: string[] = Array.isArray(value) ? value : [String(value)];
                return (
                    <div className="flex flex-wrap gap-1.5">
                        {list.map((item, idx) => {
                            const color = tagColor(item);
                            return (
                                <span
                                    key={`${item}-${idx}`}
                                    className={cn(
                                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium",
                                        color.bg,
                                        color.text,
                                        color.border,
                                    )}
                                >
                                    <span className={cn("size-1.5 rounded-full", color.dot)} />
                                    {item}
                                </span>
                            );
                        })}
                    </div>
                );
            }

            case "url": {
                const urlStr = String(value);
                const domain = getDomain(urlStr);
                return (
                    <a
                        href={urlStr}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={urlStr}
                        className={cn(
                            "group inline-flex max-w-full items-center gap-2.5 rounded-lg border border-border/60 bg-card/60 py-1.5 pl-2 pr-3 shadow-2xs transition-colors duration-150 hover:border-primary/40 hover:bg-accent/40",
                            FOCUS_RING,
                        )}
                    >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                            <LinkIcon className="size-3.5" />
                        </span>
                        <span className="min-w-0 truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                            {domain}
                        </span>
                        <ExternalLink className="size-3.5 shrink-0 text-muted-foreground/60 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                    </a>
                );
            }

            case "reference": {
                if (loadingRefs) {
                    return <ReferenceSkeleton />;
                }

                if (resolvedRefs.length === 0) {
                    const ids: number[] = Array.isArray(value) ? value : [];
                    return (
                        <div className="flex flex-wrap gap-1.5">
                            {ids.map((id) => (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => selectItem(id, false, true)}
                                    className={cn(
                                        "inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-card/60 px-2.5 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover:border-primary/40 hover:bg-accent/40 hover:text-accent-foreground",
                                        FOCUS_RING,
                                    )}
                                >
                                    <GitBranch className="size-3 text-muted-foreground" />
                                    <span>Item #{id}</span>
                                </button>
                            ))}
                        </div>
                    );
                }

                return (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3 pt-1">
                        {resolvedRefs.map((ref) => {
                            const coverAsset = covers[ref.id] ?? null;
                            const coverUrl = getCoverUrl(coverAsset);
                            const fallback = tagColor(ref.collection_name || ref.title);

                            return (
                                <button
                                    key={ref.id}
                                    type="button"
                                    onClick={() => selectItem(ref.id, false, true)}
                                    title={`Navigate to ${ref.title}`}
                                    className={cn(
                                        "group relative flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card/60 text-left shadow-2xs transition-all duration-150 hover:border-primary/40 hover:shadow-sm active:scale-[0.99]",
                                        FOCUS_RING,
                                    )}
                                >
                                    {/* Cover image — the focal point of the card */}
                                    <div
                                        className={cn(
                                            "relative aspect-square w-full overflow-hidden",
                                            !coverUrl && fallback.bg,
                                        )}
                                    >
                                        {coverUrl ? (
                                            <img
                                                src={coverUrl}
                                                alt={ref.title}
                                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="flex size-full select-none items-center justify-center text-4xl opacity-80">
                                                {ref.collection_icon || "📁"}
                                            </div>
                                        )}

                                        {/* Navigation arrow, overlaid on the image */}
                                        <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-background/80 text-muted-foreground opacity-0 backdrop-blur-sm transition-all duration-150 group-hover:opacity-100 group-hover:text-primary">
                                            <ArrowUpRight className="size-3.5" />
                                        </span>
                                    </div>

                                    {/* Item Information */}
                                    <div className="min-w-0 p-2.5">
                                        <div className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                                            {ref.title}
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                            <span className="text-xs leading-none">
                                                {ref.collection_icon || "📁"}
                                            </span>
                                            <span className="truncate">{ref.collection_name}</span>
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                );
            }

            default:
                return (
                    <p className="text-sm font-medium text-foreground select-text">
                        {String(value)}
                    </p>
                );
        }
    };

    return (
        <div className={cn("space-y-1.5", className)}>
            <Label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <FieldIcon className="size-3 text-muted-foreground/60" />
                {attribute.name}
            </Label>
            <div className="pt-0.5">{renderValue()}</div>
        </div>
    );
}