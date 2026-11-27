/**
 * Collection API service — Tauri IPC wrappers for collection commands.
 */
import { tauriInvoke } from "@/core/api/tauri";
import type {
    Collection,
    CreateCollectionDto,
    UpdateCollectionDto,
} from "../types";

export type { CreateCollectionDto, UpdateCollectionDto };

/** Fetch all collections. */
export async function getCollections(): Promise<Collection[]> {
    return tauriInvoke<Collection[]>("get_collections");
}

/** Fetch a single collection by ID. */
export async function getCollection(id: number): Promise<Collection> {
    return tauriInvoke<Collection>("get_collection", { id });
}

/** Create a new collection. */
export async function createCollection(
    dto: CreateCollectionDto,
): Promise<Collection> {
    return tauriInvoke<Collection>("create_collection", { dto });
}

/** Update an existing collection. */
export async function updateCollection(
    id: number,
    dto: UpdateCollectionDto,
): Promise<Collection> {
    return tauriInvoke<Collection>("update_collection", { id, dto });
}

/** Delete a collection by ID. */
export async function deleteCollection(id: number): Promise<void> {
    return tauriInvoke<void>("delete_collection", { id });
}

/**
 * Persist a local image file or clipboard binary image into the active vault's
 * `vault-storage/collections/` directory and return its vault-relative path.
 * External HTTP/HTTPS URLs are never downloaded through this command.
 */
export async function saveCollectionMedia(
    bytes: number[],
    extension: string,
): Promise<string> {
    return tauriInvoke<string>("save_collection_media", { bytes, extension });
}
