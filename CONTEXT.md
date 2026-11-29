# Vaultrs

A personal metadata vault and structured, offline knowledge base for organizing custom collections of records at scale.

## Language

**Vault**:
The top-level personal knowledge base container selected by the user, housing Collections, Items, and co-located Assets as a self-contained unit.
_Avoid_: Workspace, Database, Library, Account

**Collection**:
The organizational container within a Vault representing a distinct domain of user data with its own schema.
_Avoid_: Category, Table, Folder, Type, Vault

**Collection Cover**:
The visual identity backdrop (image or themed gradient with focal framing) representing a Collection itself across overview cards and headers.
_Avoid_: Vault Cover, Item Cover, Thumbnail

**Item**:
A single record or entity within a Collection.
_Avoid_: Row, Record, Document, Entry

**Item Cover**:
The primary visual representation of an individual Item, resolved from an attached Asset with the `COVER` role or the Collection's default cover fallback.
_Avoid_: Collection Cover, Thumbnail, Poster

**Attribute**:
A user-defined schema definition belonging to a Collection specifying a name, key, and data type (referred to as a **Field** in user-facing UI labels).
_Avoid_: Column, Custom Field, Field Definition, Property Definition

**Field Type**:
The storage and semantic kind of an Attribute, defining how its Property is stored, entered, sorted, filtered, and searched consistently on every surface.
_Avoid_: Data Type, Column Type, Widget, Display Variant

**Display Variant**:
A detail-page-only rendering choice for an Attribute block that changes how a Property is drawn without changing its meaning or storage.
_Avoid_: Field Type, Format, Widget Type

**Property**:
A concrete key-value entry stored on an Item adhering to an Attribute definition.
_Avoid_: Field Value, Cell, Attribute Value, Entry Data

**Favorite**:
A system-level mark on an Item, independent of any Attribute, flagging it as preferred within its Collection and across the Vault.
_Avoid_: Pin, Star, Bookmark, Like

**Item Reference**:
A directed reference from a source Item to a target Item within or across Collections via a reference Attribute.
_Avoid_: Foreign Key, Association, Edge, Cross-link

**Asset**:
A binary file (image, document, video) managed by Vaultrs with tracked metadata, hashes, and generated thumbnails.
_Avoid_: File, Blob, Media, Attachment

**Asset Role**:
The designated semantic display purpose of an Asset attached to an Item (e.g., cover, avatar, gallery).
_Avoid_: Asset Type, Attachment Slot, Tag

**View Mode**:
The presentation layout used to browse Items within a Collection—either **Grid** (visual cards) or **Table** (structured multi-attribute rows).
_Avoid_: List View, Table List, List Mode

**Collection Settings**:
Persistent, collection-level schema configuration defining default View Mode, media display roles, and browsing rules.
_Avoid_: Preferences, Collection Config, App Settings

## Image & Media Policy (No Downloading External URLs)

- **Never download external image URLs (`http://`, `https://`) to the local filesystem.** External URLs are stored verbatim in SQLite (`cover_path`, `icon`).
- **Local files & clipboard binary images are saved to the vault**: When a user uploads, drags & drops a local file, or pastes a binary image from the clipboard, persist the binary into the active vault's co-located `vault-storage/` directory (e.g., `vault-storage/collections/<uuid>.<ext>`) and store its vault-relative path in SQLite.

## Storage Policy (Strict Zero Writes to `C:\` Drive)

- **Never write any file to the `C:\` drive** — strictly forbidden to write to `C:\Users\<user>\AppData\Local`, `C:\Users\<user>\AppData\Roaming`, `%LOCALAPPDATA%`, `%APPDATA%`, or any other OS system-drive application directory.
- **Portable executable-relative runtime files**: All application-level runtime files must be stored in the same directory as the running executable (`std::env::current_exe()` parent directory):
  - Bootstrap settings: `<exe_dir>/vaultrs-settings.json`
  - WebView2 user data/cache/localStorage: `<exe_dir>/webview-data/`
  - Application logs: `<exe_dir>/logs/`
- **Never use Tauri OS path resolvers** (`app.path().app_data_dir()`, `app_local_data_dir()`, `app_config_dir()`, `app_cache_dir()`, `app_log_dir()`) or `tauri_plugin_log`'s default `TargetKind::LogDir`.
- **Explicit WebView2 data directory**: Windows in `tauri.conf.json` must use `"create": false` and be built programmatically via `WebviewWindowBuilder::from_config(...).data_directory(<exe_dir>/webview-data)` (with `WEBVIEW2_USER_DATA_FOLDER` also set before startup) so WebView2 never creates `EBWebView` under `AppData\Local`.
- **Vault data co-location**: User vault data (`vaultrs.db` and `vault-storage/`) lives strictly inside the user-selected `vault_root_path`.

## Project Status & Schema Policy (Greenfield Policy)

- **Current stage:** Pre-launch / Greenfield — this is a brand-new project under active development with **no production data** and **no legacy `Vault`s** to preserve.
- **Modify the base schema directly, NO migrations:** When changing the database structure, edit the base table/schema definitions directly for the cleanest architecture. Do **not** write data migration scripts for old schemas and do **not** retain deprecated columns or fields.
- **Do NOT compromise architecture for backward compatibility:** Never pack new structured data into existing JSON columns (e.g., `collection_settings.appearance`) just to avoid creating a new table or altering columns. Prefer clean table separation, foreign keys, and explicit data boundaries from the start.
- **Distinguish "Empty/Unconfigured State" from "Legacy Data":** Still handle cases where data has not yet been configured by the user (e.g., a newly created `Collection` without a layout configured), but do **not** write fallback logic or dual-read paths for "previous schema versions".
- **When migrations begin:** Migration and backward-compatibility constraints only take effect after the official `v1.0` release and once this section is updated.
