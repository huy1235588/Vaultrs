//! Tauri commands for collection management.

use tauri::State;

use super::models::{CollectionDto, CreateCollectionDto, UpdateCollectionDto};
use super::service::CollectionService;
use crate::core::error::AppError;
use crate::core::state::AppVaultState;

/// Get all collections.
#[tauri::command]
pub async fn get_collections(
    vault: State<'_, AppVaultState>,
) -> Result<Vec<CollectionDto>, AppError> {
    let db = vault.get_db().await?;
    CollectionService::get_all(&db).await
}

/// Get a single collection by ID.
#[tauri::command]
pub async fn get_collection(
    vault: State<'_, AppVaultState>,
    id: i32,
) -> Result<CollectionDto, AppError> {
    let db = vault.get_db().await?;
    CollectionService::get_by_id(&db, id).await
}

/// Create a new collection.
#[tauri::command]
pub async fn create_collection(
    vault: State<'_, AppVaultState>,
    dto: CreateCollectionDto,
) -> Result<CollectionDto, AppError> {
    let db = vault.get_db().await?;
    CollectionService::create(&db, dto).await
}

/// Update an existing collection.
#[tauri::command]
pub async fn update_collection(
    vault: State<'_, AppVaultState>,
    id: i32,
    dto: UpdateCollectionDto,
) -> Result<CollectionDto, AppError> {
    let db = vault.get_db().await?;
    CollectionService::update(&db, id, dto).await
}

/// Delete a collection by ID.
#[tauri::command]
pub async fn delete_collection(
    vault: State<'_, AppVaultState>,
    id: i32,
) -> Result<(), AppError> {
    let db = vault.get_db().await?;
    CollectionService::delete(&db, id).await
}

/// Save a local image file or clipboard binary image into `vault-storage/collections/`
/// and return its vault-relative path (e.g., `collections/<uuid>.png`).
///
/// External HTTP/HTTPS image URLs must never be downloaded through this command;
/// they are persisted verbatim as URLs.
#[tauri::command]
pub async fn save_collection_media(
    vault: State<'_, AppVaultState>,
    bytes: Vec<u8>,
    extension: String,
) -> Result<String, AppError> {
    let storage = vault.get_storage().await?;
    storage.save_collection_media(&bytes, &extension)
}
