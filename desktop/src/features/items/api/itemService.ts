/**
 * Item API service — Tauri IPC wrappers for item commands.
 */
import { tauriInvoke } from "@/core/api/tauri";
import type { PaginatedResponse } from "@/core/types/common";
import type {
    CreateItemDto,
    CursorParams,
    CursorResponse,
    Item,
    PaginationParams,
    UpdateItemDto,
} from "../types";

export type {
    CreateItemDto,
    CursorParams,
    CursorResponse,
    PaginationParams,
    UpdateItemDto,
};

/** Fetch paginated items for a collection. */
export async function getItems(
    collectionId: number,
    params: PaginationParams = {},
): Promise<PaginatedResponse<Item>> {
    return tauriInvoke<PaginatedResponse<Item>>("get_items", {
        collectionId,
        params,
    });
}

/** Fetch a single item by ID. */
export async function getItem(id: number): Promise<Item> {
    return tauriInvoke<Item>("get_item", { id });
}

/** Create a new item. */
export async function createItem(dto: CreateItemDto): Promise<Item> {
    return tauriInvoke<Item>("create_item", { dto });
}

/** Update an existing item. */
export async function updateItem(
    id: number,
    dto: UpdateItemDto,
): Promise<Item> {
    return tauriInvoke<Item>("update_item", { id, dto });
}

/** Delete an item by ID. */
export async function deleteItem(id: number): Promise<void> {
    return tauriInvoke<void>("delete_item", { id });
}

/** Fetch items using cursor-based pagination (for infinite scroll). */
export async function getItemsCursor(
    collectionId: number,
    params: CursorParams = {},
): Promise<CursorResponse<Item>> {
    return tauriInvoke<CursorResponse<Item>>("get_items_cursor", {
        collectionId,
        params,
    });
}
