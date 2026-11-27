//! Collection business logic.

use std::collections::HashMap;

use sea_orm::*;

use super::models::{self, CollectionDto, CreateCollectionDto, UpdateCollectionDto};
use crate::core::error::AppError;
use crate::core::result::AppResult;
use crate::items::models as item_models;

/// Service for collection management operations.
pub struct CollectionService;

impl CollectionService {
    /// Get all collections enriched with item counts.
    pub async fn get_all(db: &DatabaseConnection) -> AppResult<Vec<CollectionDto>> {
        let collections = models::Entity::find()
            .order_by_asc(models::Column::Name)
            .all(db)
            .await
            .map_err(AppError::from)?;

        let counts: Vec<(i32, i64)> = item_models::Entity::find()
            .select_only()
            .column(item_models::Column::CollectionId)
            .column_as(item_models::Column::Id.count(), "item_count")
            .group_by(item_models::Column::CollectionId)
            .into_tuple()
            .all(db)
            .await
            .map_err(AppError::from)?;

        let count_map: HashMap<i32, i64> = counts.into_iter().collect();

        Ok(collections
            .into_iter()
            .map(|collection| {
                let item_count = count_map.get(&collection.id).copied().unwrap_or(0);
                CollectionDto {
                    collection,
                    item_count,
                }
            })
            .collect())
    }

    /// Get a single collection model by ID.
    pub async fn get_model_by_id(db: &DatabaseConnection, id: i32) -> AppResult<models::Model> {
        models::Entity::find_by_id(id)
            .one(db)
            .await?
            .ok_or_else(|| AppError::NotFound {
                entity: "Collection".into(),
                field: "id".into(),
                value: id.to_string(),
            })
    }

    /// Get a single collection by ID enriched with item count.
    pub async fn get_by_id(db: &DatabaseConnection, id: i32) -> AppResult<CollectionDto> {
        let collection = Self::get_model_by_id(db, id).await?;
        let item_count = item_models::Entity::find()
            .filter(item_models::Column::CollectionId.eq(id))
            .count(db)
            .await
            .map_err(AppError::from)? as i64;

        Ok(CollectionDto {
            collection,
            item_count,
        })
    }

    /// Create a new collection.
    pub async fn create(
        db: &DatabaseConnection,
        dto: CreateCollectionDto,
    ) -> AppResult<CollectionDto> {
        let slug = dto.slug.unwrap_or_else(|| slugify(&dto.name));

        let model = models::ActiveModel {
            name: Set(dto.name),
            slug: Set(slug),
            icon: Set(dto.icon),
            description: Set(dto.description),
            ..Default::default()
        };

        let collection = model.insert(db).await?;
        Ok(CollectionDto {
            collection,
            item_count: 0,
        })
    }

    /// Update an existing collection.
    pub async fn update(
        db: &DatabaseConnection,
        id: i32,
        dto: UpdateCollectionDto,
    ) -> AppResult<CollectionDto> {
        let existing = Self::get_model_by_id(db, id).await?;
        let mut model: models::ActiveModel = existing.into();

        if let Some(name) = dto.name {
            model.name = Set(name);
        }
        if let Some(icon) = dto.icon {
            model.icon = Set(Some(icon));
        }
        if let Some(description) = dto.description {
            model.description = Set(Some(description));
        }

        let collection = model.update(db).await?;
        let item_count = item_models::Entity::find()
            .filter(item_models::Column::CollectionId.eq(id))
            .count(db)
            .await
            .map_err(AppError::from)? as i64;

        Ok(CollectionDto {
            collection,
            item_count,
        })
    }

    /// Delete a collection by ID (cascades to items and attributes).
    pub async fn delete(db: &DatabaseConnection, id: i32) -> AppResult<()> {
        let result = models::Entity::delete_by_id(id).exec(db).await?;

        if result.rows_affected == 0 {
            return Err(AppError::NotFound {
                entity: "Collection".into(),
                field: "id".into(),
                value: id.to_string(),
            });
        }

        Ok(())
    }
}

/// Simple slug generator: lowercase, replace spaces/special chars with hyphens.
fn slugify(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-")
}
