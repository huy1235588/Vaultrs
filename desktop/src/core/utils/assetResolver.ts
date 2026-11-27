/**
 * Asset URL resolution — converts vault-relative paths to displayable URLs.
 *
 * Uses Tauri's convertFileSrc() to convert absolute file paths into
 * URLs that the webview can render (asset:// protocol).
 */
import { convertFileSrc } from "@tauri-apps/api/core";
import { getVaultStorageDir } from "@/features/vault";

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
