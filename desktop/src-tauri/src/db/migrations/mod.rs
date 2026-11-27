//! Migration registry — all migrations are registered here.

pub use sea_orm_migration::prelude::*;

mod m20260716_000001_create_collections;
mod m20260716_000002_create_attributes;
mod m20260716_000003_create_items;
mod m20260806_000004_create_collection_settings;
mod m20260806_000005_create_assets;
mod m20260919_000006_drop_asset_preview_path;
mod m20261127_000007_add_collection_cover_fields;
mod m20261127_000008_add_cover_focal_and_icon_position;

pub struct Migrator;

#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![
            Box::new(m20260716_000001_create_collections::Migration),
            Box::new(m20260716_000002_create_attributes::Migration),
            Box::new(m20260716_000003_create_items::Migration),
            Box::new(m20260806_000004_create_collection_settings::Migration),
            Box::new(m20260806_000005_create_assets::Migration),
            Box::new(m20260919_000006_drop_asset_preview_path::Migration),
            Box::new(m20261127_000007_add_collection_cover_fields::Migration),
            Box::new(m20261127_000008_add_cover_focal_and_icon_position::Migration),
        ]
    }
}

