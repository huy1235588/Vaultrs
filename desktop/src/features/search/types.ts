/**
 * Search domain types.
 */

/** Search query parameters. */
export interface SearchParams {
    query: string;
    collection_id?: number;
    limit?: number;
    offset?: number;
}

/** Search result — Item with FTS5 relevance rank. */
export interface SearchResult {
    id: number;
    collection_id: number;
    title: string;
    created_at: number;
    updated_at: number;
    properties: string;
    /** FTS5 rank score (lower = more relevant). */
    rank: number;
}

/** Paginated search response. */
export interface SearchResponse {
    data: SearchResult[];
    total: number;
    limit: number;
    offset: number;
}
