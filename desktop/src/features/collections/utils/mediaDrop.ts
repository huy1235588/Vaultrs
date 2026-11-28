import type { CSSProperties } from "react";
import { saveCollectionMedia } from "../api/collectionService";

export type ExtractedMediaInput =
    | { kind: "file"; file: File }
    | { kind: "url"; url: string };

const HTTP_URL_RE = /^https?:\/\/[^\s"'<>]+$/i;
const DATA_IMAGE_URI_RE = /^data:image\/[a-z0-9.+-]+;base64,[^\s"'<>]+$/i;
const VAULT_MEDIA_PREFIXES = [
    "collections/",
    "originals/",
    "thumbnails/",
    "cache/",
];

/**
 * Returns true if the stored string is an external HTTP(S) image URL.
 */
export function isExternalImageUrl(value: string | null | undefined): boolean {
    if (!value) return false;
    const trimmed = value.trim();
    return trimmed.startsWith("http://") || trimmed.startsWith("https://");
}

/**
 * Returns true if the stored string represents an image URL, data URI,
 * staged blob preview URL, or vault-relative image path (as opposed to an emoji).
 */
export function isImageUrlValue(value: string | null | undefined): boolean {
    if (!value) return false;
    const trimmed = value.trim();
    return (
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("data:image/") ||
        trimmed.startsWith("blob:") ||
        VAULT_MEDIA_PREFIXES.some((prefix) => trimmed.startsWith(prefix))
    );
}

/**
 * Normalize an image URL candidate: trims whitespace, upgrades protocol-relative
 * `//...` URLs to `https://...`, and validates `http://`, `https://`, or `data:image/...`.
 */
export function normalizeImageUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (DATA_IMAGE_URI_RE.test(trimmed)) {
        return trimmed;
    }

    const candidate = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
    if (!HTTP_URL_RE.test(candidate)) {
        return null;
    }

    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return parsed.toString();
        }
    } catch {
        return null;
    }

    return null;
}

export function isSupportedImageUrl(candidate: string): boolean {
    return normalizeImageUrl(candidate) !== null;
}

export function isLikelySingleUrl(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || /\s/.test(trimmed)) return false;
    return normalizeImageUrl(trimmed) !== null;
}

function isHttpUrl(url: string): boolean {
    return url.startsWith("http://") || url.startsWith("https://");
}

function extractFirstSrcsetUrl(srcset: string | null): string | null {
    if (!srcset) return null;
    const firstEntry = srcset.split(",")[0]?.trim();
    if (!firstEntry) return null;
    const rawUrl = firstEntry.split(/\s+/)[0] ?? "";
    return normalizeImageUrl(rawUrl);
}

/**
 * Lightweight dragover check to determine if a DataTransfer could contain
 * a browser-dragged image URL/HTML snippet or local image file.
 */
export function hasImageDragPayload(dt: DataTransfer | null): boolean {
    if (!dt) return false;
    const types = Array.from(dt.types ?? []);
    if (
        types.includes("text/html") ||
        types.includes("text/uri-list") ||
        types.includes("text/x-moz-url") ||
        types.includes("URL") ||
        types.includes("text/plain")
    ) {
        return true;
    }
    if (types.includes("Files")) {
        if (dt.items && dt.items.length > 0) {
            return Array.from(dt.items).some(
                (item) =>
                    item.kind === "file" &&
                    (!item.type || item.type.startsWith("image/")),
            );
        }
        return true;
    }
    return false;
}

/**
 * Extract an image URL or File from a DragEvent or ClipboardEvent DataTransfer.
 * Strictly prioritizes external HTTP/HTTPS URLs first (never downloads them);
 * falls back to `data:image/` URIs and finally local `File` blobs.
 */
export function extractImageFromDataTransfer(
    dt: DataTransfer | null,
): ExtractedMediaInput | null {
    if (!dt) return null;

    let dataUriFallback: string | null = null;

    // 1. HTML payload from dragging an <img> out of Chrome / Edge / Firefox
    const html = dt.getData("text/html");
    if (html) {
        try {
            const doc = new DOMParser().parseFromString(html, "text/html");
            const imgs = Array.from(doc.querySelectorAll("img"));
            for (const img of imgs) {
                const candidates = [
                    img.getAttribute("src"),
                    img.getAttribute("data-src"),
                    img.getAttribute("data-original"),
                    extractFirstSrcsetUrl(img.getAttribute("srcset")),
                ];
                for (const raw of candidates) {
                    if (!raw) continue;
                    const normalized = normalizeImageUrl(raw);
                    if (!normalized) continue;
                    if (isHttpUrl(normalized)) {
                        return { kind: "url", url: normalized };
                    }
                    if (!dataUriFallback) {
                        dataUriFallback = normalized;
                    }
                }
            }
        } catch {
            // Fall through to other DataTransfer types
        }
    }

    // 2. Firefox text/x-moz-url (first line is URL, second line is title)
    const mozUrl = dt.getData("text/x-moz-url");
    if (mozUrl) {
        const firstLine = mozUrl.split(/\r?\n/)[0]?.trim() ?? "";
        const normalized = normalizeImageUrl(firstLine);
        if (normalized) {
            if (isHttpUrl(normalized)) {
                return { kind: "url", url: normalized };
            }
            if (!dataUriFallback) {
                dataUriFallback = normalized;
            }
        }
    }

    // 3. URI list (skip # comment lines)
    const uriList = dt.getData("text/uri-list") || dt.getData("URL");
    if (uriList) {
        const lines = uriList
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith("#"));
        for (const line of lines) {
            const normalized = normalizeImageUrl(line);
            if (!normalized) continue;
            if (isHttpUrl(normalized)) {
                return { kind: "url", url: normalized };
            }
            if (!dataUriFallback) {
                dataUriFallback = normalized;
            }
        }
    }

    // 4. Plain text single URL
    const plain = dt.getData("text/plain")?.trim();
    if (plain && !/\s/.test(plain)) {
        const normalized = normalizeImageUrl(plain);
        if (normalized) {
            if (isHttpUrl(normalized)) {
                return { kind: "url", url: normalized };
            }
            if (!dataUriFallback) {
                dataUriFallback = normalized;
            }
        }
    }

    // 5. Inline data:image/ fallback from HTML/text if no HTTP(S) URL existed
    if (dataUriFallback) {
        return { kind: "url", url: dataUriFallback };
    }

    // 6. Local File or clipboard image binary (persisted into vault-storage/collections/)
    if (dt.items && dt.items.length > 0) {
        for (const item of Array.from(dt.items)) {
            if (item.kind === "file" && item.type.startsWith("image/")) {
                const file = item.getAsFile();
                if (file && file.size > 0) {
                    return { kind: "file", file };
                }
            }
        }
    }

    if (dt.files && dt.files.length > 0) {
        for (const file of Array.from(dt.files)) {
            if (
                file.type.startsWith("image/") ||
                /\.(png|jpe?g|webp|gif|apng|bmp|avif|svg)$/i.test(file.name)
            ) {
                return { kind: "file", file };
            }
        }
    }

    return null;
}

function inferImageExtension(file: File): string {
    const nameMatch = file.name.match(/\.([a-z0-9]+)$/i);
    if (nameMatch?.[1]) {
        return nameMatch[1].toLowerCase();
    }
    switch (file.type.toLowerCase()) {
        case "image/jpeg":
            return "jpg";
        case "image/webp":
            return "webp";
        case "image/gif":
            return "gif";
        case "image/apng":
            return "apng";
        case "image/svg+xml":
            return "svg";
        case "image/bmp":
            return "bmp";
        case "image/avif":
            return "avif";
        case "image/x-icon":
        case "image/vnd.microsoft.icon":
            return "ico";
        default:
            return "png";
    }
}

/**
 * In-memory registry of staged local/clipboard image Files keyed by their
 * temporary `blob:` preview URL. Files are NOT written to disk until
 * `commitMediaValue()` is called upon form submission, preventing orphan
 * files when the user cancels or replaces images before saving.
 */
const stagedFilesByBlobUrl = new Map<string, File>();

function validateImageFile(file: File): void {
    if (file.size === 0) {
        throw new Error("Image file is empty");
    }
    if (file.size > 20 * 1024 * 1024) {
        throw new Error("Image exceeds 20 MB limit");
    }
}

/**
 * Stage a local File or clipboard image binary in memory for preview without
 * writing anything to disk. Returns a temporary `blob:` URL.
 */
export function stageImageFile(file: File): string {
    validateImageFile(file);
    const blobUrl = URL.createObjectURL(file);
    stagedFilesByBlobUrl.set(blobUrl, file);
    return blobUrl;
}

/**
 * Release a staged `blob:` preview URL and free its in-memory File reference.
 * Safe to call on any string (no-op for non-staged URLs/paths).
 */
export function releaseStagedMedia(value: string | null | undefined): void {
    if (!value) return;
    if (stagedFilesByBlobUrl.has(value)) {
        stagedFilesByBlobUrl.delete(value);
        URL.revokeObjectURL(value);
    }
}

/**
 * Save a local File or clipboard image binary into the active vault's
 * `vault-storage/collections/` directory and return its vault-relative path.
 */
export async function saveImageFileToVault(file: File): Promise<string> {
    validateImageFile(file);
    const buffer = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buffer));
    const extension = inferImageExtension(file);
    return saveCollectionMedia(bytes, extension);
}

/**
 * Persist a media value on form submission:
 * - If `value` is a staged `blob:` URL, writes the backing File to
 *   `vault-storage/collections/` and returns the vault-relative path.
 * - Otherwise (external `http://`/`https://` URL, emoji, or existing vault path),
 *   returns `value` verbatim without downloading or writing anything.
 */
export async function commitMediaValue(
    value: string | null | undefined,
): Promise<string | null> {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    const stagedFile = stagedFilesByBlobUrl.get(trimmed);
    if (stagedFile) {
        return saveImageFileToVault(stagedFile);
    }

    return trimmed;
}

/**
 * Resolve an extracted drop/paste input for live preview without writing to disk:
 * - External URLs (`http://`, `https://`): returned verbatim (never downloaded).
 * - Local files & clipboard binary images: staged in memory as a `blob:` URL
 *   and persisted to `vault-storage/collections/` only when committed.
 */
export async function resolveMediaInputToSrc(
    input: ExtractedMediaInput,
): Promise<string> {
    if (input.kind === "url") {
        return input.url;
    }
    return stageImageFile(input.file);
}

/**
 * Build non-destructive CSS object-position + zoom transform styles
 * from clamped focal coordinates (`0..100`) and zoom percent (`100..200`).
 */
export function getCoverImageStyle(
    posX: number | null | undefined = 50,
    posY: number | null | undefined = 50,
    zoom: number | null | undefined = 100,
): CSSProperties {
    const x = Math.max(0, Math.min(100, posX ?? 50));
    const y = Math.max(0, Math.min(100, posY ?? 50));
    const z = Math.max(100, Math.min(200, zoom ?? 100));
    const scale = z / 100;

    return {
        objectPosition: `${x}% ${y}%`,
        transformOrigin: `${x}% ${y}%`,
        transform: scale > 1 ? `scale(${scale})` : undefined,
    };
}
