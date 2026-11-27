/**
 * Attribute API service — Tauri IPC wrappers for custom field commands.
 */
import { tauriInvoke } from "@/core/api/tauri";
import type {
    Attribute,
    CreateAttributeDto,
    UpdateAttributeDto,
} from "../types";

export type { CreateAttributeDto, UpdateAttributeDto };

/** Fetch all attributes for a collection. */
export async function getAttributes(
    collectionId: number,
): Promise<Attribute[]> {
    return tauriInvoke<Attribute[]>("get_attributes", {
        collectionId,
    });
}

/** Create a new attribute. */
export async function createAttribute(
    dto: CreateAttributeDto,
): Promise<Attribute> {
    return tauriInvoke<Attribute>("create_attribute", { dto });
}

/** Update an existing attribute. */
export async function updateAttribute(
    id: number,
    dto: UpdateAttributeDto,
): Promise<Attribute> {
    return tauriInvoke<Attribute>("update_attribute", { id, dto });
}

/** Delete an attribute by ID. */
export async function deleteAttribute(id: number): Promise<void> {
    return tauriInvoke<void>("delete_attribute", { id });
}
