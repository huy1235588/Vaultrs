# Projected Search Text Instead of Raw Properties JSON

`items_fts` indexed the raw `items.properties` JSON, ignoring `attributes.searchable` and polluting the index with IDs, paths, coordinates, and structural keys — a problem that grows with structured Field Types (`checklist`, `timestamps`, `location`, `key_value`). We decided that the Rust item service computes an `items.search_text` column on every write, containing only the search projection of each Attribute with `searchable = 1` (each Field Type defines its own projection, e.g. choice labels, checklist texts, filenames). The existing FTS5 triggers (ADR-0004) keep transactional sync but index `title + search_text` instead of `properties`.

## Consequences

- Toggling `searchable` or changing an Attribute's type requires recomputing `search_text` for the whole Collection in the background.
- All writes to `items.properties` must go through the item service; direct SQL updates would leave `search_text` stale.
