//! Collection business logic.

use std::collections::HashMap;

use sea_orm::*;

use super::models::{self, CollectionDto, CreateCollectionDto, UpdateCollectionDto};
use crate::core::error::AppError;
use crate::core::result::AppResult;
use crate::items::models as item_models;

fn normalize_optional_string(opt: Option<String>) -> Option<String> {
    opt.and_then(|s| {
        let trimmed = s.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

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
        let icon = normalize_optional_string(dto.icon);
        let description = normalize_optional_string(dto.description);
        let cover_path = normalize_optional_string(dto.cover_path);
        let cover_gradient = normalize_optional_string(dto.cover_gradient);
        let cover_position_x = dto.cover_position_x.map(|v| v.clamp(0, 100)).or(Some(50));
        let cover_position_y = dto.cover_position_y.map(|v| v.clamp(0, 100)).or(Some(50));
        let cover_zoom = dto.cover_zoom.map(|v| v.clamp(100, 200)).or(Some(100));
        let icon_position_x = dto.icon_position_x.map(|v| v.clamp(0, 100)).or(Some(50));
        let icon_position_y = dto.icon_position_y.map(|v| v.clamp(0, 100)).or(Some(50));

        let model = models::ActiveModel {
            name: Set(dto.name),
            slug: Set(slug),
            icon: Set(icon),
            description: Set(description),
            cover_path: Set(cover_path),
            cover_gradient: Set(cover_gradient),
            cover_position_x: Set(cover_position_x),
            cover_position_y: Set(cover_position_y),
            cover_zoom: Set(cover_zoom),
            icon_position_x: Set(icon_position_x),
            icon_position_y: Set(icon_position_y),
            ..Default::default()
        };

        let collection = model.insert(db).await?;

        let resolved_view = if dto
            .default_view_mode
            .as_deref()
            .is_some_and(|m| m.eq_ignore_ascii_case("GRID"))
        {
            "GRID"
        } else {
            "TABLE"
        };

        let mut appearance = crate::collection_settings::models::AppearanceSettings::default();
        if dto.default_view_mode.is_some() {
            appearance.default_view_mode = resolved_view.to_string();
        }
        if let Some(aspect) = normalize_optional_string(dto.card_aspect_ratio) {
            appearance.card_aspect_ratio = aspect;
        }

        let mut media = crate::collection_settings::models::MediaSettings::default();
        media.media_enabled = true;
        media.cover_enabled = true;

        crate::collection_settings::service::CollectionSettingsService::update(
            db,
            collection.id,
            crate::collection_settings::models::UpdateSettingsDto {
                appearance: Some(appearance),
                media: Some(media),
                behavior: None,
            },
        )
        .await?;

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
            model.icon = Set(normalize_optional_string(Some(icon)));
        }
        if let Some(description) = dto.description {
            model.description = Set(normalize_optional_string(Some(description)));
        }
        if let Some(cover_path) = dto.cover_path {
            model.cover_path = Set(normalize_optional_string(Some(cover_path)));
        }
        if let Some(cover_gradient) = dto.cover_gradient {
            model.cover_gradient = Set(normalize_optional_string(Some(cover_gradient)));
        }
        if let Some(cover_position_x) = dto.cover_position_x {
            model.cover_position_x = Set(Some(cover_position_x.clamp(0, 100)));
        }
        if let Some(cover_position_y) = dto.cover_position_y {
            model.cover_position_y = Set(Some(cover_position_y.clamp(0, 100)));
        }
        if let Some(cover_zoom) = dto.cover_zoom {
            model.cover_zoom = Set(Some(cover_zoom.clamp(100, 200)));
        }
        if let Some(icon_position_x) = dto.icon_position_x {
            model.icon_position_x = Set(Some(icon_position_x.clamp(0, 100)));
        }
        if let Some(icon_position_y) = dto.icon_position_y {
            model.icon_position_y = Set(Some(icon_position_y.clamp(0, 100)));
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::state::AppVaultState;

    #[tokio::test]
    async fn test_collection_cover_fields_and_clear_semantics() {
        let temp_dir =
            std::env::temp_dir().join(format!("vaultrs_col_test_{}", uuid::Uuid::new_v4()));
        let state = AppVaultState::new();
        state
            .init_vault_headless(&temp_dir)
            .await
            .expect("init vault");
        let db = state.get_db().await.expect("db");

        let created = CollectionService::create(
            &db,
            CreateCollectionDto {
                name: "Films".to_string(),
                slug: Some("films".to_string()),
                icon: Some("   ".to_string()),
                description: None,
                cover_path: Some("https://example.com/poster.jpg".to_string()),
                cover_gradient: Some("crimson".to_string()),
                cover_position_x: Some(-10),
                cover_position_y: Some(120),
                cover_zoom: Some(250),
                icon_position_x: Some(35),
                icon_position_y: Some(75),
                default_view_mode: Some("GRID".to_string()),
                card_aspect_ratio: Some("video".to_string()),
            },
        )
        .await
        .expect("create collection");

        let settings = crate::collection_settings::service::CollectionSettingsService::get_by_collection(
            &db,
            created.collection.id,
        )
        .await
        .expect("settings");
        assert_eq!(settings.appearance.default_view_mode, "GRID");
        assert_eq!(settings.appearance.card_aspect_ratio, "video");
        assert!(settings.media.media_enabled);
        assert!(settings.media.cover_enabled);

        let table_col = CollectionService::create(
            &db,
            CreateCollectionDto {
                name: "Notes".to_string(),
                slug: Some("notes".to_string()),
                icon: None,
                description: None,
                cover_path: None,
                cover_gradient: None,
                cover_position_x: None,
                cover_position_y: None,
                cover_zoom: None,
                icon_position_x: None,
                icon_position_y: None,
                default_view_mode: Some("TABLE".to_string()),
                card_aspect_ratio: None,
            },
        )
        .await
        .expect("create table collection");

        let table_settings =
            crate::collection_settings::service::CollectionSettingsService::get_by_collection(
                &db,
                table_col.collection.id,
            )
            .await
            .expect("table settings");
        assert_eq!(table_settings.appearance.default_view_mode, "TABLE");
        assert!(table_settings.media.media_enabled);
        assert!(table_settings.media.cover_enabled);

        assert_eq!(created.collection.icon, None);
        assert_eq!(
            created.collection.cover_path.as_deref(),
            Some("https://example.com/poster.jpg")
        );
        assert_eq!(
            created.collection.cover_gradient.as_deref(),
            Some("crimson")
        );
        assert_eq!(created.collection.cover_position_x, Some(0));
        assert_eq!(created.collection.cover_position_y, Some(100));
        assert_eq!(created.collection.cover_zoom, Some(200));
        assert_eq!(created.collection.icon_position_x, Some(35));
        assert_eq!(created.collection.icon_position_y, Some(75));

        let updated = CollectionService::update(
            &db,
            created.collection.id,
            UpdateCollectionDto {
                name: None,
                icon: Some("https://example.com/icon.png".to_string()),
                description: None,
                cover_path: Some("".to_string()),
                cover_gradient: None,
                cover_position_x: Some(42),
                cover_position_y: Some(25),
                cover_zoom: Some(80),
                icon_position_x: Some(60),
                icon_position_y: Some(40),
            },
        )
        .await
        .expect("update collection");

        assert_eq!(
            updated.collection.icon.as_deref(),
            Some("https://example.com/icon.png")
        );
        assert_eq!(updated.collection.cover_path, None);
        assert_eq!(updated.collection.cover_position_x, Some(42));
        assert_eq!(updated.collection.cover_position_y, Some(25));
        assert_eq!(updated.collection.cover_zoom, Some(100));
        assert_eq!(updated.collection.icon_position_x, Some(60));
        assert_eq!(updated.collection.icon_position_y, Some(40));

        let cleared_icon = CollectionService::update(
            &db,
            created.collection.id,
            UpdateCollectionDto {
                name: None,
                icon: Some("".to_string()),
                description: None,
                cover_path: None,
                cover_gradient: None,
                cover_position_x: None,
                cover_position_y: None,
                cover_zoom: None,
                icon_position_x: None,
                icon_position_y: None,
            },
        )
        .await
        .expect("clear icon");
        assert_eq!(cleared_icon.collection.icon, None);

        state.close_vault().await.expect("close vault");
        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
