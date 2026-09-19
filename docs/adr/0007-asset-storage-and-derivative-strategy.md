# Asset Storage & Derivative Strategy (Dropping Previews, WebP Thumbnails for Remote, On-Demand Caching)

Vaultrs manages media assets originating from both local filesystem imports (`LOCAL`) and external URLs (`REMOTE`). To optimize disk footprint without compromising UI responsiveness or data preservation, we established clear architectural boundaries for derived assets (thumbnails and previews) and remote caching.

## Context & Problem

Previously, the `assets` schema included four distinct path columns: `relative_path`, `local_cache_path`, `thumbnail_path`, and `preview_path`.
1. **Preview bloat**: `preview_path` was envisioned for medium-resolution screen previews. However, modern desktop displays handle full-resolution local files easily, and storing intermediate duplicates at 1000px+ adds significant disk bloat (~50-200KB per image) with negligible benefit.
2. **Missing Remote Thumbnails**: Remote assets originally stored only `source_url`, leaving `thumbnail_path` as `NULL`. Consequently, high-density views (Item Picker Modal, Reference field badges, Table cover columns) either failed to display images or were forced to download uncompressed multi-megabyte remote images over the network repeatedly.
3. **Uncontrolled Cache Growth**: Downloading full-resolution copies of all remote URLs by default would exhaust user disk space.

## Considered Options

- **Keep all 4 path columns and auto-cache everything**: Preserves maximal offline coverage, but leads to massive disk consumption and redundancy.
- **Drop `thumbnail_path` to save space**: Extreme space savings, but renders Grid, Table, and Item Picker unusable due to massive RAM/CPU spikes from decoding full-resolution files or network latency.
- **Pruned Architecture (Chosen)**:
  1. **Drop `preview_path`**: Removed via migration `m20260919_000006_drop_asset_preview_path`. Detail/lightbox views directly consume `relative_path` or `source_url`.
  2. **Lightweight WebP Thumbnails for All Assets**: Remote URLs generate a compact WebP thumbnail (~5-15KB) in `vault-storage/thumbnails/` upon import (using a fail-open strategy). This guarantees 60fps scrolling across all list/picker surfaces even offline.
  3. **On-Demand Local Caching (`local_cache_path`)**: Full-resolution caching of remote assets is opt-in via `cache_remote_asset` and evictable via `evict_cache`. Default storage footprint for remote images is kept strictly to ~10KB per item.
  4. **Query Fallback Safety Net**: Cross-collection and search queries select `source_url` alongside `thumbnail_path`, providing instant rendering even if thumbnail generation fails or has not yet completed.

## Consequences

- Database schema is cleaner with `preview_path` dropped.
- Grid, Table, and Item Picker modal display covers consistently and smoothly for both local and remote assets.
- Disk usage is minimized: remote assets consume negligible space (~10KB) unless explicitly cached for offline archival.
- The `search_reference_targets` and `resolve_references` queries are resilient to remote assets with or without generated thumbnails.
