/**
 * Asset URL resolution — converts vault-relative paths to displayable URLs.
 *
 * Uses Tauri's convertFileSrc() to convert absolute file paths into
 * URLs that the webview can render (asset:// protocol).
 */
import { useEffect, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getVaultStorageDir } from "@/features/vault/api/appSettingsService";

let cachedVaultRoot: string | null = null;

async function getVaultRoot(): Promise<string> {
    if (cachedVaultRoot) return cachedVaultRoot;
    try {
        const dir = await getVaultStorageDir();
        cachedVaultRoot = dir.replace(/\\/g, "/");
        return cachedVaultRoot;
    } catch (e) {
        console.warn("Could not retrieve vault storage dir:", e);
        return "";
    }
}

export function setCachedVaultRoot(root: string | null): void {
    cachedVaultRoot = root ? root.replace(/\\/g, "/") : null;
}

export async function resolveAssetUrl(
    relativePath: string,
): Promise<string> {
    const root = await getVaultRoot();
    if (!root) return "";
    const normalized = relativePath.replace(/\\/g, "/");
    const absolutePath = `${root}/${normalized}`;
    return convertFileSrc(absolutePath);
}

export function resolveAssetUrlSync(relativePath: string): string {
    if (!cachedVaultRoot) {
        return "";
    }
    const normalized = relativePath.replace(/\\/g, "/");
    const absolutePath = `${cachedVaultRoot}/${normalized}`;
    return convertFileSrc(absolutePath);
}

export async function initAssetResolver(): Promise<void> {
    cachedVaultRoot = null;
    await getVaultRoot();
}

export function isDirectImageSrc(value: string): boolean {
    const trimmed = value.trim();
    return (
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("data:") ||
        trimmed.startsWith("blob:")
    );
}

const ANIMATED_IMAGE_EXT_RE = /\.(gif|apng)(\?.*|#.*)?$/i;

/**
 * Returns true if the asset is an animated image format (e.g. GIF, APNG)
 * whose original file/URL should be rendered instead of a static WebP thumbnail.
 */
export function isAnimatedImageAsset(asset: {
    mime_type?: string | null;
    relative_path?: string | null;
    source_url?: string | null;
}): boolean {
    const mime = asset.mime_type?.toLowerCase().split(";")[0]?.trim();
    if (mime === "image/gif" || mime === "image/apng") {
        return true;
    }
    return (
        (typeof asset.relative_path === "string" &&
            ANIMATED_IMAGE_EXT_RE.test(asset.relative_path)) ||
        (typeof asset.source_url === "string" &&
            ANIMATED_IMAGE_EXT_RE.test(asset.source_url))
    );
}

/**
 * React hook that resolves a vault-relative asset path or direct external/data URL
 * into a webview-safe image src. Direct URLs (`http://`, `https://`, `data:`, `blob:`)
 * are returned immediately as-is without local file resolution.
 */
export function useResolvedAssetUrl(
    relativePathOrUrl: string | null | undefined,
): string | null {
    const [resolved, setResolved] = useState<string | null>(() => {
        if (!relativePathOrUrl) return null;
        if (isDirectImageSrc(relativePathOrUrl)) return relativePathOrUrl;
        return resolveAssetUrlSync(relativePathOrUrl) || null;
    });

    useEffect(() => {
        if (!relativePathOrUrl) {
            setResolved(null);
            return;
        }

        if (isDirectImageSrc(relativePathOrUrl)) {
            setResolved(relativePathOrUrl);
            return;
        }

        const syncUrl = resolveAssetUrlSync(relativePathOrUrl);
        if (syncUrl) {
            setResolved(syncUrl);
            return;
        }

        let cancelled = false;
        void resolveAssetUrl(relativePathOrUrl).then((url) => {
            if (!cancelled) {
                setResolved(url || null);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [relativePathOrUrl]);

    return resolved;
}
