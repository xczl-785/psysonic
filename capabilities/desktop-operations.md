# Desktop operations and data portability

## Quick Read

- **id**: `desktop-operations`
- **name**: Desktop operations and data portability

## Responsibility and entry points

Bootstrapping the desktop shell, import/export and release discovery. See [CONTRIBUTING.md](../CONTRIBUTING.md) for upstream build and IPC conventions, and [RELEASE_PROCESS.md](../RELEASE_PROCESS.md) for release procedures. The fork-specific launchers do not replace the official upstream package/release pipeline.

## Current rules

- **Desktop-01 — Startup surface.** Pre-React bootstrap applies early theme and backend settings; the main and mini-player windows have separate startup surfaces. Backup recovery is separately routed at window startup.

**Evidence**:
- `src/app/bootstrap.ts` — `runPreReactBootstrap`, `applyThemeAtStartup`; `src/app/windowKind.ts`; `src/app/fullBackupRecoveryStartup.ts` — `reconcileFullBackupImportRecoveryForWindow`.
- **Desktop-02 — Backup scopes are distinct.** Settings-only, library database and full exports have separate operations. Import identifies recognized configuration/database/full shapes; a full import uses activation and recovery rather than treating copied settings as a completed restore. A settings export is not a backup of source audio files.

**Evidence**:
- `src/features/settings/utils/backup.ts` — `BackupExportMode`, `exportBackupToPath`, `importAnyBackupFromPath`, `activateFullBackupOrRollback`; `src/features/settings/utils/backupRegistry.ts`.
- **Desktop-03 — Update paths depend on packaging.** The ordinary release probe reads the upstream Psysonic GitHub release; Flatpak uses package branch information. macOS and Windows have Tauri in-app install paths, while Linux has package-specific/manual handling. A build of this fork does not configure a separate personal update feed just because it uses the personal branch.

**Evidence**:
- `src/features/updater/hooks/useAppUpdater.ts` — `useAppUpdater`; `src-tauri/tauri.conf.json` — `plugins.updater`.
- **Desktop-04 — Fork launchers.** The root development/package launchers route to the desktop script. The script checks required Node/Rust versions and dispatches the existing npm/Tauri workflow. The local music-server launcher is an independent process; see [server README](../server/README.md) for platform, setup and data ownership.

**Evidence**:
- `scripts/desktop.mjs` — argument parsing and `minimumNode` / `minimumRust`; `dev-psysonic.cmd`, `dev-psysonic.command`, `package-psysonic-desktop.cmd`, `package-psysonic-desktop.command`.

## Impact and verification

State/store changes can affect backup registration and recovery. Packaging changes can affect update channels and relaunch behavior. Source reviewed; no restore, update, packaging or platform boot tests performed for this documentation pass.
