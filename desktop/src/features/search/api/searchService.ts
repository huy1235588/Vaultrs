/**
 * Search API service — Tauri IPC wrappers for search commands.
 */
import { tauriInvoke } from "@/core/api/tauri";
import type { SearchParams, SearchResponse, SearchResult } from "../types";

/** Full-text search across items. */
export async function searchItems(
    params: SearchParams,
): Promise<SearchResponse> {
    return tauriInvoke<SearchResponse>("search_items", { params });
}

/** Quick search for autocomplete/typeahead. */
export async function quickSearch(
    query: string,
    collectionId?: number,
    limit?: number,
): Promise<SearchResult[]> {
    return tauriInvoke<SearchResult[]>("quick_search", {
        query,
        collectionId,
        limit,
    });
}
