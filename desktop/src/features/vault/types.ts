/**
 * Vault & Global App Settings domain types.
 */

export interface RecentVaultDto {
    path: string;
    display_name: string;
    last_opened: number;
    is_reachable: boolean;
}

export type VaultDirectoryStatus =
    | "ValidVault"
    | "EmptyDirectory"
    | "NonEmptyDirectory"
    | "DirectoryNotFound"
    | "PathIsAFile";

export interface AppSettingsDto {
    vault_root_path: string | null;
    is_vault_loaded: boolean;
    db_path: string | null;
    storage_dir: string | null;
    recent_vaults: RecentVaultDto[];
    unreachable_vault_path: string | null;
}
