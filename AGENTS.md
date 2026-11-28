## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout. See `docs/agents/domain.md`.

### Media policy

Never download external image URLs (`http://`, `https://`) to local disk — store URLs verbatim. Local image files and binary clipboard images are saved into the active vault's `vault-storage/` directory and referenced by vault-relative path. See `CONTEXT.md`.

### Storage policy

Strict zero writes to the `C:\` drive (never `AppData\Local` or `AppData\Roaming`). Store all app-level runtime files (settings, WebView2 data, logs) in the same directory as the running executable. Never use Tauri OS path resolvers (`app_*_dir()`) or default `TargetKind::LogDir`. See `CONTEXT.md`.

### Greenfield schema policy

Pre-launch / Greenfield project with no production data or legacy `Vault`s. Modify base SQLite schemas directly for the cleanest architecture — never write migration scripts, keep deprecated fields, cram new structure into existing JSON columns to avoid schema changes, or add fallback paths for older schema versions until `v1.0`. See `CONTEXT.md`.
