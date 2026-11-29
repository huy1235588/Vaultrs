# Asset-Backed Media Attributes via `item_assets.attribute_id`

Media Attributes (`image`, `video`, `audio`, `file`, `sketch`) previously stored raw path/URL strings inside `items.properties`, bypassing the Asset system (thumbnails, checksums, `MISSING`/`ERROR` state, `RESTRICT` delete protection, garbage collection). We decided that media Attributes reference `assets` through `item_assets`, extended with a nullable `attribute_id` (`NULL` = system Asset Role such as `COVER`/`GALLERY`; non-`NULL` = owned by that Attribute). `item_assets` is the single source of truth: `items.properties` stores nothing for media Attributes, and multi-value fields use `display_order`.

## Considered Options

- **Path/URL strings in `items.properties`**: simplest, but duplicates media handling, yields no thumbnails for Table/Card, and leaves orphaned files undetectable.
- **Asset IDs mirrored in `items.properties`**: faster single-row reads, but creates two sources of truth that can drift.
- **`item_assets.attribute_id` as sole source (Chosen)**: one media pipeline for roles and fields; Table/Card join `item_assets` as they already do for covers.

## Consequences

- Search text for media Attributes is derived from `assets.original_filename`.
- Deleting an Attribute must delete its `item_assets` rows (cascade on `attribute_id`).
