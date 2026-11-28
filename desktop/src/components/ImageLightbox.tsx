import {
    ChevronLeft,
    ChevronRight,
    Download,
    ExternalLink,
    ImageOff,
    Loader2,
    Maximize,
    RotateCw,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
    type WheelEvent as ReactWheelEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

export interface ImageLightboxProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    src: string | null | undefined;
    alt?: string;
    caption?: string;
    /** Optional gallery navigation. Arrow keys + side buttons appear when provided. */
    onPrevious?: () => void;
    onNext?: () => void;
    /** Optional position label, e.g. index = 2, total = 12 → "2 / 12". */
    index?: number;
    total?: number;
}

const MIN_SCALE = 0.5;
const MAX_SCALE = 8;
const STEP = 1.25;
const DOUBLE_CLICK_SCALE = 2.5;

type View = { scale: number; x: number; y: number };
const INITIAL_VIEW: View = { scale: 1, x: 0, y: 0 };

const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v));

/**
 * ImageLightbox — desktop-first full-size image viewer.
 *
 * - Wheel / pinch zoom toward the cursor, drag to pan, double-click to toggle zoom
 * - Floating glass toolbar: zoom, fit, rotate, download, open in new tab
 * - Keyboard: Esc close · + / − zoom · 0 fit · R rotate · ← → navigate
 * - Loading + error states, optional gallery navigation
 */
export function ImageLightbox({
    open,
    onOpenChange,
    src,
    alt = "Image preview",
    caption,
    onPrevious,
    onNext,
    index,
    total,
}: ImageLightboxProps) {
    const stageRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{
        startX: number;
        startY: number;
        originX: number;
        originY: number;
    } | null>(null);

    const [view, setView] = useState<View>(INITIAL_VIEW);
    const [rotation, setRotation] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [status, setStatus] = useState<"loading" | "loaded" | "error">(
        "loading",
    );
    const [naturalSize, setNaturalSize] = useState<{
        w: number;
        h: number;
    } | null>(null);

    // Reset whenever the image changes or the viewer reopens.
    useEffect(() => {
        setView(INITIAL_VIEW);
        setRotation(0);
        setDragging(false);
        setStatus("loading");
        setNaturalSize(null);
    }, [src, open]);

    const zoomBy = useCallback(
        (factor: number, point?: { clientX: number; clientY: number }) => {
            const rect = stageRef.current?.getBoundingClientRect();
            const px = point && rect ? point.clientX - (rect.left + rect.width / 2) : 0;
            const py = point && rect ? point.clientY - (rect.top + rect.height / 2) : 0;

            setView((prev) => {
                const scale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
                if (scale <= 1) return { scale, x: 0, y: 0 };
                const ratio = scale / prev.scale;
                return {
                    scale,
                    x: px - (px - prev.x) * ratio,
                    y: py - (py - prev.y) * ratio,
                };
            });
        },
        [],
    );

    const resetView = useCallback(() => setView(INITIAL_VIEW), []);
    const rotate = useCallback(() => setRotation((r) => r + 90), []);

    // Keyboard shortcuts (Escape is handled by Radix).
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            switch (e.key) {
                case "+":
                case "=":
                    e.preventDefault();
                    zoomBy(STEP);
                    break;
                case "-":
                case "_":
                    e.preventDefault();
                    zoomBy(1 / STEP);
                    break;
                case "0":
                    e.preventDefault();
                    resetView();
                    break;
                case "r":
                case "R":
                    rotate();
                    break;
                case "ArrowLeft":
                    if (onPrevious) {
                        e.preventDefault();
                        onPrevious();
                    }
                    break;
                case "ArrowRight":
                    if (onNext) {
                        e.preventDefault();
                        onNext();
                    }
                    break;
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, zoomBy, resetView, rotate, onPrevious, onNext]);

    const handleWheel = (e: ReactWheelEvent) => {
        // ctrlKey = trackpad pinch → needs a larger multiplier
        const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
        zoomBy(factor, e);
    };

    const handlePointerDown = (e: ReactPointerEvent<HTMLImageElement>) => {
        if (view.scale <= 1 || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            originX: view.x,
            originY: view.y,
        };
        setDragging(true);
    };

    const handlePointerMove = (e: ReactPointerEvent<HTMLImageElement>) => {
        const drag = dragRef.current;
        if (!drag) return;
        setView((prev) => ({
            ...prev,
            x: drag.originX + (e.clientX - drag.startX),
            y: drag.originY + (e.clientY - drag.startY),
        }));
    };

    const endDrag = () => {
        dragRef.current = null;
        setDragging(false);
    };

    const handleDoubleClick = (e: React.MouseEvent) => {
        if (view.scale > 1) resetView();
        else zoomBy(DOUBLE_CLICK_SCALE, e);
    };

    const handleDownload = async () => {
        if (!src) return;
        try {
            const res = await fetch(src);
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = alt.replace(/[^\w.-]+/g, "_") || "image";
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            // Cross-origin without CORS → fall back to opening the source.
            window.open(src, "_blank", "noopener,noreferrer");
        }
    };

    if (!src) return null;

    const zoomPercent = Math.round(view.scale * 100);
    const isZoomed = view.scale > 1;
    const hasCounter = typeof index === "number" && typeof total === "number";

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />

                <DialogPrimitive.Content
                    ref={stageRef}
                    onWheel={handleWheel}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) onOpenChange(false);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
                >
                    <DialogPrimitive.Title className="sr-only">
                        {alt}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="sr-only">
                        Full-size image preview. Use plus and minus to zoom, R to
                        rotate, and Escape to close.
                    </DialogPrimitive.Description>

                    {/* ── Top bar ─────────────────────────────────────── */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-gradient-to-b from-black/60 via-black/20 to-transparent px-5 pt-4 pb-10 sm:px-6">
                        <div className="min-w-0 pt-1">
                            {caption && (
                                <p className="truncate text-sm font-medium text-white/90">
                                    {caption}
                                </p>
                            )}
                            <p className="mt-0.5 flex items-center gap-2 text-xs text-white/50 tabular-nums">
                                {hasCounter && (
                                    <span>
                                        {index} / {total}
                                    </span>
                                )}
                                {hasCounter && naturalSize && (
                                    <span aria-hidden>·</span>
                                )}
                                {naturalSize && (
                                    <span>
                                        {naturalSize.w} × {naturalSize.h}
                                    </span>
                                )}
                            </p>
                        </div>

                        <DialogPrimitive.Close asChild>
                            <button
                                type="button"
                                aria-label="Close image preview"
                                title="Close (Esc)"
                                className="pointer-events-auto flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/10 pr-2 pl-3.5 text-sm text-white/80 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
                            >
                                <span className="text-xs">Close</span>
                                <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-[10px] leading-none text-white/70">
                                    Esc
                                </kbd>
                                <X className="size-4" />
                            </button>
                        </DialogPrimitive.Close>
                    </div>

                    {/* ── Prev / Next ─────────────────────────────────── */}
                    {onPrevious && (
                        <NavButton
                            side="left"
                            label="Previous image (←)"
                            onClick={onPrevious}
                        >
                            <ChevronLeft className="size-5" />
                        </NavButton>
                    )}
                    {onNext && (
                        <NavButton
                            side="right"
                            label="Next image (→)"
                            onClick={onNext}
                        >
                            <ChevronRight className="size-5" />
                        </NavButton>
                    )}

                    {/* ── Image / states ──────────────────────────────── */}
                    {status === "loading" && (
                        <div className="pointer-events-none absolute flex flex-col items-center gap-3 text-white/60">
                            <Loader2 className="size-7 animate-spin" />
                            <span className="text-xs">Loading image…</span>
                        </div>
                    )}

                    {status === "error" ? (
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-10 py-8 text-center text-white/70">
                            <ImageOff className="size-8" />
                            <div>
                                <p className="text-sm font-medium text-white/90">
                                    Couldn’t load this image
                                </p>
                                <p className="mt-1 text-xs text-white/50">
                                    The file may be missing or blocked.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    window.open(src, "_blank", "noopener,noreferrer")
                                }
                                className="mt-1 cursor-pointer rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs text-white/90 transition-colors hover:bg-white/20"
                            >
                                Open original
                            </button>
                        </div>
                    ) : (
                        <img
                            src={src}
                            alt={alt}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onLoad={(e) => {
                                setStatus("loaded");
                                setNaturalSize({
                                    w: e.currentTarget.naturalWidth,
                                    h: e.currentTarget.naturalHeight,
                                });
                            }}
                            onError={() => setStatus("error")}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            onDoubleClick={handleDoubleClick}
                            style={{
                                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale}) rotate(${rotation}deg)`,
                            }}
                            className={[
                                "max-h-[calc(100vh-11rem)] max-w-[calc(100vw-10rem)] rounded-lg object-contain shadow-2xl ring-1 ring-white/10 select-none",
                                "transition-[transform,opacity] duration-200 ease-out",
                                dragging ? "!transition-none" : "",
                                status === "loaded" ? "opacity-100" : "opacity-0",
                                dragging
                                    ? "cursor-grabbing"
                                    : isZoomed
                                        ? "cursor-grab"
                                        : "cursor-zoom-in",
                            ].join(" ")}
                        />
                    )}

                    {/* ── Floating toolbar ────────────────────────────── */}
                    {status === "loaded" && (
                        <div
                            role="toolbar"
                            aria-label="Image controls"
                            className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-2xl border border-white/10 bg-black/60 p-1.5 shadow-2xl backdrop-blur-xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-2"
                        >
                            <ToolButton
                                label="Zoom out (−)"
                                onClick={() => zoomBy(1 / STEP)}
                                disabled={view.scale <= MIN_SCALE}
                            >
                                <ZoomOut className="size-4" />
                            </ToolButton>

                            <button
                                type="button"
                                onClick={resetView}
                                title="Reset zoom (0)"
                                className="h-8 min-w-14 cursor-pointer rounded-lg px-2 text-xs font-medium text-white/80 tabular-nums transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
                            >
                                {zoomPercent}%
                            </button>

                            <ToolButton
                                label="Zoom in (+)"
                                onClick={() => zoomBy(STEP)}
                                disabled={view.scale >= MAX_SCALE}
                            >
                                <ZoomIn className="size-4" />
                            </ToolButton>

                            <ToolButton
                                label="Fit to screen (0)"
                                onClick={resetView}
                                disabled={view.scale === 1}
                            >
                                <Maximize className="size-4" />
                            </ToolButton>

                            <Divider />

                            <ToolButton label="Rotate (R)" onClick={rotate}>
                                <RotateCw className="size-4" />
                            </ToolButton>

                            <Divider />

                            <ToolButton label="Download" onClick={handleDownload}>
                                <Download className="size-4" />
                            </ToolButton>
                            <ToolButton
                                label="Open in new tab"
                                onClick={() =>
                                    window.open(src, "_blank", "noopener,noreferrer")
                                }
                            >
                                <ExternalLink className="size-4" />
                            </ToolButton>
                        </div>
                    )}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

/* ── Small building blocks ─────────────────────────────────────────── */

function ToolButton({
    label,
    onClick,
    disabled,
    children,
}: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-white/75"
        >
            {children}
        </button>
    );
}

function Divider() {
    return <span aria-hidden className="mx-1 h-5 w-px bg-white/15" />;
}

function NavButton({
    side,
    label,
    onClick,
    children,
}: {
    side: "left" | "right";
    label: string;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            className={[
                "absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/80 backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none",
                side === "left" ? "left-5" : "right-5",
            ].join(" ")}
        >
            {children}
        </button>
    );
}

export default ImageLightbox;